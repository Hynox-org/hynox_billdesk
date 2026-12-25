import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { ACCESS_COOKIE, REFRESH_COOKIE, createPublicClient, createUserClient, throwIfError } from './supabase';
import { fromSupabase } from './supabase-mappers';

const globalForAuth = globalThis as typeof globalThis & {
  __hynoxDevJwtSecret?: string;
  __hynoxAuthCache?: Map<string, { userId: string; user: ProfileRecord; tenant: TenantRecord | null; expiresAt: number }>;
};

const AUTH_CACHE_TTL_MS = 20_000;
const AUTH_CACHE_MAX_SIZE = 200;

function getAuthCache() {
  if (!globalForAuth.__hynoxAuthCache) {
    globalForAuth.__hynoxAuthCache = new Map();
  }
  return globalForAuth.__hynoxAuthCache;
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function getJwtExpMs(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const padded = parts[1].replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(parts[1].length / 4) * 4, '=');
    const payload = JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function invalidateAuthCache(accessToken?: string | null) {
  const cache = getAuthCache();
  if (!accessToken) {
    cache.clear();
    return;
  }
  cache.delete(hashToken(accessToken));
}

export async function invalidateCurrentAuthCache() {
  try {
    const cookieStore = await cookies();
    invalidateAuthCache(cookieStore.get(ACCESS_COOKIE)?.value);
  } catch {
    // Ignore outside request context
  }
}

function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be configured in production');
  }
  if (!globalForAuth.__hynoxDevJwtSecret) {
    globalForAuth.__hynoxDevJwtSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalForAuth.__hynoxDevJwtSecret;
}

const COOKIE_NAME = 'wa_saas_token';

export interface AuthSession {
  userId: string;
  email: string;
  fullName: string;
  role: 'SUPER_ADMIN' | 'VENDOR';
  tenantId?: string;
  businessName?: string;
}

export interface ProfileRecord extends Record<string, any> {
  _id: string; id: string; tenantId?: string; fullName: string; email: string;
  role: 'SUPER_ADMIN' | 'VENDOR'; isActive: boolean; deletedAt?: string | null;
}

export interface TenantRecord extends Record<string, any> {
  _id: string; id: string; plan: 'FREE_TRIAL' | 'REGULAR' | 'PREMIUM' | 'PRO';
  status: 'ACTIVE' | 'SUSPENDED' | 'EXPIRED'; trialEndsAt: string; proExpiresAt?: string | null;
  country?: string | null; countryCode?: string | null; country_code?: string | null; currency?: string | null;
  deletedAt?: string | null;
}

export interface TenantTrialInfo {
  isExpired: boolean; daysRemaining: number; isPro: boolean;
  plan: 'FREE_TRIAL' | 'REGULAR' | 'PREMIUM' | 'PRO'; status: 'ACTIVE' | 'SUSPENDED' | 'EXPIRED';
  trialEndsAt: Date; accessEndsAt: Date;
}

export function signAuthToken(payload: AuthSession): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '15d' });
}

export function verifyAuthToken(token: string): AuthSession | null {
  try { return jwt.verify(token, getJwtSecret()) as AuthSession; } catch { return null; }
}

export async function getSession(): Promise<AuthSession | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  return token ? verifyAuthToken(token) : null;
}

export function computeTrialInfo(tenant: TenantRecord): TenantTrialInfo {
  const trialEndsAt = new Date(tenant.trialEndsAt);
  const isPro = tenant.plan !== 'FREE_TRIAL';
  const subscriptionEnd = tenant.proExpiresAt ? new Date(tenant.proExpiresAt) : new Date(0);
  const accessEndsAt = isPro ? subscriptionEnd : trialEndsAt;
  const daysRemaining = Math.max(0, Math.ceil((accessEndsAt.getTime() - Date.now()) / 86400000));
  const isExpired = tenant.status !== 'ACTIVE' || daysRemaining === 0;
  return { isExpired, daysRemaining, isPro, plan: tenant.plan,
    status: isExpired ? 'EXPIRED' : tenant.status, trialEndsAt, accessEndsAt };
}

async function authenticatedClient() {
  const cookieStore = await cookies();
  let accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  if (!accessToken) return null;

  const cache = getAuthCache();
  const key = hashToken(accessToken);
  const cached = cache.get(key);
  const now = Date.now();
  const tokenExp = getJwtExpMs(accessToken);
  if (cached && cached.expiresAt > now && (!tokenExp || tokenExp > now)) {
    return {
      client: createUserClient(accessToken),
      userId: cached.userId,
      accessToken,
      cachedProfile: cached.user,
      cachedTenant: cached.tenant,
    };
  }
  if (cached) cache.delete(key);

  let client = createUserClient(accessToken);
  let { data: { user } } = await client.auth.getUser(accessToken);
  if (!user) {
    const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;
    if (!refreshToken) return null;
    const { data, error } = await createPublicClient().auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    if (error || !data.session) return null;
    accessToken = data.session.access_token;
    client = createUserClient(accessToken);
    user = data.user;
    if (!user) return null;
    try {
      cookieStore.set(ACCESS_COOKIE, accessToken, authCookieOptions(data.session.expires_in));
      cookieStore.set(REFRESH_COOKIE, data.session.refresh_token, authCookieOptions(15 * 86400));
    } catch {}
  }
  return {
    client,
    userId: user.id,
    accessToken,
    cachedProfile: null as ProfileRecord | null,
    cachedTenant: null as TenantRecord | null,
  };
}

