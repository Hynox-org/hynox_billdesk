export interface CachedCategory {
  _id: string;
  name: string;
  displayOrder?: number;
  isActive?: boolean;
}

export interface CachedProduct {
  _id: string;
  name: string;
  price: number;
  sku: string;
  description?: string;
  categoryId: string | { _id: string; name: string };
  isAvailable?: boolean;
  trackStock?: boolean;
  stockQuantity?: number;
}

interface CatalogCacheEntry {
  categories: CachedCategory[];
  products: CachedProduct[];
  currency?: string;
  updatedAt: number;
}

const STORAGE_PREFIX = 'hynox_catalog_cache_v1:';
const MAX_AGE_MS = 5 * 60 * 1000; // 5 minutes stale-while-revalidate window

const memoryCache = new Map<string, CatalogCacheEntry>();

function storageKey(tenantId: string): string {
  return `${STORAGE_PREFIX}${tenantId}`;
}

export function readCatalogCache(
  tenantId: string | null | undefined,
  options?: { availableOnly?: boolean }
): { categories: CachedCategory[]; products: CachedProduct[]; currency?: string } | null {
  if (!tenantId) return null;

  let entry = memoryCache.get(tenantId);

  if (!entry && typeof window !== 'undefined') {
    try {
      const raw = window.sessionStorage.getItem(storageKey(tenantId));
      if (raw) {
        const parsed = JSON.parse(raw) as CatalogCacheEntry;
        if (parsed && Array.isArray(parsed.categories) && Array.isArray(parsed.products)) {
          entry = parsed;
          memoryCache.set(tenantId, parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  if (!entry) return null;
  if (Date.now() - entry.updatedAt > MAX_AGE_MS) {
    invalidateCatalogCache(tenantId);
    return null;
  }

  const products = options?.availableOnly
    ? entry.products.filter((p) => p.isAvailable !== false)
    : entry.products;

  return {
    categories: entry.categories,
    products,
    currency: entry.currency,
  };
}

export function writeCatalogCache(
  tenantId: string | null | undefined,
  data: { categories: CachedCategory[]; products: CachedProduct[]; currency?: string }
): void {
  if (!tenantId) return;

  const entry: CatalogCacheEntry = {
    categories: data.categories,
    products: data.products,
    currency: data.currency,
    updatedAt: Date.now(),
  };

  memoryCache.set(tenantId, entry);

  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(storageKey(tenantId), JSON.stringify(entry));
    } catch {
      // Ignore quota / privacy mode errors
    }
  }
}

export function decrementCachedStock(
  tenantId: string | null | undefined,
  soldItems: Array<{ productId: string; quantity: number }>
): void {
  if (!tenantId || !soldItems.length) return;
  const existing = readCatalogCache(tenantId);
  if (!existing) return;

  const qtyByProduct = new Map<string, number>();
  for (const item of soldItems) {
    qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) || 0) + item.quantity);
  }

  const updatedProducts = existing.products.map((p) => {
    const sold = qtyByProduct.get(p._id);
    if (!sold || !p.trackStock) return p;
    return {
      ...p,
      stockQuantity: Math.max(0, (p.stockQuantity ?? 0) - sold),
    };
  });

  writeCatalogCache(tenantId, {
    categories: existing.categories,
    products: updatedProducts,
    currency: existing.currency,
  });
}

export function invalidateCatalogCache(tenantId?: string | null): void {
  if (tenantId) {
    memoryCache.delete(tenantId);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(storageKey(tenantId));
      } catch {
        // Ignore storage errors
      }
    }
    return;
  }

  memoryCache.clear();
  if (typeof window !== 'undefined') {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.sessionStorage.length; i++) {
        const key = window.sessionStorage.key(i);
        if (key && key.startsWith(STORAGE_PREFIX)) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => window.sessionStorage.removeItem(k));
    } catch {
      // Ignore storage errors
    }
  }
}
