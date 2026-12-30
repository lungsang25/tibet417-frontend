/**
 * Build-time prerendering + sitemap generation.
 *
 * Why this exists
 * ───────────────
 * `vite build` emits a single index.html whose <body> is an empty
 * <div id="root"></div>. Served through the SPA rewrite in vercel.json, every
 * URL on the site returned that same 4,258-byte shell: no headings, no copy, no
 * links, no metadata. Google renders JavaScript, but only on a deferred and
 * budget-limited second pass, and Bing, Facebook, LinkedIn, Slack and WhatsApp
 * do not render it at all.
 *
 * This script loads each route in a real browser, waits for the app to fetch its
 * data and for react-helmet-async to inject the page's metadata, then writes the
 * resulting DOM to dist/<route>/index.html. Vercel resolves the filesystem
 * before applying rewrites, so those files are served directly and the rewrite
 * remains the fallback for client-side navigation.
 *
 * The output is a snapshot of exactly what a user sees — this is not serving
 * different content to crawlers.
 *
 * Coupling with vercel.json (which cannot carry comments — its schema rejects
 * unknown keys, including the "//" convention):
 *
 *   - The SPA fallback targets /app.html, the pristine empty shell copied below,
 *     NOT /index.html. index.html is the prerendered homepage after this script
 *     runs, so using it would flash homepage markup on every route that is not
 *     prerendered (/cart, /profile, an unknown product id).
 *   - The rewrite source `/((?!.*\.[a-zA-Z0-9]+$).*)` deliberately excludes
 *     paths with a file extension. A catch-all `/(.*)` swallowed requests for
 *     missing files and answered them with HTML — which is why /og-image.jpg
 *     used to return 200 with content-type text/html and every social preview
 *     was broken. Missing assets must 404.
 */

import { createServer } from 'node:http'
import { readFile, writeFile, mkdir, access, copyFile } from 'node:fs/promises'
import { join, extname, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { SUPPORTED_LANGS, DEFAULT_LANG } from '../src/config/site.js'
import { isUnderPriceLimit, UNDER_PRICE_SLUG } from '../src/utils/priceCollections.js'
import { ALL_SEASONS_SLUG, SEASON_SLUGS, hasAnySeason, hasSeason } from '../src/utils/seasons.js'

/**
 * @sparticuz/chromium ships the shared libraries Chromium needs (libnss3 and
 * friends) inside bin/al2023.tar.br — but it only unpacks them, and only sets
 * LD_LIBRARY_PATH, when it believes it is running on AWS Lambda. That check
 * reads AWS_EXECUTION_ENV / AWS_LAMBDA_JS_RUNTIME, neither of which Vercel's
 * build container sets, so the libraries stayed packed and Chromium died on
 *   libnss3.so: cannot open shared object file
 *
 * Vercel's builder is Amazon Linux 2023, the same base those libraries target,
 * so declaring the runtime is accurate rather than a trick — it just opts into
 * the unpacking that would otherwise be skipped.
 *
 * The environment variable has to be set before the module is imported: the
 * package calls setupLambdaEnvironment() at import time. Static imports are
 * hoisted above all statements, hence the dynamic import below.
 *
 * This is opt-in per host, not unconditional. Those bundled libraries are built
 * against Amazon Linux 2023 and need GLIBC 2.33+; forcing them on an older
 * machine swaps one failure for another —
 *   libc.so.6: version `GLIBC_2.33' not found (required by libnspr4.so)
 * on Ubuntu 20.04 (GLIBC 2.31), for instance. Off Vercel, Chromium uses
 * whatever the host provides, which is what a developer machine already has.
 *
 * Set CHROMIUM_BUNDLED_LIBS=1 to force it on other Amazon Linux 2023 CI hosts.
 */
if (process.env.VERCEL || process.env.CHROMIUM_BUNDLED_LIBS === '1') {
  process.env.AWS_LAMBDA_JS_RUNTIME ??= 'nodejs20.x'
}
const { default: chromium } = await import('@sparticuz/chromium')

// No WebGL needed for a DOM snapshot; skips extracting swiftshader (~3.5 MB).
chromium.setGraphicsMode = false

const __dirname = dirname(fileURLToPath(import.meta.url))
const DIST = join(__dirname, '..', 'dist')
const PORT = 4183
const ORIGIN = `http://127.0.0.1:${PORT}`

const SITE_URL = 'https://www.tibet417.com'
const BACKEND_URL = process.env.VITE_BACKEND_URL || 'https://tibet417-backend.vercel.app'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
}

