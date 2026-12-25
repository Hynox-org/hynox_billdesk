import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserAndTenant } from '@/lib/auth';
import { createPublicClient } from '@/lib/supabase';
import { fromSupabase, rowsFromSupabase } from '@/lib/supabase-mappers';
import { formatInternationalPhone, getTenantCountryFields, resolveCountry } from '@/lib/country';

export async function GET() {
  try {
    const auth = await getAuthenticatedUserAndTenant();
    if (!auth || auth.user.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Super Admin access required' }, { status: 403 });
    }

    const [{ data, error }, { data: fullTenantRows }, { data: profileRows }] = await Promise.all([
      auth.supabase.rpc('admin_get_tenants_overview'),
      auth.supabase.from('tenants').select('*'),
      auth.supabase.from('profiles').select('*'),
    ]);
    if (error) throw error;

    const tenantById = new Map<string, any>();
    for (const row of rowsFromSupabase(fullTenantRows)) {
      tenantById.set(row.id, row);
    }

    const ownerByTenantId = new Map<string, any>();
    for (const row of rowsFromSupabase(profileRows)) {
      if (row.tenantId && !ownerByTenantId.has(row.tenantId)) {
        ownerByTenantId.set(row.tenantId, row);
      }
    }

    const overviewTenants: any[] = data?.tenants || [];
    const seenIds = new Set<string>();

    const mapTenant = (overviewRow: any, fullTenant?: any) => {
      const merged: any = {
        ...(fullTenant || {}),
        ...(overviewRow ? fromSupabase(overviewRow) : {}),
      };
      const tenantId = merged.id;
      if (tenantId) seenIds.add(tenantId);

      const resolvedCountry = resolveCountry(merged);
      const canonical = getTenantCountryFields(resolvedCountry);
      const isPro = merged.plan !== 'FREE_TRIAL';
      const accessEnd = new Date(isPro ? merged.proExpiresAt || 0 : merged.trialEndsAt);
      const deletedAt = fullTenant?.deletedAt ?? merged.deletedAt ?? null;
      const isDeleted = Boolean(deletedAt);
      const isExpired = isDeleted || merged.status !== 'ACTIVE' || accessEnd.getTime() <= Date.now();
      const ownerProfile = ownerByTenantId.get(tenantId);

      return {
        ...merged,
        country: canonical.country,
        countryCode: canonical.countryCode,
        currency: canonical.currency,
        deletedAt,
        isDeleted,
        accessEndsAt: isNaN(accessEnd.getTime()) ? new Date(0).toISOString() : accessEnd.toISOString(),
        daysRemaining: isDeleted
          ? 0
          : Math.max(0, Math.ceil((accessEnd.getTime() - Date.now()) / 86400000)),
        isExpired,
        isPro,
        productCount: Number(overviewRow?.product_count ?? merged.productCount ?? 0),
        totalOrders: Number(overviewRow?.total_orders ?? merged.totalOrders ?? 0),
        totalGmv: Number(overviewRow?.total_gmv ?? merged.totalGmv ?? 0),
        owner: {
          id: ownerProfile?.id || undefined,
          fullName: ownerProfile?.fullName || overviewRow?.owner_name || 'Vendor Owner',
          email: ownerProfile?.email || overviewRow?.owner_email || '',
          isActive: ownerProfile ? Boolean(ownerProfile.isActive) && !ownerProfile.deletedAt : true,
          deletedAt: ownerProfile?.deletedAt || null,
        },
      };
    };

    const tenants = overviewTenants.map((row: any) => mapTenant(row, tenantById.get(row.id)));

    // Include any tenants present in the table but filtered out of overview RPC (e.g. soft-deleted)
    for (const [id, fullTenant] of tenantById.entries()) {
      if (!seenIds.has(id)) {
        tenants.push(mapTenant(null, fullTenant));
      }
    }

    const baseStats = fromSupabase(data?.stats) || {};
    const deletedCount = tenants.filter((t) => t.isDeleted).length;

    return NextResponse.json({
      success: true,
      stats: {
        ...baseStats,
        deletedTenants: deletedCount,
      },
      tenants,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Error fetching system tenants' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthenticatedUserAndTenant();
    if (!auth || auth.user.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Super Admin access required' }, { status: 403 });
    }

    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const fullName = String(body.fullName || '').trim();
    const businessName = String(body.businessName || '').trim();
    const businessType = String(body.businessType || 'Retail shops').trim();
    const address = String(body.address || '').trim();

    if (!fullName || !businessName) {
      return NextResponse.json({ error: 'Owner full name and business name are required' }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'Temporary password must be at least 6 characters' }, { status: 400 });
    }
    if (!String(body.phone || '').trim()) {
      return NextResponse.json({ error: 'Business WhatsApp phone number is required' }, { status: 400 });
    }

    const publicClient = createPublicClient();

    // Check existing / soft-deleted accounts first
    try {
      const { data: emailStatus, error: checkError } = await publicClient.rpc(
        'check_registration_email',
        { requested_email: email }
      );
      if (!checkError && emailStatus) {
        if (emailStatus === 'SOFT_DELETED') {
          return NextResponse.json(
            {
              error:
                'This email belongs to a soft-deleted vendor account. Restore the existing vendor instead of creating a duplicate.',
            },
            { status: 409 }
          );
        }
        if (emailStatus === 'ACTIVE' || emailStatus === 'EXISTS') {
          return NextResponse.json(
            { error: 'An account with this email already exists.' },
            { status: 409 }
          );
        }
      }
    } catch {
      // RPC not deployed yet; fall back to signUp duplicate check
    }

    const resolvedCountry = resolveCountry({
      country: body.country,
      countryCode: body.countryCode || body.country_code,
      currency: body.currency,
    });
    const canonical = getTenantCountryFields(resolvedCountry);
    const fullPhone = formatInternationalPhone(String(body.phone), resolvedCountry);

    const { data, error: signUpError } = await publicClient.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          business_name: businessName,
          business_type: businessType,
          phone: fullPhone,
          address,
          currency: canonical.currency,
          country: canonical.country,
          country_code: canonical.countryCode,
        },
      },
    });

    const alreadyExists =
      Boolean(signUpError?.message?.toLowerCase().includes('already registered')) ||
      (!signUpError &&
        Boolean(data?.user) &&
        Array.isArray(data.user?.identities) &&
        data.user.identities.length === 0);

    if (alreadyExists) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }
    if (signUpError) {
      return NextResponse.json({ error: signUpError.message }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        message: `Vendor "${businessName}" created. A verification email has been sent to ${email} to confirm login.`,
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to create vendor' }, { status: 500 });
  }
}
