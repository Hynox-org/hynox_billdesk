'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import { DEFAULT_CURRENCY, getCurrencyCode, getDefaultTaxLabel, normalizePhoneForWhatsApp, resolveCountry } from '@/lib/country';
import { useSnackbar } from '@/context/SnackbarContext';
import {
  Receipt,
  Search,
  Calendar,
  DollarSign,
  ShoppingBag,
  TrendingUp,
  CheckCircle2,
  Clock,
  X,
  Check,
  RotateCcw,
  Download,
  Trash2,
  AlertTriangle,
  ChevronRight,
  ChevronDown,
  Plus,
  ExternalLink,
  CheckSquare,
  Square,
  Filter,
  Info,
} from 'lucide-react';

interface OrderItem {
  productId?: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  compareAtPrice?: number;
  sku?: string;
  requiresShipping?: boolean;
  taxable?: boolean;
  fulfillmentStatus?: string;
  discount?: number;
  vendor?: string;
}

interface Order {
  _id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  acceptsMarketing?: boolean;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  taxRate?: number;
  taxName?: string;
  discount: number;
  totalAmount: number;
  currency?: string;
  paymentStatus: string;
  paymentMethod?: string;
  notes?: string;
  noteAttributes?: string;
  financialStatus?: string;
  paidAt?: string;
  fulfillmentStatus?: string;
  fulfilledAt?: string;
  cancelledAt?: string;
  shippingMethod?: string;
  shippingCost?: number;
  discountCode?: string;
  refundedAmount?: number;
  outstandingBalance?: number;
  vendor?: string;
  employee?: string;
  location?: string;
  deviceId?: string;
  tags?: string;
  riskLevel?: string;
  source?: string;
  receiptNumber?: string;
  paymentReference?: string;
  paymentId?: string;
  paymentTermsName?: string;
  nextPaymentDueAt?: string;
  paymentReferences?: string;
  duties?: number;
  billingName?: string;
  billingStreet?: string;
  billingAddress1?: string;
  billingAddress2?: string;
  billingCompany?: string;
  billingCity?: string;
  billingZip?: string;
  billingProvince?: string;
  billingProvinceName?: string;
  billingCountry?: string;
  billingPhone?: string;
  shippingName?: string;
  shippingStreet?: string;
  shippingAddress1?: string;
  shippingAddress2?: string;
  shippingCompany?: string;
  shippingCity?: string;
  shippingZip?: string;
  shippingProvince?: string;
  shippingProvinceName?: string;
  shippingCountry?: string;
  shippingPhone?: string;
  tax1Name?: string;
  tax1Value?: number;
  tax2Name?: string;
  tax2Value?: number;
  tax3Name?: string;
  tax3Value?: number;
  tax4Name?: string;
  tax4Value?: number;
  tax5Name?: string;
  tax5Value?: number;
  gstNumber?: string;
  googleProfileUrl?: string;
  createdAt: string;
  updatedAt?: string;
}

interface TenantExportInfo {
  businessName?: string;
  businessType?: string;
  phone?: string;
  address?: string;
  location?: string;
  city?: string;
  province?: string;
  provinceCode?: string;
  zip?: string;
  country?: string;
  defaultEmployee?: string;
  defaultTaxName?: string;
  defaultTaxRate?: number;
  defaultTax2Name?: string;
  deviceId?: string;
}

type DatePreset = 'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'CUSTOM';

// Exact 79 Headers matching the user's sample CSV file
const SHOPIFY_EXPORT_HEADERS = [
  'Name',
  'Email',
  'Financial Status',
  'Paid at',
  'Fulfillment Status',
  'Fulfilled at',
  'Accepts Marketing',
  'Currency',
  'Subtotal',
  'Shipping',
  'Taxes',
  'Total',
  'Discount Code',
  'Discount Amount',
  'Shipping Method',
  'Created at',
  'Lineitem quantity',
  'Lineitem name',
  'Lineitem price',
  'Lineitem compare at price',
  'Lineitem sku',
  'Lineitem requires shipping',
  'Lineitem taxable',
  'Lineitem fulfillment status',
  'Billing Name',
  'Billing Street',
  'Billing Address1',
  'Billing Address2',
  'Billing Company',
  'Billing City',
  'Billing Zip',
  'Billing Province',
  'Billing Country',
  'Billing Phone',
  'Shipping Name',
  'Shipping Street',
  'Shipping Address1',
  'Shipping Address2',
  'Shipping Company',
  'Shipping City',
  'Shipping Zip',
  'Shipping Province',
  'Shipping Country',
  'Shipping Phone',
  'Notes',
  'Note Attributes',
  'Cancelled at',
  'Payment Method',
  'Payment Reference',
  'Refunded Amount',
  'Vendor',
  'Outstanding Balance',
  'Employee',
  'Location',
  'Device ID',
  'Id',
  'Tags',
  'Risk Level',
  'Source',
  'Lineitem discount',
  'Tax 1 Name',
  'Tax 1 Value',
  'Tax 2 Name',
  'Tax 2 Value',
  'Tax 3 Name',
  'Tax 3 Value',
  'Tax 4 Name',
  'Tax 4 Value',
  'Tax 5 Name',
  'Tax 5 Value',
  'Phone',
  'Receipt Number',
  'Duties',
  'Billing Province Name',
  'Shipping Province Name',
  'Payment ID',
  'Payment Terms Name',
  'Next Payment Due At',
  'Payment References',
];

