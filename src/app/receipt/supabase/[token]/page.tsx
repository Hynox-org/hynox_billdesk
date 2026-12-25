import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { getAuthenticatedUserAndTenant, isAuthorizedForReceipt } from '@/lib/auth';
import { getPublicReceiptByIdentifier } from '@/lib/supabase';
import ReceiptView, { ReceiptItemData } from '../../[orderNumber]/ReceiptView';
import ReceiptUnauthorizedView from '@/components/ReceiptUnauthorizedView';
import { getDialDigits, resolveCountry } from '@/lib/country';
import { generateWhatsAppUrl } from '@/lib/whatsapp';

interface ReceiptPageProps {
  params: Promise<{ token: string }>;
}

export default async function SupabaseReceiptPage({ params }: ReceiptPageProps) {
  const { token } = await params;
  const clean = decodeURIComponent(token || '').trim();
  if (!clean) return notFound();

  let order = await getPublicReceiptByIdentifier(clean);

  // If not resolved via direct RPC, fallback to edge function json format
  if (!order) {
    const receiptApi =
      process.env.SUPABASE_PUBLIC_RECEIPT_URL ||
      'https://ahnuolokraefnmtqahhn.supabase.co/functions/v1/public-receipt';
    try {
      const response = await fetch(
        `${receiptApi}?token=${encodeURIComponent(clean)}&format=json`,
        { next: { revalidate: 300 } },
      );
      if (response.ok) {
        order = await response.json();
      }
    } catch {
      // ignore
    }
  }

  if (!order) return notFound();

  const headerList = await headers();
  const host = headerList.get('x-forwarded-host') || headerList.get('host') || 'localhost:3000';
  const proto = headerList.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https');
  const base = (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || `${proto}://${host}`).replace(/\/+$/, '');

  const displayOrderNumber = order.order_number || clean;
  const receiptUrl = `${base}/receipt/${encodeURIComponent(displayOrderNumber)}`;
  const pdfUrl = `${base}/api/receipts/${encodeURIComponent(displayOrderNumber)}/pdf`;

  // Security Gate: Only authenticated store owners and staff can view the interactive receipt actions
  const auth = await getAuthenticatedUserAndTenant();
  if (!auth?.user || !(await isAuthorizedForReceipt(auth, displayOrderNumber))) {
    return <ReceiptUnauthorizedView orderNumber={displayOrderNumber} pdfUrl={pdfUrl} />;
  }
  const orderCountry = resolveCountry({
    country: order.country || auth.tenant?.country,
    countryCode: order.country_code || auth.tenant?.countryCode,
    currency: order.currency || auth.tenant?.currency,
  });
  const businessLabel = order.business_name || 'our store';
  const currencySymbol = order.currency || orderCountry.currency;

  const items: ReceiptItemData[] = (order.items || []).map((item: any) => {
    const qty = Number(item.quantity || 1);
    const unitPrice = Number(item.unit_price || item.unitPrice || 0);
    const lineTotal = Number(item.line_total || item.lineTotal || (qty * unitPrice));
    return {
      productName: String(item.product_name || item.name || item.productName || 'Custom Item'),
      quantity: qty,
      unitPrice,
      lineTotal,
      sku: item.sku || undefined,
    };
  });

  const shared = generateWhatsAppUrl({
    businessName: businessLabel,
    businessType: order.business_type || '',
    businessPhone: order.business_phone || '',
    businessAddress: order.business_address || '',
    currency: currencySymbol,
    country: orderCountry.code,
    defaultCountryCode: getDialDigits(orderCountry),
    orderNumber: displayOrderNumber,
    customerName: order.customer_name || 'Valued Customer',
    customerPhone: order.customer_phone || '',
    createdAt: order.created_at || new Date().toISOString(),
    items,
    subtotal: Number(order.subtotal || 0),
    tax: Number(order.tax || 0),
    discount: Number(order.discount || 0),
    totalAmount: Number(order.total_amount || 0),
    paymentStatus: order.payment_status,
    paymentMethod: order.payment_method,
    paymentReference: order.payment_reference,
    gstNumber: order.gst_number,
    showGstOnReceipt: Boolean(order.show_gst),
    googleProfileUrl: order.google_profile_url,
    showGoogleReviewOnReceipt: Boolean(order.show_google),
    receiptUrl,
    pdfUrl,
  });
  const customerPhone = shared.cleanPhone;
  const whatsappUrl = shared.url;

  return (
    <ReceiptView
      orderNumber={displayOrderNumber}
      customerName={order.customer_name || 'Valued Customer'}
      customerPhone={customerPhone}
      customerEmail={order.customer_email || undefined}
      notes={order.notes || undefined}
      createdAt={order.created_at || new Date().toISOString()}
      items={items}
      subtotal={Number(order.subtotal || 0)}
      tax={Number(order.tax || 0)}
      taxRate={order.tax_rate !== undefined ? Number(order.tax_rate) : undefined}
      taxName={order.tax_name || 'GST'}
      isTaxIncluded={Boolean(order.is_tax_included)}
      taxType={order.tax_type}
      discount={Number(order.discount || 0)}
      totalAmount={Number(order.total_amount || 0)}
      currency={currencySymbol}
      paymentStatus={order.payment_status || 'PAID'}
      paymentMethod={order.payment_method || undefined}
      paymentReference={order.payment_reference || undefined}
      paymentId={order.payment_id || undefined}
      gstNumber={order.gst_number || undefined}
      showGst={Boolean(order.show_gst)}
      googleProfileUrl={order.google_profile_url || undefined}
      showGoogle={Boolean(order.show_google)}
      businessName={businessLabel}
      businessAddress={order.business_address || undefined}
      businessPhone={order.business_phone || undefined}
      whatsappUrl={whatsappUrl}
      receiptUrl={receiptUrl}
      pdfUrl={pdfUrl}
    />
  );
}
