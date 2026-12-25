import {
  DEFAULT_COUNTRY,
  buildWhatsAppLink,
  getCurrencySymbol,
  getDialDigits,
  normalizePhoneForWhatsApp,
  resolveCountry,
} from '@/lib/country';

/**
 * Sanitizes phone numbers for WhatsApp wa.me links using country.ts.
 * Strips non-digit characters and prefixes local numbers with the resolved
 * country dial code (defaults to DEFAULT_COUNTRY = India / 91).
 */
export function sanitizeWhatsAppPhone(
  phone: string,
  defaultCountryCode: string = getDialDigits(DEFAULT_COUNTRY)
): string {
  return normalizePhoneForWhatsApp(phone, defaultCountryCode);
}

export interface ReceiptItem {
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  sku?: string;
}

export interface ReceiptOptions {
  businessName: string;
  businessType?: string;
  businessPhone?: string;
  businessAddress?: string;
  businessEmail?: string;
  currency?: string;
  country?: string;
  orderNumber: string;
  customerName?: string;
  customerPhone: string;
  customerGst?: string;
  createdAt?: Date | string;
  items: ReceiptItem[];
  subtotal: number;
  tax: number;
  discount?: number;
  totalAmount: number;
  paymentStatus?: string;
  paymentMethod?: string;
  paymentReference?: string;
  employee?: string;
  notes?: string;
  defaultCountryCode?: string;
  gstNumber?: string;
  showGstOnReceipt?: boolean;
  googleProfileUrl?: string;
  showGoogleReviewOnReceipt?: boolean;
  receiptUrl?: string;
  pdfUrl?: string;
}

/**
 * Builds a clean, concise WhatsApp share message with greeting,
 * invoice download link, and thanks.
 */
export function buildWhatsAppReceiptText(options: ReceiptOptions): string {
  const {
    businessName,
    orderNumber,
    customerName,
    totalAmount,
    discount,
    tax,
    gstNumber,
    showGstOnReceipt,
    pdfUrl,
    receiptUrl,
    googleProfileUrl,
    showGoogleReviewOnReceipt,
  } = options;

  const resolvedCountry = resolveCountry({
    country: options.country,
    countryCode: options.defaultCountryCode,
    currency: options.currency,
  });
  const currency = options.currency?.trim() || getCurrencySymbol(resolvedCountry);

  const candidateLink = (pdfUrl && pdfUrl.trim()) || (receiptUrl && receiptUrl.trim()) || '';
  const downloadLink =
    candidateLink.includes('/receipt/') && !candidateLink.endsWith('/pdf')
      ? candidateLink.replace(/\/receipt\//, '/api/receipts/') + '/pdf'
      : candidateLink;
  const customerGreeting = customerName && customerName.trim() ? customerName.trim() : 'Customer';
  const cleanBusinessName = businessName && businessName.trim() ? businessName.trim() : 'our store';

  const messageParts: string[] = [
    `Dear ${customerGreeting},`,
    `Thank you for your order with *${cleanBusinessName}*! (Order #${orderNumber})`,
  ];

  if (showGstOnReceipt && gstNumber && gstNumber.trim()) {
    messageParts.push(`*GSTIN:* ${gstNumber.trim().toUpperCase()}`);
  }

  const summaryParts: string[] = [];
  if (typeof totalAmount === 'number') {
    summaryParts.push(`*Total Amount:* ${currency}${totalAmount.toFixed(2)}`);
  }
  if (typeof discount === 'number' && discount > 0) {
    summaryParts.push(`*Discount:* -${currency}${discount.toFixed(2)}`);
  }
  if (typeof tax === 'number' && tax > 0) {
    summaryParts.push(`*Tax / GST:* ${currency}${tax.toFixed(2)}`);
  }

  if (summaryParts.length > 0) {
    messageParts.push(summaryParts.join('\n'));
  }

  if (downloadLink) {
    messageParts.push(`View or download your digital receipt:\n${downloadLink}`);
  }

  if (showGoogleReviewOnReceipt && googleProfileUrl && googleProfileUrl.trim()) {
    messageParts.push(`Rate your experience on Google:\n${googleProfileUrl.trim()}`);
  }

  messageParts.push(`Thank you for choosing us!\n*${cleanBusinessName}*`);

  return messageParts.join('\n\n');
}

/**
 * Generates the clickable wa.me URL using country.ts normalization.
 */
export function generateWhatsAppUrl(options: ReceiptOptions): {
  cleanPhone: string;
  url: string;
  rawText: string;
} {
  const resolvedCountry = resolveCountry({
    country: options.country,
    countryCode: options.defaultCountryCode,
    currency: options.currency,
  });
  const rawText = buildWhatsAppReceiptText({
    ...options,
    currency: options.currency?.trim() || resolvedCountry.currency,
    defaultCountryCode: options.defaultCountryCode || getDialDigits(resolvedCountry),
  });
  const { cleanPhone, url } = buildWhatsAppLink(
    options.customerPhone,
    rawText,
    resolvedCountry
  );

  return { cleanPhone, url, rawText };
}