/** Static file server that mirrors the production SPA rewrite. */
const serveDist = () =>
  new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      const urlPath = decodeURIComponent(req.url.split('?')[0])
      const candidate = join(DIST, urlPath)
      try {
        if (extname(candidate)) {
          const body = await readFile(candidate)
          res.writeHead(200, { 'Content-Type': MIME[extname(candidate)] || 'application/octet-stream' })
          return res.end(body)
        }
        throw new Error('not a file')
      } catch {
        const shell = await readFile(join(DIST, 'index.html'))
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(shell)
      }
    })
    server.listen(PORT, '127.0.0.1', () => resolve(server))
  })

/**
 * The backend is a Vercel serverless function, so the first request after an
 * idle period can cold-start and return a non-JSON error. Observed in practice:
 * one build skipped every product route on a blip, the next succeeded. Retry
 * rather than quietly shipping a deploy with no product pages.
 */
const fetchProducts = async (attempts = 4) => {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetch(`${BACKEND_URL}/api/product/list`)
      const data = await res.json()
      if (!data?.success || !Array.isArray(data.products)) throw new Error('unexpected payload')
      return data.products
    } catch (err) {
      if (attempt === attempts) {
        console.error(`  ! could not fetch products after ${attempts} attempts (${err.message})`)
        return null
      }
      const backoff = attempt * 2000
      console.warn(`  … product fetch attempt ${attempt} failed (${err.message}); retrying in ${backoff / 1000}s`)
      await new Promise((r) => setTimeout(r, backoff))
    }
  }
}

/**
 * Whether /style has anything to show. Unlike products, a failure here is not
 * fatal: the page still works client-side, it just isn't in this sitemap.
 */
const hasShoppableLooks = async (products) => {
  try {
    const res = await fetch(`${BACKEND_URL}/api/look/list`)
    const data = await res.json()
    const ids = new Set(products.map((p) => p._id))
    return Boolean(data?.success) && data.looks.some((look) => look.products.some((id) => ids.has(id)))
  } catch (err) {
    console.warn(`  … could not fetch looks (${err.message}); skipping /style`)
    return false
  }
}