export async function getAuthenticatedUserAndTenant() {
  const auth = await authenticatedClient();
  if (!auth?.userId) return null;

  const session = await getSession();
  if (session && session.userId !== auth.userId) return null;

  let user: ProfileRecord;
  let tenant: TenantRecord | null = null;

  if (auth.cachedProfile) {
    user = auth.cachedProfile;
    tenant = auth.cachedTenant;
  } else {
    // Single joined query (profiles + tenants) to save a full Supabase round trip
    const { data: joinedRow, error: joinedError } = await auth.client
      .from('profiles')
      .select('*, tenant:tenants(*)')
      .eq('id', auth.userId)
      .single();

    if (!joinedError && joinedRow) {
      if (!joinedRow.is_active || joinedRow.deleted_at) return null;
      const { tenant: embeddedTenant, ...profileOnly } = joinedRow as Record<string, any>;
      user = fromSupabase<ProfileRecord>(profileOnly)!;
      const rawTenant = Array.isArray(embeddedTenant) ? embeddedTenant[0] : embeddedTenant;
      if (rawTenant) {
        tenant = fromSupabase<TenantRecord>(rawTenant);
      } else if (user.tenantId) {
        const { data: tenantData, error: tenantError } = await auth.client
          .from('tenants')
          .select('*')
          .eq('id', user.tenantId)
          .single();
        throwIfError(tenantError);
        tenant = fromSupabase<TenantRecord>(tenantData);
      }
    } else {
      const { data: profileRow, error: profileError } = await auth.client
        .from('profiles')
        .select('*')
        .eq('id', auth.userId)
        .single();
      if (profileError || !profileRow || !profileRow.is_active || profileRow.deleted_at) return null;
      user = fromSupabase<ProfileRecord>(profileRow)!;
      if (user.tenantId) {
        const { data, error } = await auth.client.from('tenants').select('*').eq('id', user.tenantId).single();
        throwIfError(error);
        tenant = fromSupabase<TenantRecord>(data);
      }
    }

    if (tenant?.deletedAt && user.role !== 'SUPER_ADMIN') return null;

    // Cache verified auth + profile + tenant briefly to accelerate parallel bursts
    const cache = getAuthCache();
    if (cache.size >= AUTH_CACHE_MAX_SIZE) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey) cache.delete(oldestKey);
    }
    const tokenExp = getJwtExpMs(auth.accessToken);
    const expiresAt = Math.min(
      Date.now() + AUTH_CACHE_TTL_MS,
      tokenExp ? tokenExp - 5_000 : Date.now() + AUTH_CACHE_TTL_MS
    );
    if (expiresAt > Date.now()) {
      cache.set(hashToken(auth.accessToken), {
        userId: auth.userId,
        user,
        tenant,
        expiresAt,
      });
    }
  }

  const trialInfo = tenant ? computeTrialInfo(tenant) : null;
  const currentSession: AuthSession = session || {
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    tenantId: tenant?.id,
    businessName: tenant?.businessName,
  };

  return { session: currentSession, user, tenant, trialInfo, supabase: auth.client };
}

export async function isAuthorizedForReceipt(
  auth: NonNullable<Awaited<ReturnType<typeof getAuthenticatedUserAndTenant>>>,
  orderNumber: string
): Promise<boolean> {
  if (auth.user.role === 'SUPER_ADMIN') return true;
  if (!auth.tenant || !orderNumber?.trim()) return false;
  const clean = orderNumber.trim();
  const candidates = [clean];
  if (clean.toUpperCase().startsWith('ORD-')) {
    candidates.push(clean.replace(/^ORD-/i, 'INV-'));
  } else if (clean.toUpperCase().startsWith('INV-')) {
    candidates.push(clean.replace(/^INV-/i, 'ORD-'));
  }
  const { data, error } = await auth.supabase
    .from('orders')
    .select('id')
    .eq('tenant_id', auth.tenant.id)
    .in('order_number', candidates)
    .limit(1)
    .maybeSingle();
  return !error && Boolean(data?.id);
}

export function authCookieOptions(maxAge: number) {
  return { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/', maxAge };
}

export { COOKIE_NAME };
