import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserAndTenant } from '@/lib/auth';
import { fromSupabase, toSupabase } from '@/lib/supabase-mappers';
import { formatInternationalPhone, getTenantCountryFields, resolveCountry } from '@/lib/country';

const ALLOWED_TENANT_UPDATE_FIELDS = [
  'businessName',
  'businessType',
  'phone',
  'address',
  'location',
  'city',
  'province',
  'provinceCode',
  'zip',
  'country',
  'countryCode',
  'currency',
  'defaultEmployee',
  'defaultTaxName',
  'defaultTaxRate',
  'defaultTax2Name',
  'deviceId',
  'gstNumber',
  'showGstOnReceipt',
  'enableTaxOnCheckout',
  'defaultTaxType',
  'googleProfileUrl',
  'showGoogleReviewOnReceipt',
];

async function softDeleteTenant(supabase: any, tenantId: string) {
  const nowIso = new Date().toISOString();

  const { data: updatedTenant, error: tenantError } = await supabase
    .from('tenants')
    .update({ status: 'SUSPENDED', deleted_at: nowIso })
    .eq('id', tenantId)
    .select()
    .maybeSingle();

  if (tenantError) {
    if (tenantError.code === '42703' || tenantError.message?.toLowerCase().includes('deleted_at')) {
      throw new Error(
        'Soft-delete columns are missing. Please run the deleted_at SQL migration on public.tenants and public.profiles.'
      );
    }
    throw tenantError;
  }
  if (!updatedTenant) return null;

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ is_active: false, deleted_at: nowIso })
    .eq('tenant_id', tenantId);

  if (profileError) {
    if (profileError.code === '42703' || profileError.message?.toLowerCase().includes('deleted_at')) {
      // Fallback: still deactivate login via existing is_active column
      await supabase.from('profiles').update({ is_active: false }).eq('tenant_id', tenantId);
    } else {
      throw profileError;
    }
  }

  return updatedTenant;
}