const run = async () => {
  const products = await fetchProducts()
  if (products === null) {
    // Shipping the static pages while silently dropping every product URL would
    // leave the sitemap and the index disagreeing about what the site contains.
    console.error('Aborting: product list unavailable, so product routes and the sitemap would be incomplete.')
    process.exit(1)
  }

  // Only ship category URLs that actually have stock. An empty category page is
  // a soft 404 — Google indexes it, finds nothing, and the thin result counts
  // against the site. /collection/kids has no products at the time of writing.
  const stockedCategories = ['men', 'women', 'kids'].filter((slug) =>
    products.some((p) => p.category?.toLowerCase() === slug),
  )

  // Unprefixed/logical routes — multiplied across all 4 locales below. No
  // entry for '/': the homepage now lives at '/en', '/de', etc., and bare
  // '/' is a redirect (vercel.json + LocaleLayout), not a prerendered page.
  const baseRoutes = [
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/collection', changefreq: 'daily', priority: '0.9' },
    ...stockedCategories.map((slug) => ({
      path: `/collection/${slug}`,
      changefreq: 'weekly',
      priority: '0.8',
    })),
    // Same rule as the categories above: an empty /collection/under-30 would be
    // a soft 404, so it only ships once a product actually qualifies.
    ...(products.some(isUnderPriceLimit)
      ? [{ path: `/collection/${UNDER_PRICE_SLUG}`, changefreq: 'weekly', priority: '0.8' }]
      : []),
    // Season pages follow the same rule: a season nobody has tagged a product
    // for yet would be an empty, noindexed page, so it stays out of the sitemap.
    ...(products.some(hasAnySeason)
      ? [{ path: `/collection/${ALL_SEASONS_SLUG}`, changefreq: 'weekly', priority: '0.7' }]
      : []),
    ...SEASON_SLUGS.filter((slug) => products.some((p) => hasSeason(p, slug))).map((slug) => ({
      path: `/collection/${slug}`,
      changefreq: 'weekly',
      priority: '0.7',
    })),
    // /collection/sale is deliberately absent: it only has content during a sale.
    ...((await hasShoppableLooks(products)) ? [{ path: '/style', changefreq: 'weekly', priority: '0.7' }] : []),
    { path: '/about', changefreq: 'monthly', priority: '0.7' },
    { path: '/contact', changefreq: 'monthly', priority: '0.6' },
    { path: '/terms', changefreq: 'yearly', priority: '0.3' },
    { path: '/impressum', changefreq: 'yearly', priority: '0.3' },
  ]

  const baseProductRoutes = products.map((p) => ({
    path: `/product/${p._id}`,
    changefreq: 'weekly',
    priority: '0.8',
    lastmod: p.date ? new Date(p.date).toISOString().slice(0, 10) : undefined,
  }))

  // `basePath` is the cross-language join key writeSitemap() uses to group
  // sibling-language URLs together for hreflang. `path` becomes the real,
  // lang-prefixed route that gets snapshotted (home: '/en', not '/en/').
  const localize = (base) =>
    SUPPORTED_LANGS.flatMap((lang) =>
      base.map((r) => ({ ...r, basePath: r.path, lang, path: `/${lang}${r.path === '/' ? '' : r.path}` })),
    )

  const routes = [...localize(baseRoutes), ...localize(baseProductRoutes)]

  // Preserve the untouched shell before prerendering overwrites index.html with
  // the homepage. vercel.json points its SPA fallback at this file, so routes
  // that are not prerendered (/cart, /login, an unknown product id) still boot
  // from an empty container. Falling back to the prerendered homepage instead
  // would flash homepage markup on every one of them and break hydration.
  await copyFile(join(DIST, 'index.html'), join(DIST, 'app.html'))

  const server = await serveDist()

  // Chromium comes from @sparticuz/chromium rather than puppeteer's own
  // download. Vercel's build image has no Chromium system dependencies and no
  // way to install them, so the stock binary dies immediately with
  //   libnss3.so: cannot open shared object file
  // @sparticuz/chromium is a build for exactly this environment with those
  // libraries bundled alongside it.
  //
  // PUPPETEER_EXECUTABLE_PATH overrides it, for anyone who would rather point
  // at a locally installed Chrome.
  const browser = await puppeteer.launch({
    args: [...chromium.args, '--no-sandbox', '--disable-setuid-sandbox'],
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || (await chromium.executablePath()),
    headless: true,
  })

  const failures = []

  // One route per language now stands where one used to (≈4x the pages), so
  // a fully sequential loop would ≈4x the build time too. Puppeteer happily
  // drives several pages of one browser at once, so a small worker pool
  // keeps wall-clock time close to what it was pre-migration.
  const CONCURRENCY = 5

  const snapshotWithRetry = async (route) => {
    // Routes occasionally miss networkidle0 under build-machine load. One
    // retry keeps a transient blip from failing an otherwise good deploy.
    let lastError
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const kb = await snapshot(browser, route, products)
        console.log(`  ✓ ${route.path.padEnd(34)} ${kb} KB`)
        return
      } catch (err) {
        lastError = err
        if (attempt === 1) console.warn(`  … ${route.path} attempt 1 failed (${err.message}); retrying`)
      }
    }
    failures.push({ path: route.path, message: lastError.message })
    console.error(`  ✗ ${route.path.padEnd(34)} ${lastError.message}`)
  }

  try {
    let next = 0
    const workers = Array.from({ length: Math.min(CONCURRENCY, routes.length) }, async () => {
      while (next < routes.length) {
        await snapshotWithRetry(routes[next++])
      }
    })
    await Promise.all(workers)
  } finally {
    await browser.close()
    server.close()
  }

  await writeSitemap(routes.filter((r) => !failures.some((f) => f.path === r.path)))

  if (failures.length) {
    // A route that silently falls back to the empty shell is the exact problem
    // this script exists to fix, so surface it rather than shipping quietly.
    console.error(`\nPrerender failed for ${failures.length} route(s).`)
    process.exit(1)
  }
}