export default function OrdersPage() {
  const router = useRouter();
  const { showSuccess, showError, showWarning } = useSnackbar();

  const [orders, setOrders] = useState<Order[]>([]);
  const [totalOrderCount, setTotalOrderCount] = useState<number>(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [tenantInfo, setTenantInfo] = useState<TenantExportInfo | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<DatePreset>('ALL');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Selection & Action States
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Delete Confirmation Modal
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    orderIds: string[];
    orderNumbers: string[];
    isDeleting: boolean;
  }>({
    isOpen: false,
    orderIds: [],
    orderNumbers: [],
    isDeleting: false,
  });

  const fetchOrders = async (limit: number = 100) => {
    try {
      if (limit > 100) setLoadingMore(true);
      else setLoading(true);
      const res = await fetch(`/api/orders?limit=${limit}`);
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
        setTotalOrderCount(data.pagination?.totalCount ?? (data.orders?.length || 0));
        if (data.currency) setCurrency(data.currency);
        if (data.tenant) setTenantInfo(data.tenant);
      }
    } catch (err) {
      console.error('Error fetching orders:', err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchOrders(100);
  }, []);

  // Filter Logic
  const filteredOrders = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const todayEnd = todayStart + 86400000 - 1;

    const yesterdayStart = todayStart - 86400000;
    const yesterdayEnd = todayStart - 1;

    const weekStart = todayStart - 6 * 86400000;
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    return orders.filter((order) => {
      const orderTime = new Date(order.createdAt).getTime();

      // 1. Date Preset Filter
      if (datePreset === 'TODAY') {
        if (orderTime < todayStart || orderTime > todayEnd) return false;
      } else if (datePreset === 'YESTERDAY') {
        if (orderTime < yesterdayStart || orderTime > yesterdayEnd) return false;
      } else if (datePreset === 'WEEK') {
        if (orderTime < weekStart) return false;
      } else if (datePreset === 'MONTH') {
        if (orderTime < monthStart) return false;
      } else if (datePreset === 'CUSTOM') {
        if (customStartDate) {
          const start = new Date(`${customStartDate}T00:00:00`).getTime();
          if (orderTime < start) return false;
        }
        if (customEndDate) {
          const end = new Date(`${customEndDate}T23:59:59.999`).getTime();
          if (orderTime > end) return false;
        }
      }

      // 2. Status & Payment Filter
      if (statusFilter !== 'ALL') {
        const pStatus = (order.paymentStatus || '').toUpperCase();
        const pMethod = (order.paymentMethod || '').toUpperCase();
        if (statusFilter === 'PAID') {
          if (!pStatus.includes('PAID') && pStatus !== 'COMPLETED') return false;
        } else if (statusFilter === 'PENDING') {
          if (pStatus !== 'PENDING') return false;
        } else if (statusFilter === 'CASH') {
          if (pStatus !== 'PAID_CASH' && pMethod !== 'CASH') return false;
        } else if (statusFilter === 'ONLINE') {
          if (
            pStatus !== 'PAID_ONLINE' &&
            pMethod !== 'CARD' &&
            pMethod !== 'UPI' &&
            !pStatus.includes('ONLINE')
          ) {
            return false;
          }
        }
      }

      // 3. Search Query Filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesNum = order.orderNumber.toLowerCase().includes(q);
        const matchesName = (order.customerName || '').toLowerCase().includes(q);
        const matchesPhone = order.customerPhone.includes(q);
        const matchesItems = order.items.some((item) =>
          item.productName.toLowerCase().includes(q)
        );

        if (!matchesNum && !matchesName && !matchesPhone && !matchesItems) {
          return false;
        }
      }

      return true;
    });
  }, [orders, datePreset, customStartDate, customEndDate, statusFilter, searchQuery]);

  // Dynamic Statistics
  const filteredStats = useMemo(() => {
    const revenue = filteredOrders.reduce((acc, o) => acc + (o.totalAmount || 0), 0);
    const count = filteredOrders.length;
    const avgTicket = count > 0 ? revenue / count : 0;
    return {
      revenue: Number(revenue.toFixed(2)),
      count,
      avgTicket: Number(avgTicket.toFixed(2)),
    };
  }, [filteredOrders]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (searchQuery.trim()) count++;
    if (statusFilter !== 'ALL') count++;
    if (datePreset !== 'ALL') count++;
    return count;
  }, [searchQuery, statusFilter, datePreset]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setDatePreset('ALL');
    setCustomStartDate('');
    setCustomEndDate('');
  };

  // Hold-to-select (Long Press) ref tracking
  const holdTimerRef = React.useRef<NodeJS.Timeout | null>(null);
  const isHoldTriggeredRef = React.useRef(false);
  const touchStartPosRef = React.useRef<{ x: number; y: number } | null>(null);

  const isSelectionActive = selectedIds.length > 0;
  const isSelectModeActive = isSelectMode || isSelectionActive;

  // Selection Handlers
  const handleToggleSelect = (orderId: string) => {
    setSelectedIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  const handleToggleSelectMode = () => {
    if (isSelectModeActive) {
      setIsSelectMode(false);
      setSelectedIds([]);
    } else {
      setIsSelectMode(true);
    }
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.length === filteredOrders.length && filteredOrders.length > 0) {
      setSelectedIds([]);
    } else {
      setIsSelectMode(true);
      setSelectedIds(filteredOrders.map((o) => o._id));
    }
  };

  const startHold = (order: Order, clientX?: number, clientY?: number) => {
    isHoldTriggeredRef.current = false;
    if (clientX !== undefined && clientY !== undefined) {
      touchStartPosRef.current = { x: clientX, y: clientY };
    }
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
    }
    holdTimerRef.current = setTimeout(() => {
      isHoldTriggeredRef.current = true;
      setIsSelectMode(true);
      setSelectedIds((prev) =>
        prev.includes(order._id) ? prev.filter((id) => id !== order._id) : [...prev, order._id]
      );
      if (typeof window !== 'undefined' && window.navigator && 'vibrate' in window.navigator) {
        try {
          window.navigator.vibrate(40);
        } catch (_) {}
      }
    }, 500);
  };

  const cancelHold = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    touchStartPosRef.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartPosRef.current || !e.touches[0]) return;
    const dx = Math.abs(e.touches[0].clientX - touchStartPosRef.current.x);
    const dy = Math.abs(e.touches[0].clientY - touchStartPosRef.current.y);
    if (dx > 8 || dy > 8) {
      cancelHold();
    }
  };

  // Single Order Click Handler:
  // If multi-select is active or hold was just triggered, toggles selection.
  // Otherwise, navigates directly to the dedicated individual receipt page!
  const handleOrderClick = (order: Order) => {
    if (isHoldTriggeredRef.current) {
      isHoldTriggeredRef.current = false;
      return;
    }
    if (isSelectModeActive) {
      handleToggleSelect(order._id);
      return;
    }
    router.push(`/receipt/${order.orderNumber}`);
  };

  // Export Helpers
  const normalizeCurrencyCode = (symbolOrCode?: string): string => {
    const resolvedCountry = resolveCountry(tenantInfo);
    return getCurrencyCode(symbolOrCode || currency, resolvedCountry);
  };

  const formatCSVDate = (dateVal?: string | Date | number): string => {
    if (!dateVal) return '';
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    const year = d.getFullYear();
    const month = pad(d.getMonth() + 1);
    const day = pad(d.getDate());
    const hours = pad(d.getHours());
    const minutes = pad(d.getMinutes());
    const seconds = pad(d.getSeconds());

    const offsetMin = -d.getTimezoneOffset();
    const sign = offsetMin >= 0 ? '+' : '-';
    const absOffset = Math.abs(offsetMin);
    const offsetHours = pad(Math.floor(absOffset / 60));
    const offsetMinutes = pad(absOffset % 60);
    const offsetStr = `${sign}${offsetHours}${offsetMinutes}`;

    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds} ${offsetStr}`;
  };

  const escapeCSVCell = (val: any): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const buildExportRows = (targets: Order[]) => {
    const rows: Record<string, string>[] = [];

    targets.forEach((o) => {
      const rawItems =
        o.items && o.items.length > 0
          ? o.items
          : [
              {
                productName: 'Custom Item',
                unitPrice: o.totalAmount,
                quantity: 1,
                lineTotal: o.totalAmount,
              },
            ];

      const orderName = o.orderNumber
        ? o.orderNumber.startsWith('#')
          ? o.orderNumber
          : `#${o.orderNumber}`
        : '#ORD';
      const email = o.customerEmail || '';
      const rawStatus = (o.financialStatus || o.paymentStatus || 'paid').toLowerCase();
      const financialStatus = rawStatus.includes('pending')
        ? 'pending'
        : rawStatus.includes('paid') || rawStatus === 'completed'
        ? 'paid'
        : rawStatus;
      const createdAtStr = formatCSVDate(o.createdAt);
      const paidAtStr = o.paidAt
        ? formatCSVDate(o.paidAt)
        : financialStatus === 'paid'
        ? createdAtStr
        : '';
      const fulfillmentStatus = o.fulfillmentStatus || 'fulfilled';
      const fulfilledAtStr = o.fulfilledAt ? formatCSVDate(o.fulfilledAt) : createdAtStr;
      const acceptsMarketing = o.acceptsMarketing ? 'yes' : 'no';
      const currencyCode = normalizeCurrencyCode(o.currency || currency);
      const subtotal = Number(o.subtotal || 0).toFixed(2);
      const shipping = Number(o.shippingCost || 0).toFixed(2);
      const taxes = Number(o.tax || 0).toFixed(2);
      const total = Number(o.totalAmount || 0).toFixed(2);
      const discountCode = o.discountCode || '';
      const discountAmount = Number(o.discount || 0).toFixed(2);
      const shippingMethod =
        o.shippingMethod ||
        (o.paymentMethod === 'COD' ? 'CASH ON DELIVERY' : 'Store POS / Walk-in');

      const customerName = o.customerName || 'Valued Customer';
      const tenantCountry = resolveCountry(tenantInfo);
      const cleanCustomerPhone = o.customerPhone
        ? normalizePhoneForWhatsApp(o.customerPhone, tenantCountry)
        : '';
      const billingName = o.billingName || customerName;
      const streetAddress = o.billingStreet || o.billingAddress1 || tenantInfo?.address || '';
      const billingStreet = streetAddress;
      const billingAddress1 = o.billingAddress1 || streetAddress;
      const billingAddress2 = o.billingAddress2 || '';
      const billingCompany = o.billingCompany || '';
      const billingCity = o.billingCity || tenantInfo?.city || '';
      const rawZip = o.billingZip || tenantInfo?.zip || '';
      const billingZip = rawZip ? (rawZip.startsWith("'") ? rawZip : `'${rawZip}`) : '';
      const billingProvince = o.billingProvince || tenantInfo?.provinceCode || '';
      const billingCountry = o.billingCountry || resolveCountry(tenantInfo).code;
      const billingPhone = o.billingPhone
        ? o.billingPhone.replace(/^\+/, '')
        : cleanCustomerPhone;

      const shippingName = o.shippingName || billingName;
      const shippingStreet = o.shippingStreet || streetAddress;
      const shippingAddress1 = o.shippingAddress1 || billingAddress1;
      const shippingAddress2 = o.shippingAddress2 || billingAddress2;
      const shippingCompany = o.shippingCompany || billingCompany;
      const shippingCity = o.shippingCity || billingCity;
      const rawShipZip = o.shippingZip || rawZip;
      const shippingZip = rawShipZip
        ? rawShipZip.startsWith("'")
          ? rawShipZip
          : `'${rawShipZip}`
        : '';
      const shippingProvince = o.shippingProvince || billingProvince;
      const shippingCountry = o.shippingCountry || billingCountry;
      const shippingPhone = o.shippingPhone
        ? o.shippingPhone.replace(/^\+/, '')
        : billingPhone;

      const notes = o.notes || '';
      const noteAttributes = o.noteAttributes || '';
      const cancelledAt = o.cancelledAt ? formatCSVDate(o.cancelledAt) : '';
      const paymentMethod = o.paymentMethod || o.paymentStatus || 'Cash';
      const paymentReference = o.paymentReference || orderName;
      const refundedAmount = Number(o.refundedAmount || 0).toFixed(2);
      const vendorName = o.vendor || tenantInfo?.businessName || 'Store';
      const outstandingBalance = Number(
        o.outstandingBalance !== undefined
          ? o.outstandingBalance
          : financialStatus === 'pending'
          ? o.totalAmount
          : 0
      ).toFixed(2);
      const employee = o.employee || tenantInfo?.defaultEmployee || 'Cashier';
      const location = o.location || tenantInfo?.location || 'Main Store';
      const deviceId = o.deviceId || tenantInfo?.deviceId || '';
      const orderId = o._id || '';
      const tags = o.tags || 'POS, WALK_IN';
      const riskLevel = o.riskLevel || 'Low';
      const source = o.source || 'POS';

      const defaultTaxLabel = getDefaultTaxLabel(tenantCountry);
      const tax1Name =
        o.tax1Name ||
        o.taxName ||
        (o.tax > 0
          ? (tenantInfo?.defaultTaxName || (o.taxRate !== undefined ? `${defaultTaxLabel} ${o.taxRate}%` : `${defaultTaxLabel} 18%`))
          : '');
      const tax1Value =
        o.tax1Value !== undefined && o.tax1Value > 0
          ? Number(o.tax1Value).toFixed(2)
          : o.tax > 0
          ? Number(o.tax).toFixed(2)
          : '';
      const tax2Name = o.tax2Name || tenantInfo?.defaultTax2Name || '';
      const tax2Value =
        o.tax2Value !== undefined && o.tax2Value > 0 ? Number(o.tax2Value).toFixed(2) : '';

      const phone = cleanCustomerPhone;
      const receiptNumber = o.receiptNumber || o.orderNumber;
      const duties = o.duties ? Number(o.duties).toFixed(2) : '';
      const billingProvinceName =
        o.billingProvinceName || tenantInfo?.province || 'Tamil Nadu';
      const shippingProvinceName =
        o.shippingProvinceName || tenantInfo?.province || 'Tamil Nadu';
      const paymentId = o.paymentId || paymentReference;
      const paymentTermsName = o.paymentTermsName || '';
      const nextPaymentDueAt = o.nextPaymentDueAt ? formatCSVDate(o.nextPaymentDueAt) : '';
      const paymentReferences = o.paymentReferences || paymentReference;

      rawItems.forEach((item, idx) => {
        const isFirst = idx === 0;

        const rowObj: Record<string, string> = {
          'Name': orderName,
          'Email': email,
          'Financial Status': isFirst ? financialStatus : '',
          'Paid at': isFirst ? paidAtStr : '',
          'Fulfillment Status': isFirst ? fulfillmentStatus : '',
          'Fulfilled at': isFirst ? fulfilledAtStr : '',
          'Accepts Marketing': isFirst ? acceptsMarketing : '',
          'Currency': isFirst ? currencyCode : '',
          'Subtotal': isFirst ? subtotal : '',
          'Shipping': isFirst ? shipping : '',
          'Taxes': isFirst ? taxes : '',
          'Total': isFirst ? total : '',
          'Discount Code': isFirst ? discountCode : '',
          'Discount Amount': isFirst ? discountAmount : '',
          'Shipping Method': isFirst ? shippingMethod : '',
          'Created at': createdAtStr,
          'Lineitem quantity': String(item.quantity || 1),
          'Lineitem name': item.productName || 'Custom Item',
          'Lineitem price': Number(item.unitPrice || 0).toFixed(2),
          'Lineitem compare at price': item.compareAtPrice
            ? Number(item.compareAtPrice).toFixed(2)
            : '',
          'Lineitem sku': item.sku || '',
          'Lineitem requires shipping': item.requiresShipping ? 'true' : 'false',
          'Lineitem taxable': item.taxable !== false ? 'true' : 'false',
          'Lineitem fulfillment status':
            item.fulfillmentStatus || (isFirst ? fulfillmentStatus : 'not_eligible'),
          'Billing Name': isFirst ? billingName : '',
          'Billing Street': isFirst ? billingStreet : '',
          'Billing Address1': isFirst ? billingAddress1 : '',
          'Billing Address2': isFirst ? billingAddress2 : '',
          'Billing Company': isFirst ? billingCompany : '',
          'Billing City': isFirst ? billingCity : '',
          'Billing Zip': isFirst ? billingZip : '',
          'Billing Province': isFirst ? billingProvince : '',
          'Billing Country': isFirst ? billingCountry : '',
          'Billing Phone': isFirst ? billingPhone : '',
          'Shipping Name': isFirst ? shippingName : '',
          'Shipping Street': isFirst ? shippingStreet : '',
          'Shipping Address1': isFirst ? shippingAddress1 : '',
          'Shipping Address2': isFirst ? shippingAddress2 : '',
          'Shipping Company': isFirst ? shippingCompany : '',
          'Shipping City': isFirst ? shippingCity : '',
          'Shipping Zip': isFirst ? shippingZip : '',
          'Shipping Province': isFirst ? shippingProvince : '',
          'Shipping Country': isFirst ? shippingCountry : '',
          'Shipping Phone': isFirst ? shippingPhone : '',
          'Notes': isFirst ? notes : '',
          'Note Attributes': isFirst ? noteAttributes : '',
          'Cancelled at': isFirst ? cancelledAt : '',
          'Payment Method': isFirst ? paymentMethod : '',
          'Payment Reference': isFirst ? paymentReference : '',
          'Refunded Amount': isFirst ? refundedAmount : '',
          'Vendor': item.vendor || vendorName,
          'Outstanding Balance': isFirst ? outstandingBalance : '',
          'Employee': isFirst ? employee : '',
          'Location': isFirst ? location : '',
          'Device ID': isFirst ? deviceId : '',
          'Id': isFirst ? orderId : '',
          'Tags': isFirst ? tags : '',
          'Risk Level': isFirst ? riskLevel : '',
          'Source': isFirst ? source : '',
          'Lineitem discount': Number(item.discount || 0).toFixed(2),
          'Tax 1 Name': isFirst ? tax1Name : '',
          'Tax 1 Value': isFirst ? tax1Value : '',
          'Tax 2 Name': isFirst ? tax2Name : '',
          'Tax 2 Value': isFirst ? tax2Value : '',
          'Tax 3 Name': isFirst ? o.tax3Name || '' : '',
          'Tax 3 Value':
            isFirst && o.tax3Value ? Number(o.tax3Value).toFixed(2) : '',
          'Tax 4 Name': isFirst ? o.tax4Name || '' : '',
          'Tax 4 Value':
            isFirst && o.tax4Value ? Number(o.tax4Value).toFixed(2) : '',
          'Tax 5 Name': isFirst ? o.tax5Name || '' : '',
          'Tax 5 Value':
            isFirst && o.tax5Value ? Number(o.tax5Value).toFixed(2) : '',
          'Phone': isFirst ? phone : '',
          'Receipt Number': isFirst ? receiptNumber : '',
          'Duties': isFirst ? duties : '',
          'Billing Province Name': isFirst ? billingProvinceName : '',
          'Shipping Province Name': isFirst ? shippingProvinceName : '',
          'Payment ID': isFirst ? paymentId : '',
          'Payment Terms Name': isFirst ? paymentTermsName : '',
          'Next Payment Due At': isFirst ? nextPaymentDueAt : '',
          'Payment References': isFirst ? paymentReferences : '',
        };

        rows.push(rowObj);
      });
    });

    return rows;
  };

  // CSV Export Handler
  const handleExportCSV = async (ordersToExport?: Order[]) => {
    setExporting(true);
    try {
      let targets =
        ordersToExport && ordersToExport.length > 0
          ? ordersToExport
          : selectedIds.length > 0
          ? orders.filter((o) => selectedIds.includes(o._id))
          : filteredOrders;

      if (!ordersToExport && selectedIds.length === 0 && totalOrderCount > orders.length) {
        const res = await fetch('/api/orders?limit=1000');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.orders)) {
            setOrders(data.orders);
            setTotalOrderCount(data.pagination?.totalCount ?? data.orders.length);
            if (datePreset === 'ALL' && statusFilter === 'ALL' && !searchQuery.trim()) {
              targets = data.orders;
            }
          }
        }
      }

      if (targets.length === 0) {
        showWarning('No orders available to export.');
        return;
      }

      const rows = buildExportRows(targets);
      const headerLine = SHOPIFY_EXPORT_HEADERS.map(escapeCSVCell).join(',');
      const dataLines = rows.map((r) =>
        SHOPIFY_EXPORT_HEADERS.map((h) => escapeCSVCell(r[h])).join(',')
      );
      const csvContent = '\uFEFF' + [headerLine, ...dataLines].join('\r\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.setAttribute('download', `Orders_Sales_Export_${dateStr}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showSuccess(`Exported ${targets.length} order(s) to CSV.`);
    } catch (err) {
      console.error('Failed to export CSV file:', err);
      showError('Failed to generate CSV export file.');
    } finally {
      setExporting(false);
    }
  };

  // Excel Export Handler
  const handleExportExcel = async (ordersToExport?: Order[]) => {
    setExporting(true);
    try {
      let targets =
        ordersToExport && ordersToExport.length > 0
          ? ordersToExport
          : selectedIds.length > 0
          ? orders.filter((o) => selectedIds.includes(o._id))
          : filteredOrders;

      if (!ordersToExport && selectedIds.length === 0 && totalOrderCount > orders.length) {
        const res = await fetch('/api/orders?limit=1000');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.orders)) {
            setOrders(data.orders);
            setTotalOrderCount(data.pagination?.totalCount ?? data.orders.length);
            if (datePreset === 'ALL' && statusFilter === 'ALL' && !searchQuery.trim()) {
              targets = data.orders;
            }
          }
        }
      }

      if (targets.length === 0) {
        showWarning('No orders available to export.');
        return;
      }

      const rows = buildExportRows(targets);
      const worksheet = XLSX.utils.json_to_sheet(rows, { header: SHOPIFY_EXPORT_HEADERS });

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'SALES');

      const dateStr = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(workbook, `Orders_Sales_Export_${dateStr}.xlsx`);
      showSuccess(`Exported ${targets.length} order(s) to Excel.`);
    } catch (err) {
      console.error('Failed to export Excel file:', err);
      showError('Failed to generate Excel export file.');
    } finally {
      setExporting(false);
    }
  };

  // Delete Handlers
  const handleOpenDeleteConfirm = (orderIds: string[], e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const matchingNumbers = orders
      .filter((o) => orderIds.includes(o._id))
      .map((o) => o.orderNumber);

    setDeleteConfirm({
      isOpen: true,
      orderIds,
      orderNumbers: matchingNumbers,
      isDeleting: false,
    });
  };

  const handleConfirmDelete = async () => {
    setDeleteConfirm((prev) => ({ ...prev, isDeleting: true }));
    try {
      const res = await fetch('/api/orders', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderIds: deleteConfirm.orderIds }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to delete orders');
      }

      const deletedSet = new Set(deleteConfirm.orderIds);
      setOrders((prev) => prev.filter((o) => !deletedSet.has(o._id)));
      setSelectedIds((prev) => prev.filter((id) => !deletedSet.has(id)));
      const deletedCount = deleteConfirm.orderIds.length;
      setDeleteConfirm({ isOpen: false, orderIds: [], orderNumbers: [], isDeleting: false });
      showSuccess(`Deleted ${deletedCount} order(s) successfully.`);
    } catch (err: any) {
      console.error('Delete error:', err);
      showError(err.message || 'Error occurred while deleting orders.');
      setDeleteConfirm((prev) => ({ ...prev, isDeleting: false }));
    }
  };

  return (
    <div style={{ paddingBottom: '60px' }}>
      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '16px',
          marginBottom: '20px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h1
              style={{
                fontSize: '1.75rem',
                fontWeight: 800,
                letterSpacing: '-0.02em',
                margin: 0,
                color: 'var(--text-main)',
              }}
            >
              Orders
            </h1>
            <span
              style={{
                fontSize: '0.8rem',
                fontWeight: 700,
                padding: '2px 9px',
                borderRadius: '9999px',
                background: 'var(--color-light-green)',
                color: 'var(--primary)',
                border: '1px solid var(--border-medium)',
              }}
            >
              {orders.length}
            </span>
          </div>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '4px 0 0' }}>
            Track sales transactions, export data, and click any order to open its receipt.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => handleExportCSV()}
            disabled={exporting || filteredOrders.length === 0}
            className="btn btn-secondary"
            style={{ gap: '6px' }}
            title="Export orders to standard CSV"
          >
            <Download size={15} style={{ color: 'var(--whatsapp)' }} />
            <span>Export</span>
          </button>

          <Link href="/dashboard/pos" className="btn btn-primary" style={{ gap: '6px' }}>
            <Plus size={16} />
            <span>New Order</span>
          </Link>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '14px',
          marginBottom: '20px',
        }}
      >
        <div className="glass-panel" style={{ padding: '16px 18px', borderRadius: '14px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '4px',
            }}
          >
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              Filtered Revenue
            </span>
            <DollarSign size={17} style={{ color: 'var(--emerald)' }} />
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-main)' }}>
            {currency}
            {filteredStats.revenue.toFixed(2)}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '16px 18px', borderRadius: '14px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '4px',
            }}
          >
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              Matching Orders
            </span>
            <ShoppingBag size={17} style={{ color: 'var(--primary)' }} />
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-main)' }}>
            {filteredStats.count}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '16px 18px', borderRadius: '14px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '4px',
            }}
          >
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              Average Ticket
            </span>
            <TrendingUp size={17} style={{ color: 'var(--whatsapp)' }} />
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-main)' }}>
            {currency}
            {filteredStats.avgTicket.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="orders-filter-container" style={{ marginBottom: '16px' }}>
        <div className="orders-filter-top-row">
          <div className="orders-search-wrapper">
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by order #, customer name, phone, or item..."
              className="form-input orders-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="orders-status-group">
            <div className="orders-status-wrapper">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="orders-filter-select"
              >
                <option value="ALL">All Payment Statuses</option>
                <option value="PAID">All Paid</option>
                <option value="CASH">Paid via Cash</option>
                <option value="ONLINE">Paid via Card / UPI</option>
                <option value="PENDING">Payment Pending</option>
              </select>
              <ChevronDown size={15} className="orders-select-chevron" />
            </div>

            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="btn btn-secondary btn-sm orders-reset-btn"
                title="Reset all filters"
              >
                <RotateCcw size={13} />
                <span>Reset ({activeFiltersCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* Date Preset Buttons */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <div className="orders-preset-group">
              {(
                [
                  ['ALL', 'All Time'],
                  ['TODAY', 'Today'],
                  ['YESTERDAY', 'Yesterday'],
                  ['WEEK', 'Last 7 Days'],
                  ['MONTH', 'This Month'],
                  ['CUSTOM', 'Custom Range'],
                ] as const
              ).map(([presetKey, label]) => (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() => setDatePreset(presetKey)}
                  className={`orders-preset-btn ${datePreset === presetKey ? 'active' : ''}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length > 0 && (
            <div className="orders-selection-actions-bar">
              <button
                type="button"
                onClick={handleToggleSelectMode}
                className={`btn btn-sm ${isSelectModeActive ? 'btn-primary' : 'btn-secondary'} orders-select-toggle-btn`}
                title={isSelectModeActive ? 'Exit selection mode' : 'Toggle selection mode for orders'}
              >
                <CheckSquare size={13} />
                <span>{isSelectModeActive ? 'Done' : 'Select'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleSelectAll}
                className="btn btn-secondary btn-sm orders-select-all-btn"
                title="Select or deselect all matching orders"
              >
                {selectedIds.length === filteredOrders.length && filteredOrders.length > 0
                  ? 'Deselect All'
                  : 'Select All'}
              </button>
            </div>
          )}
        </div>

        {/* Custom Date Range Picker */}
        {datePreset === 'CUSTOM' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginTop: '12px',
              paddingTop: '10px',
              borderTop: '1px solid var(--border-subtle)',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>From:</span>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="form-input"
                style={{ height: '34px', fontSize: '0.82rem', padding: '4px 8px' }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>To:</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="form-input"
                style={{ height: '34px', fontSize: '0.82rem', padding: '4px 8px' }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Small info hint above orders listing */}
      {filteredOrders.length > 0 && !loading && (
        <div className={`orders-hold-hint-bar ${isSelectModeActive ? 'is-active' : ''}`}>
          <div className="orders-hold-hint-content">
            <Info size={14} className="orders-hold-hint-icon" />
            <span>
              {isSelectModeActive
                ? `Selection mode active: Tap any order to select or deselect (${selectedIds.length} of ${filteredOrders.length} selected).`
                : 'Hold any order to select, or use the Select button above to choose orders.'}
            </span>
          </div>
          {isSelectModeActive && (
            <button
              type="button"
              onClick={handleToggleSelectMode}
              className="orders-hold-hint-close-btn"
              title="Clear selection and exit"
            >
              Exit
            </button>
          )}
        </div>
      )}

      {/* Main Orders Content: Desktop Table & Simplified Mobile List */}
      <div className="glass-panel" style={{ padding: '0px', overflow: 'hidden', borderRadius: '16px' }}>
        {loading ? (
          <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading store orders...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div style={{ padding: '60px 20px', textAlign: 'center' }}>
            <Receipt size={38} style={{ color: 'var(--text-muted)', margin: '0 auto 12px auto' }} />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-main)' }}>
              No orders found
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: '0 auto', maxWidth: '380px' }}>
              {orders.length === 0
                ? 'No orders recorded yet. Create your first sale in the New Order Point-of-Sale screen.'
                : 'No orders matched your current filters. Try resetting the search or date presets.'}
            </p>
            {activeFiltersCount > 0 ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="btn btn-secondary btn-sm"
                style={{ marginTop: '16px' }}
              >
                Clear Active Filters
              </button>
            ) : (
              <Link href="/dashboard/pos" className="btn btn-primary btn-sm" style={{ marginTop: '16px', gap: '6px' }}>
                <Plus size={14} />
                <span>Create Order</span>
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* ============================================================== */}
            {/* DESKTOP TABLE VIEW (>850px)                                    */}
            {/* ============================================================== */}
            <div className="orders-table-desktop">
              <div style={{ overflowX: 'auto' }}>
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    textAlign: 'left',
                    fontSize: '0.88rem',
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        background: 'var(--emerald-deep)',
                        borderBottom: '1px solid var(--border-subtle)',
                      }}
                    >
                      <th style={{ width: '42px', padding: '12px 14px', textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={
                            selectedIds.length === filteredOrders.length &&
                            filteredOrders.length > 0
                          }
                          onChange={handleToggleSelectAll}
                          style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: 'var(--whatsapp)' }}
                          title="Select all matching orders"
                        />
                      </th>
                      <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600 }}>
                        Order ID
                      </th>
                      <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600 }}>
                        Date &amp; Time
                      </th>
                      <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600 }}>
                        Customer
                      </th>
                      <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600 }}>
                        Items
                      </th>
                      <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600 }}>
                        Status
                      </th>
                      <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600 }}>
                        Total
                      </th>
                      <th
                        style={{
                          padding: '12px 16px',
                          color: 'var(--text-muted)',
                          fontWeight: 600,
                          textAlign: 'right',
                        }}
                      >
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((o) => {
                      const isSelected = selectedIds.includes(o._id);
                      const totalQty = o.items.reduce((sum, i) => sum + (i.quantity || 1), 0);
                      const dateObj = new Date(o.createdAt);
                      const isPaid =
                        (o.financialStatus && o.financialStatus.toLowerCase().includes('paid')) ||
                        (o.paymentStatus && o.paymentStatus.toUpperCase().includes('PAID'));

                      return (
                        <tr
                          key={o._id}
                          onClick={() => handleOrderClick(o)}
                          onMouseDown={(e) => {
                            if (e.button === 0) startHold(o, e.clientX, e.clientY);
                          }}
                          onMouseMove={(e) => {
                            if (touchStartPosRef.current) {
                              const dx = Math.abs(e.clientX - touchStartPosRef.current.x);
                              const dy = Math.abs(e.clientY - touchStartPosRef.current.y);
                              if (dx > 8 || dy > 8) cancelHold();
                            }
                          }}
                          onMouseUp={cancelHold}
                          onMouseLeave={cancelHold}
                          className={`orders-clickable-row ${isSelected ? 'selected-row' : ''}`}
                          style={{
                            borderBottom: '1px solid var(--border-subtle)',
                            cursor: 'pointer',
                          }}
                          title={isSelectModeActive ? 'Click to toggle selection' : 'Click to view digital receipt, or hold to select'}
                        >
                          <td
                            style={{ padding: '14px', textAlign: 'center' }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelect(o._id)}
                              style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: 'var(--whatsapp)' }}
                            />
                          </td>

                          <td style={{ padding: '14px 16px' }}>
                            <span
                              style={{
                                fontFamily: 'var(--font-mono)',
                                fontWeight: 700,
                                color: 'var(--primary)',
                                fontSize: '0.88rem',
                              }}
                            >
                              {o.orderNumber}
                            </span>
                          </td>

                          <td style={{ padding: '14px 16px', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
                            <div>{dateObj.toLocaleDateString()}</div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                              {dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </td>

                          <td style={{ padding: '14px 16px' }}>
                            <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.88rem' }}>
                              {o.customerName || 'Valued Customer'}
                            </div>
                            <div
                              style={{
                                fontSize: '0.78rem',
                                color: 'var(--whatsapp)',
                                fontFamily: 'var(--font-mono)',
                              }}
                            >
                              +{o.customerPhone}
                            </div>
                          </td>

                          <td
                            style={{
                              padding: '14px 16px',
                              color: 'var(--text-secondary)',
                              fontSize: '0.82rem',
                              maxWidth: '220px',
                            }}
                          >
                            <div
                              style={{
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {o.items.map((i) => i.productName).join(', ')}
                            </div>
                            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                              {totalQty} item{totalQty === 1 ? '' : 's'}
                            </span>
                          </td>

                          <td style={{ padding: '14px 16px' }}>
                            <span
                              className="badge"
                              style={{
                                fontSize: '0.7rem',
                                background: isPaid ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                                color: isPaid ? 'var(--emerald)' : 'var(--moss-badge-text)',
                                border: `1px solid ${isPaid ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
                              }}
                            >
                              {o.paymentMethod || o.paymentStatus}
                            </span>
                          </td>

                          <td
                            style={{
                              padding: '14px 16px',
                              fontWeight: 800,
                              color: 'var(--emerald)',
                              fontSize: '0.92rem',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {o.currency || currency}
                            {o.totalAmount.toFixed(2)}
                          </td>

                          <td
                            style={{ padding: '14px 16px', textAlign: 'right' }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'flex-end',
                                alignItems: 'center',
                                gap: '6px',
                              }}
                            >
                              <Link
                                href={`/receipt/${o.orderNumber}`}
                                className="btn btn-secondary btn-sm"
                                style={{ padding: '4px 9px', fontSize: '0.78rem', gap: '4px', textDecoration: 'none' }}
                                title="Open full receipt page"
                              >
                                <span>Receipt</span>
                                <ChevronRight size={13} />
                              </Link>

                              <button
                                type="button"
                                onClick={(e) => handleOpenDeleteConfirm([o._id], e)}
                                className="btn btn-secondary btn-sm"
                                style={{
                                  padding: '4px 7px',
                                  color: 'var(--danger)',
                                  borderColor: 'rgba(239, 68, 68, 0.25)',
                                }}
                                title="Delete order"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ============================================================== */}
            {/* MOBILE & TABLET SIMPLE LIST VIEW (<=850px)                     */}
            {/* Clean, high-density listing that opens receipt page on click   */}
            {/* ============================================================== */}
            <div className="orders-cards-mobile" style={{ padding: '12px' }}>
              {filteredOrders.map((o) => {
                const isSelected = selectedIds.includes(o._id);
                const totalQty = o.items.reduce((sum, i) => sum + (i.quantity || 1), 0);
                const dateObj = new Date(o.createdAt);
                const isPaid =
                  (o.financialStatus && o.financialStatus.toLowerCase().includes('paid')) ||
                  (o.paymentStatus && o.paymentStatus.toUpperCase().includes('PAID'));

                return (
                  <div
                    key={o._id}
                    onClick={() => handleOrderClick(o)}
                    onTouchStart={(e) => {
                      if (e.touches[0]) {
                        startHold(o, e.touches[0].clientX, e.touches[0].clientY);
                      }
                    }}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={cancelHold}
                    onTouchCancel={cancelHold}
                    onMouseDown={(e) => {
                      if (e.button === 0) startHold(o, e.clientX, e.clientY);
                    }}
                    onMouseMove={(e) => {
                      if (touchStartPosRef.current) {
                        const dx = Math.abs(e.clientX - touchStartPosRef.current.x);
                        const dy = Math.abs(e.clientY - touchStartPosRef.current.y);
                        if (dx > 8 || dy > 8) cancelHold();
                      }
                    }}
                    onMouseUp={cancelHold}
                    onMouseLeave={cancelHold}
                    className={`order-mobile-row ${isSelected ? 'selected' : ''}`}
                  >
                    {/* Left: Checkbox (if multi-select) + Main Info */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                      {isSelectModeActive && (
                        <div onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelect(o._id)}
                            style={{
                              width: '18px',
                              height: '18px',
                              cursor: 'pointer',
                              accentColor: 'var(--whatsapp)',
                            }}
                          />
                        </div>
                      )}

                      <div style={{ minWidth: 0, flex: 1 }}>
                        {/* Top: Order Number & Date */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px' }}>
                          <span
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontWeight: 700,
                              color: 'var(--primary)',
                              fontSize: '0.88rem',
                            }}
                          >
                            {o.orderNumber}
                          </span>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {dateObj.toLocaleDateString([], { month: 'short', day: 'numeric' })},{' '}
                            {dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>

                        {/* Customer line */}
                        <div
                          style={{
                            fontSize: '0.84rem',
                            fontWeight: 600,
                            color: 'var(--text-main)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {o.customerName || 'Valued Customer'}
                          {o.customerPhone && (
                            <span style={{ color: 'var(--text-muted)', fontWeight: 400, marginLeft: '6px', fontSize: '0.78rem' }}>
                              +{o.customerPhone}
                            </span>
                          )}
                        </div>

                        {/* Items summary */}
                        <div
                          style={{
                            fontSize: '0.74rem',
                            color: 'var(--text-secondary)',
                            marginTop: '2px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {totalQty} item{totalQty === 1 ? '' : 's'} • {o.items.map((i) => i.productName).join(', ')}
                        </div>
                      </div>
                    </div>

                    {/* Right: Price, Status Badge, and Navigation Chevron */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, textAlign: 'right' }}>
                      <div>
                        <div
                          style={{
                            fontSize: '1rem',
                            fontWeight: 800,
                            color: 'var(--emerald)',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {o.currency || currency}
                          {o.totalAmount.toFixed(2)}
                        </div>
                        <span
                          className="badge"
                          style={{
                            fontSize: '0.62rem',
                            padding: '1px 6px',
                            background: isPaid ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                            color: isPaid ? 'var(--emerald)' : 'var(--moss-badge-text)',
                            border: `1px solid ${isPaid ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
                            marginTop: '2px',
                          }}
                        >
                          {o.paymentMethod || o.paymentStatus}
                        </span>
                      </div>

                      <ChevronRight size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    </div>
                  </div>
                );
              })}
            </div>
            {totalOrderCount > orders.length && (
              <div
                style={{
                  padding: '14px 18px',
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                  fontSize: '0.84rem',
                  color: 'var(--text-secondary)',
                }}
              >
                <span>
                  Showing <strong>{orders.length}</strong> of <strong>{totalOrderCount}</strong> orders
                </span>
                <button
                  type="button"
                  onClick={() => fetchOrders(1000)}
                  disabled={loadingMore}
                  className="btn btn-secondary btn-sm"
                >
                  {loadingMore ? 'Loading all orders...' : `Load All Orders (${totalOrderCount})`}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Floating Bulk Action Bar when orders are selected */}
      {isSelectionActive && (
        <div className="floating-selection-bar">
          <span
            style={{
              fontSize: '0.82rem',
              fontWeight: 700,
              color: 'var(--text-main)',
              paddingRight: '6px',
              borderRight: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--primary-light)',
              borderRadius: '10px',
              padding: '4px 8px',
            }}
          >
            {selectedIds.length}
          </span>

          <button
            type="button"
            onClick={() => handleExportCSV()}
            disabled={exporting}
            className="btn btn-secondary btn-sm"
            style={{ gap: '5px', fontSize: '0.78rem', padding: '4px 10px' }}
            title="Export selected orders"
          >
            <Download size={13} style={{ color: 'var(--whatsapp)' }} />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={(e) => handleOpenDeleteConfirm(selectedIds, e)}
            className="btn btn-secondary btn-sm"
            style={{
              gap: '5px',
              fontSize: '0.78rem',
              padding: '4px 10px',
              color: 'var(--danger)',
              borderColor: 'rgba(239, 68, 68, 0.3)',
            }}
          >
            <Trash2 size={13} />
            <span>Delete</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedIds([]);
              setIsSelectMode(false);
            }}
            className="btn btn-secondary btn-sm"
            style={{ fontSize: '0.78rem', padding: '4px 10px' }}
          >
            Done
          </button>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm.isOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '420px', borderRadius: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  background: 'rgba(239, 68, 68, 0.15)',
                  color: 'var(--danger)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Trash2 size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>
                  Confirm Order Deletion
                </h3>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Permanent removal from database
                </span>
              </div>
            </div>

            <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', lineHeight: 1.5, margin: '0 0 12px 0' }}>
              Are you sure you want to permanently delete{' '}
              <strong>
                {deleteConfirm.orderIds.length} order{deleteConfirm.orderIds.length === 1 ? '' : 's'}
              </strong>
              ?
            </p>

            <div
              style={{
                background: 'var(--bg-input)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                padding: '8px 12px',
                fontSize: '0.78rem',
                fontFamily: 'var(--font-mono)',
                color: 'var(--text-muted)',
                marginBottom: '14px',
                maxHeight: '80px',
                overflowY: 'auto',
              }}
            >
              {deleteConfirm.orderNumbers.slice(0, 6).join(', ')}
              {deleteConfirm.orderNumbers.length > 6 &&
                ` and ${deleteConfirm.orderNumbers.length - 6} more...`}
            </div>

            <div
              style={{
                background: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                borderRadius: '8px',
                padding: '8px 12px',
                fontSize: '0.76rem',
                color: 'var(--danger)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '16px',
              }}
            >
              <AlertTriangle size={15} style={{ flexShrink: 0 }} />
              <span>This action cannot be undone. Associated records will be wiped.</span>
            </div>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' }}>
              <button
                type="button"
                onClick={() =>
                  setDeleteConfirm({ isOpen: false, orderIds: [], orderNumbers: [], isDeleting: false })
                }
                disabled={deleteConfirm.isDeleting}
                className="btn btn-secondary"
                style={{
                  flex: 1,
                  background: 'var(--bg-card)',
                  color: 'var(--text-main)',
                  border: '1px solid var(--border-medium)',
                  fontWeight: 600,
                  padding: '10px 16px',
                  borderRadius: '10px',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleteConfirm.isDeleting}
                style={{
                  flex: 1,
                  background: '#ef4444',
                  color: '#ffffff',
                  border: '1px solid #dc2626',
                  borderRadius: '10px',
                  padding: '10px 16px',
                  fontWeight: 700,
                  fontSize: '0.92rem',
                  cursor: deleteConfirm.isDeleting ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px rgba(239, 68, 68, 0.3)',
                  transition: 'all 0.2s ease',
                }}
              >
                {deleteConfirm.isDeleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
