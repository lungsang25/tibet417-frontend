import { useContext, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { ShopContext } from '../context/ShopContext'

/**
 * Active looks, newest first, each with its tagged products as `items`.
 * null while loading; an empty array if there are none or the fetch failed.
 */
const useLooks = () => {
  const { products, productsLoaded, backendUrl } = useContext(ShopContext)
  const [rawLooks, setRawLooks] = useState(null)

  useEffect(() => {
    let cancelled = false
    axios
      .get(backendUrl + '/api/look/list')
      .then((response) => {
        if (!cancelled) setRawLooks(response.data.success ? response.data.looks : [])
      })
      .catch(() => {
        if (!cancelled) setRawLooks([])
      })
    return () => {
      cancelled = true
    }
  }, [backendUrl])

  // Product ids are resolved against the live catalogue. Ids of products that
  // were deleted since the look was tagged are dropped, and a look left with
  // nothing to buy is hidden rather than opening an empty popup.
  return useMemo(() => {
    if (rawLooks === null || !productsLoaded) return null
    const byId = new Map(products.map((product) => [product._id, product]))
    return rawLooks
      .map((look) => ({ ...look, items: look.products.map((id) => byId.get(id)).filter(Boolean) }))
      .filter((look) => look.items.length > 0)
  }, [rawLooks, products, productsLoaded])
}

export default useLooks
