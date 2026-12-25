import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserAndTenant } from '@/lib/auth';
import { rowsFromSupabase } from '@/lib/supabase-mappers';
import { getTenantCountryFields, resolveCountry } from '@/lib/country';

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthenticatedUserAndTenant();
    if (!auth || auth.user.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Super Admin access required' }, { status: 403 });
    }

    const tenantIdFilter = new URL(req.url).searchParams.get('tenantId')?.trim() || '';

    let tenantsQuery = auth.supabase
      .from('tenants')
      .select('id, business_name, business_type, status, deleted_at, country, country_code, currency, created_at')
      .order('created_at', { ascending: false });
    let categoriesQuery = auth.supabase
      .from('categories')
      .select('id, tenant_id, name, display_order, is_active, created_at')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });
    let productsQuery = auth.supabase
      .from('products')
      .select('id, tenant_id, category_id, name, description, price, sku, is_available, track_stock, stock_quantity, created_at')
      .order('created_at', { ascending: false });

    if (tenantIdFilter) {
      tenantsQuery = tenantsQuery.eq('id', tenantIdFilter);
      categoriesQuery = categoriesQuery.eq('tenant_id', tenantIdFilter);
      productsQuery = productsQuery.eq('tenant_id', tenantIdFilter);
    }

    const [tenantsRes, categoriesRes, productsRes] = await Promise.all([
      tenantsQuery,
      categoriesQuery,
      productsQuery,
    ]);

    if (tenantsRes.error) throw tenantsRes.error;
    if (categoriesRes.error) throw categoriesRes.error;
    if (productsRes.error) throw productsRes.error;

    const tenants = rowsFromSupabase(tenantsRes.data);
    const categories = rowsFromSupabase(categoriesRes.data);
    const products = rowsFromSupabase(productsRes.data);

    const categoriesByTenant = new Map<string, any[]>();
    for (const cat of categories) {
      const list = categoriesByTenant.get(cat.tenantId) || [];
      list.push(cat);
      categoriesByTenant.set(cat.tenantId, list);
    }

    const productsByTenant = new Map<string, any[]>();
    for (const prod of products) {
      const list = productsByTenant.get(prod.tenantId) || [];
      list.push(prod);
      productsByTenant.set(prod.tenantId, list);
    }

    let totalAvailable = 0;
    let totalOutOfStock = 0;

    const vendorsCatalog = tenants.map((tenant: any) => {
      const resolvedCountry = resolveCountry(tenant);
      const canonical = getTenantCountryFields(resolvedCountry);
      const tenantCats = categoriesByTenant.get(tenant.id) || [];
      const tenantProds = productsByTenant.get(tenant.id) || [];

      const prodByCategory = new Map<string, any[]>();
      const uncategorized: any[] = [];
      const catIdSet = new Set(tenantCats.map((c) => c.id));

      for (const p of tenantProds) {
        const isAvailable = p.isAvailable !== false;
        const trackStock = Boolean(p.trackStock);
        const stockQuantity = Number(p.stockQuantity ?? 0);
        if (isAvailable) totalAvailable++;
        if (trackStock && stockQuantity <= 0) totalOutOfStock++;

        const normalizedProd = {
          id: p.id,
          name: p.name || 'Unnamed Product',
          description: p.description || '',
          price: Number(p.price || 0),
          sku: p.sku || '',
          isAvailable,
          trackStock,
          stockQuantity,
          imageUrl: p.imageUrl || '',
          categoryId: p.categoryId || null,
          createdAt: p.createdAt,
        };

        if (p.categoryId && catIdSet.has(p.categoryId)) {
          const list = prodByCategory.get(p.categoryId) || [];
          list.push(normalizedProd);
          prodByCategory.set(p.categoryId, list);
        } else {
          uncategorized.push(normalizedProd);
        }
      }

      const groupedCategories = tenantCats.map((c: any) => ({
        id: c.id,
        name: c.name || 'Unnamed Category',
        displayOrder: Number(c.displayOrder ?? 0),
        isActive: c.isActive !== false,
        products: prodByCategory.get(c.id) || [],
      }));

      if (uncategorized.length > 0) {
        groupedCategories.push({
          id: `${tenant.id}-uncategorized`,
          name: 'Uncategorized',
          displayOrder: 999999,
          isActive: true,
          products: uncategorized,
        });
      }

      return {
        id: tenant.id,
        businessName: tenant.businessName || 'Unnamed Store',
        businessType: tenant.businessType || '',
        status: tenant.status,
        isDeleted: Boolean(tenant.deletedAt),
        country: canonical.country,
        countryCode: canonical.countryCode,
        currency: canonical.currency,
        currencyCode: resolvedCountry.currencyCode,
        countryName: resolvedCountry.name,
        categoryCount: tenantCats.length,
        productCount: tenantProds.length,
        categories: groupedCategories,
      };
    });

    return NextResponse.json({
      success: true,
      summary: {
        totalVendors: vendorsCatalog.length,
        totalCategories: categories.length,
        totalProducts: products.length,
        availableProducts: totalAvailable,
        outOfStockProducts: totalOutOfStock,
      },
      vendors: vendorsCatalog,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to load admin catalog overview' },
      { status: 500 }
    );
  }
}