/** Snapshots one route to dist/<route>/index.html. Returns its size in KB. */
const snapshot = async (browser, route, products) => {
  const page = await browser.newPage()
  try {
    await page.goto(`${ORIGIN}${route.path}`, { waitUntil: 'networkidle0', timeout: 45000 })

    // networkidle0 only proves the network settled. Wait for the actual signal
    // that this route rendered: Helmet has emitted this page's canonical.
    await page.waitForFunction(
      (expected) => {
        const canonical = document.querySelector('link[rel="canonical"]')
        return canonical && new URL(canonical.href).pathname === expected
      },
      { timeout: 15000 },
      route.path,
    )

    let html = `<!doctype html>\n${await page.evaluate(() => document.documentElement.outerHTML)}`

    // Inline the catalogue this snapshot was rendered from, so the first client
    // render reproduces this exact markup instead of starting from an empty
    // product list and failing hydration. A classic inline script runs before
    // the deferred module bundle, so it is set in time.
    const preload =
      `<script>window.__TIBET417_PRODUCTS__=${JSON.stringify(products).replace(/</g, '\\u003c')}</script>`
    html = html.replace('</head>', `${preload}</head>`)

    // No route is literally '/' any more (home lives at '/en' etc.), so this
    // always nests under DIST — no more special-casing the root.
    const outDir = join(DIST, route.path)
    await mkdir(outDir, { recursive: true })
    await writeFile(join(outDir, 'index.html'), html, 'utf8')

    return (html.length / 1024).toFixed(1)
  } finally {
    await page.close()
  }
}

const writeSitemap = async (routes) => {
  const today = new Date().toISOString().slice(0, 10)

  // Group sibling-language URLs by their shared logical route, so each <url>
  // block can declare the full hreflang set (its own language plus every
  // other language's URL for the same page, plus one x-default).
  const byBasePath = new Map()
  for (const r of routes) {
    if (!byBasePath.has(r.basePath)) byBasePath.set(r.basePath, [])
    byBasePath.get(r.basePath).push(r)
  }

  const body = routes
    .map((r) => {
      const siblings = byBasePath.get(r.basePath)
      const defaultSibling = siblings.find((s) => s.lang === DEFAULT_LANG) ?? r
      const alternates = [
        ...siblings.map((s) => ({ lang: s.lang, path: s.path })),
        { lang: 'x-default', path: defaultSibling.path },
      ]
        .map(({ lang, path }) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${SITE_URL}${path}"/>`)
        .join('\n')

      return [
        '  <url>',
        `    <loc>${SITE_URL}${r.path}</loc>`,
        `    <lastmod>${r.lastmod || today}</lastmod>`,
        `    <changefreq>${r.changefreq}</changefreq>`,
        `    <priority>${r.priority}</priority>`,
        alternates,
        '  </url>',
      ].join('\n')
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${body}\n</urlset>\n`
  await writeFile(join(DIST, 'sitemap.xml'), xml, 'utf8')
  console.log(`\n  ✓ sitemap.xml (${routes.length} URLs)`)
}

await access(DIST).catch(() => {
  console.error('dist/ not found — run `vite build` first.')
  process.exit(1)
})

console.log('\nPrerendering routes:')
await run()
