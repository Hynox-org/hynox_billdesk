import { NextRequest, NextResponse } from 'next/server';
import { createPublicClient } from '@/lib/supabase';
import { formatInternationalPhone, getTenantCountryFields, resolveCountry } from '@/lib/country';

export async function POST(req: NextRequest) {
  try {
    const { email, type, password, metadata, isResend } = await req.json();
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return NextResponse.json({ error: 'Invalid email address format' }, { status: 400 });
    }

    const supabase = createPublicClient();

    if (type === 'REGISTER') {
      // Check soft-deleted and existing accounts (including auth.users, profiles, and tenants)
      try {
        const { data: emailStatus, error: checkError } = await supabase.rpc(
          'check_registration_email',
          { requested_email: normalizedEmail }
        );
        if (!checkError && emailStatus) {
          if (emailStatus === 'SOFT_DELETED') {
            return NextResponse.json(
              {
                error:
                  'This email belongs to a deleted/deactivated vendor account. Please contact support to restore it.',
              },
              { status: 409 }
            );
          }
          if (!isResend && (emailStatus === 'ACTIVE' || emailStatus === 'EXISTS')) {
            return NextResponse.json(
              { error: 'An account with this email already exists. Please sign in instead.' },
              { status: 409 }
            );
          }
        }
      } catch {
        // RPC not deployed yet; fall back to Supabase Auth signUp checks below
      }

      if (isResend) {
        const { error: resendError } = await supabase.auth.resend({
          type: 'signup',
          email: normalizedEmail,
        });
        if (resendError) {
          return NextResponse.json({ error: resendError.message }, { status: 400 });
        }
        return NextResponse.json({
          success: true,
          message: `Verification code resent to ${normalizedEmail}`,
        });
      }

      if (!password || String(password).length < 6) {
        return NextResponse.json(
          { error: 'Password must be at least 6 characters long' },
          { status: 400 }
        );
      }

      const rawMeta = metadata || {};
      const resolvedCountry = resolveCountry({
        country: rawMeta.country,
        countryCode: rawMeta.country_code || rawMeta.countryCode,
        currency: rawMeta.currency,
      });
      const canonical = getTenantCountryFields(resolvedCountry);
      const normalizedMeta = {
        ...rawMeta,
        country: canonical.country,
        country_code: canonical.countryCode,
        currency: canonical.currency,
        phone: rawMeta.phone ? formatInternationalPhone(String(rawMeta.phone), resolvedCountry) : '',
      };

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: { data: normalizedMeta },
      });

      const alreadyExists =
        Boolean(signUpError?.message?.toLowerCase().includes('already registered')) ||
        (!signUpError &&
          Boolean(data?.user) &&
          Array.isArray(data.user?.identities) &&
          data.user.identities.length === 0);

      if (alreadyExists) {
        return NextResponse.json(
          { error: 'An account with this email already exists. Please sign in instead.' },
          { status: 409 }
        );
      }

      if (signUpError) {
        return NextResponse.json({ error: signUpError.message }, { status: 400 });
      }
    } else if (type === 'FORGOT_PASSWORD') {
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    } else {
      return NextResponse.json(
        { error: 'Password-change verification must be requested while signed in' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Verification code dispatched to ${normalizedEmail}`,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to send verification code' },
      { status: 500 }
    );
  }
}
