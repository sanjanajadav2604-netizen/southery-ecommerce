(function () {
  const CACHE_KEY = 'southery_products_cache';
  const CACHE_TTL = 15 * 1000; // 15 seconds so admin stock updates reflect promptly

  // NOTE: Do NOT reset window.cart or window.wishlist here.
  // Those are owned by SoutheryStore and hydrated from localStorage at parse time.
  window.products = window.products || [];

  async function loadProducts() {
    // Try sessionStorage cache first
    try {
      const cached = sessionStorage.getItem(CACHE_KEY);
      if (cached) {
        const { data, timestamp } = JSON.parse(cached);
        if (Date.now() - timestamp < CACHE_TTL && data.length > 0) {
          window.products = data;
          // Feed into SoutheryStore so window.getProducts() always finds them via store
          if (typeof SoutheryStore !== 'undefined') SoutheryStore.setProducts(data);
          document.dispatchEvent(new CustomEvent('productsLoaded', { detail: data }));
          return;
        }
      }
    } catch (_) {}

    // Fetch from API
    try {
      const base = typeof SoutheryStore !== 'undefined' ? SoutheryStore.getApiBase() : 'https://southery-backend.vercel.app';
      const res = await fetch(`${base}/api/products`);
      if (!res.ok) throw new Error('API error ' + res.status);
      const json = await res.json();
      const raw = json.data?.products || [];

      // Normalise API shape to match what frontend expects
      const normalised = raw.map(function(p) {
        const cat = (p.category || '').toLowerCase();
        let defaultSizes = ['Standard'];
        if (cat.includes('ring') && !cat.includes('earring')) defaultSizes = ['5', '6', '7', '8', '9'];
        else if (cat.includes('bracelet') || cat.includes('anklet') || cat.includes('bangle') || cat.includes('kada')) defaultSizes = ['XS (2.4")', 'S (2.6")', 'M (2.8")', 'L (3.0")'];

        return {
          id: p._id,
          _id: p._id,
          name: p.name,
          sku: p.sku || ('SS-' + (p.category ? p.category.slice(0, 3).toUpperCase() : 'JW') + '-20K-0' + (p.name ? (p.name.length % 9 + 1) : '1')),
          slug: p.slug,
          price: p.price,
          comparePrice: p.comparePrice,
          category: cat,
          collection: (p.collectionName || '').toLowerCase(),
          description: p.description,
          images: p.images || [],
          image: (p.images && p.images[0]) || '',
          video: p.video || '',
          stock: p.stock !== undefined ? p.stock : 0,
          stockStatus: p.stockStatus || (p.stock === 0 ? 'Out of Stock' : 'In Stock'),
          isFeatured: p.isFeatured || false,
          specs: p.specs || {},
          availableSizes: p.availableSizes || defaultSizes,
          ratingsAverage: p.ratingsAverage,
          salesCount: p.salesCount
        };
      });

      window.products = normalised;

      // Feed into SoutheryStore — the canonical source for renderCart/renderWishlist
      if (typeof SoutheryStore !== 'undefined') SoutheryStore.setProducts(normalised);

      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({
          data: normalised,
          timestamp: Date.now()
        }));
      } catch (_) {}

      document.dispatchEvent(new CustomEvent('productsLoaded', { detail: normalised }));
    } catch (err) {
      console.error('[products-api.js] Failed to load products:', err.message);
      document.dispatchEvent(new CustomEvent('productsLoaded', { detail: [] }));
    }
  }

  window.productsReady = loadProducts();
})();