async function restoreTenant(supabase: any, tenantId: string) {
  const { data: updatedTenant, error: tenantError } = await supabase
    .from('tenants')
    .update({ status: 'ACTIVE', deleted_at: null })
    .eq('id', tenantId)
    .select()
    .maybeSingle();

  if (tenantError) throw tenantError;
  if (!updatedTenant) return null;

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ is_active: true, deleted_at: null })
    .eq('tenant_id', tenantId);

  if (profileError) {
    if (profileError.code === '42703' || profileError.message?.toLowerCase().includes('deleted_at')) {
      await supabase.from('profiles').update({ is_active: true }).eq('tenant_id', tenantId);
    } else {
      throw profileError;
    }
  }

  return updatedTenant;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthenticatedUserAndTenant();
    if (!auth || auth.user.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Super Admin access required' }, { status: 403 });
    }
    const { id } = await params;

    const [{ data: tenantRow, error: tenantError }, { data: ownerRow }] = await Promise.all([
      auth.supabase.from('tenants').select('*').eq('id', id).maybeSingle(),
      auth.supabase.from('profiles').select('*').eq('tenant_id', id).limit(1).maybeSingle(),
    ]);

    if (tenantError) throw tenantError;
    if (!tenantRow) return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });

    const tenant: any = fromSupabase(tenantRow);
    const owner: any = fromSupabase(ownerRow);
    const canonical = getTenantCountryFields(resolveCountry(tenant));

    return NextResponse.json({
      success: true,
      tenant: {
        ...tenant,
        ...canonical,
        isDeleted: Boolean(tenant.deletedAt),
        owner: owner
          ? {
              id: owner.id,
              fullName: owner.fullName,
              email: owner.email,
              isActive: Boolean(owner.isActive) && !owner.deletedAt,
              deletedAt: owner.deletedAt || null,
            }
          : null,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to fetch vendor details' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthenticatedUserAndTenant();
    if (!auth || auth.user.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Super Admin access required' }, { status: 403 });
    }
    const { id } = await params;
    const body = await req.json();
    const { action, days = 15, status, vendor } = body;

    if (action === 'SOFT_DELETE') {
      const deleted = await softDeleteTenant(auth.supabase, id);
      if (!deleted) return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
      return NextResponse.json({
        success: true,
        message: 'Vendor soft-deleted successfully. All orders and catalog data are preserved.',
        tenant: fromSupabase(deleted),
      });
    }

    if (action === 'RESTORE') {
      const restored = await restoreTenant(auth.supabase, id);
      if (!restored) return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
      return NextResponse.json({
        success: true,
        message: 'Vendor restored and reactivated successfully.',
        tenant: fromSupabase(restored),
      });
    }

    if (action === 'UPDATE_VENDOR') {
      const { data: existingRow, error: fetchError } = await auth.supabase
        .from('tenants')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (fetchError) throw fetchError;
      if (!existingRow) return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });

      const existing: any = fromSupabase(existingRow);
      const payload = vendor || body;
      const rawUpdates: Record<string, any> = {};

      for (const key of ALLOWED_TENANT_UPDATE_FIELDS) {
        if (payload[key] !== undefined) {
          rawUpdates[key] =
            typeof payload[key] === 'string' ? payload[key].trim() : payload[key];
        }
      }

      if (rawUpdates.defaultTaxRate !== undefined) {
        rawUpdates.defaultTaxRate = Math.max(0, Number(rawUpdates.defaultTaxRate) || 0);
      }

      const resolvedCountry = resolveCountry({
        country: payload.country ?? existing.country,
        countryCode: payload.countryCode ?? existing.countryCode,
        currency: payload.currency ?? existing.currency,
      });
      const canonical = getTenantCountryFields(resolvedCountry);
      rawUpdates.country = canonical.country;
      rawUpdates.countryCode = canonical.countryCode;
      rawUpdates.currency = canonical.currency;

      if (rawUpdates.phone) {
        rawUpdates.phone = formatInternationalPhone(String(rawUpdates.phone), resolvedCountry);
      }

      const changes = toSupabase(rawUpdates);
      const { data: updatedRow, error: updateError } = await auth.supabase
        .from('tenants')
        .update(changes)
        .eq('id', id)
        .select()
        .maybeSingle();
      if (updateError) throw updateError;

      // Update owner profile name if provided
      if (payload.ownerFullName?.trim()) {
        const { error: ownerError } = await auth.supabase
          .from('profiles')
          .update({ full_name: payload.ownerFullName.trim() })
          .eq('tenant_id', id);
        if (ownerError) throw ownerError;
      }

      return NextResponse.json({
        success: true,
        message: 'Vendor details updated successfully.',
        tenant: fromSupabase(updatedRow),
      });
    }

    let data: any;
    let error: any;
    if (action === 'SET_STATUS') {
      ({ data, error } = await auth.supabase
        .from('tenants')
        .update({ status })
        .eq('id', id)
        .select()
        .maybeSingle());
    } else {
      ({ data, error } = await auth.supabase.rpc('admin_manage_tenant', {
        tenant_id: id,
        action,
        days: Math.max(1, Number(days) || 15),
      }));
    }

    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Tenant not found' }, { status: 404 });

    return NextResponse.json({
      success: true,
      message: 'Tenant updated successfully',
      tenant: fromSupabase(data),
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update tenant' }, { status: 500 });
  }
}

// DELETE endpoint strictly performs a SOFT DELETE — never hard deletes records.
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthenticatedUserAndTenant();
    if (!auth || auth.user.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Super Admin access required' }, { status: 403 });
    }
    const { id } = await params;

    const deleted = await softDeleteTenant(auth.supabase, id);
    if (!deleted) return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });

    return NextResponse.json({
      success: true,
      message: 'Vendor soft-deleted successfully. All orders and catalog data are preserved.',
      tenant: fromSupabase(deleted),
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to soft-delete vendor' }, { status: 500 });
  }
}
