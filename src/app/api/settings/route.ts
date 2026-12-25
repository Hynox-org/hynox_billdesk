import { NextRequest, NextResponse } from 'next/server';
import { authCookieOptions, getAuthenticatedUserAndTenant, invalidateCurrentAuthCache, signAuthToken, COOKIE_NAME } from '@/lib/auth';
import { fromSupabase, toSupabase } from '@/lib/supabase-mappers';
import { formatInternationalPhone, getTenantCountryFields, resolveCountry } from '@/lib/country';

export async function GET() {
  const auth = await getAuthenticatedUserAndTenant();
  if (!auth?.tenant) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const resolvedCountry = resolveCountry(auth.tenant);
  return NextResponse.json({ success: true, user: auth.user, tenant: { ...auth.tenant,
    ...getTenantCountryFields(resolvedCountry),
    daysRemaining: auth.trialInfo?.daysRemaining ?? 0, isExpired: auth.trialInfo?.isExpired ?? false, isPro: auth.trialInfo?.isPro ?? false } });
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await getAuthenticatedUserAndTenant();
    if (!auth?.tenant) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json();
    if (body.fullName?.trim()) {
      const { error: profileUpdateError } = await auth.supabase
        .from('profiles')
        .update({ full_name: body.fullName.trim() })
        .eq('id', auth.user.id);
      if (profileUpdateError) {
        return NextResponse.json({ error: profileUpdateError.message || 'Failed to update profile name' }, { status: 400 });
      }
    }
    const allowed = ['businessName','businessType','phone','address','currency','location','city','province','provinceCode','zip','country','countryCode',
      'defaultEmployee','defaultTaxName','defaultTaxRate','defaultTax2Name','deviceId','gstNumber','showGstOnReceipt','enableTaxOnCheckout',
      'defaultTaxType','googleProfileUrl','showGoogleReviewOnReceipt'];
    const rawUpdates = Object.fromEntries(allowed.filter((key) => body[key] !== undefined).map((key) => [key, typeof body[key] === 'string' ? body[key].trim() : body[key]]));
    if (body.country !== undefined || body.countryCode !== undefined || body.currency !== undefined) {
      const targetCountry = resolveCountry({
        country: body.country ?? auth.tenant.country,
        countryCode: body.countryCode ?? auth.tenant.countryCode,
        currency: body.currency ?? auth.tenant.currency,
      });
      const canonical = getTenantCountryFields(targetCountry);
      rawUpdates.country = canonical.country;
      rawUpdates.countryCode = canonical.countryCode;
      rawUpdates.currency = canonical.currency;
      if (rawUpdates.phone) {
        rawUpdates.phone = formatInternationalPhone(String(rawUpdates.phone), targetCountry);
      }
    } else if (rawUpdates.phone) {
      rawUpdates.phone = formatInternationalPhone(String(rawUpdates.phone), resolveCountry(auth.tenant));
    }
    const changes = toSupabase(rawUpdates);
    if (Object.keys(changes).length) {
      const { error: tenantUpdateError } = await auth.supabase
        .from('tenants')
        .update(changes)
        .eq('id', auth.tenant.id);
      if (tenantUpdateError) {
        return NextResponse.json({ error: tenantUpdateError.message || 'Failed to update business settings' }, { status: 400 });
      }
    }
    const [{ data: userRow, error: userFetchError }, { data: tenantRow, error: tenantFetchError }] = await Promise.all([
      auth.supabase.from('profiles').select('*').eq('id', auth.user.id).single(),
      auth.supabase.from('tenants').select('*').eq('id', auth.tenant.id).single(),
    ]);
    if (userFetchError || tenantFetchError) {
      return NextResponse.json({ error: userFetchError?.message || tenantFetchError?.message || 'Failed to reload updated settings' }, { status: 500 });
    }
    const user: any = fromSupabase(userRow);
    const rawTenant: any = fromSupabase(tenantRow);
    const tenant: any = { ...rawTenant, ...getTenantCountryFields(resolveCountry(rawTenant)) };
    await invalidateCurrentAuthCache();
    const token = signAuthToken({ userId: user.id, email: user.email, fullName: user.fullName,
      role: user.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'VENDOR', tenantId: tenant.id, businessName: tenant.businessName });
    const response = NextResponse.json({ success: true, message: 'Business and personal profile saved successfully', user, tenant });
    response.cookies.set(COOKIE_NAME, token, authCookieOptions(15 * 86400));
    return response;
  } catch (error: any) { return NextResponse.json({ error: error.message || 'Failed to update settings' }, { status: 500 }); }
}
