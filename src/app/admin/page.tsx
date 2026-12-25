'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Shield,
  Store,
  Clock,
  CheckCircle,
  AlertTriangle,
  Sparkles,
  Search,
  MessageSquare,
  ExternalLink,
  DollarSign,
  TrendingUp,
  LogOut,
  RefreshCw,
  Plus,
  Ban,
  Edit3,
  Trash2,
  RotateCcw,
  X,
  Save,
  UserPlus,
  Package,
  Layers,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import CountryDropdown from '@/components/CountryDropdown';
import {
  Country,
  DEFAULT_COUNTRY,
  buildWhatsAppLink,
  formatInternationalPhone,
  getTenantCountryFields,
  resolveCountry,
  stripDialCode,
  validateNationalPhone,
} from '@/lib/country';
import { BUSINESS_TYPES } from '@/lib/businessTypes';
import { useSnackbar } from '@/context/SnackbarContext';

interface TenantItem {
  id: string;
  businessName: string;
  businessType?: string;
  slug: string;
  phone: string;
  currency: string;
  country?: string;
  countryCode?: string;
  address?: string;
  location?: string;
  city?: string;
  province?: string;
  provinceCode?: string;
  zip?: string;
  defaultEmployee?: string;
  defaultTaxName?: string;
  defaultTaxRate?: number;
  defaultTax2Name?: string;
  defaultTaxType?: 'EXCLUDED' | 'INCLUDED';
  enableTaxOnCheckout?: boolean;
  gstNumber?: string;
  showGstOnReceipt?: boolean;
  googleProfileUrl?: string;
  showGoogleReviewOnReceipt?: boolean;
  deviceId?: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'EXPIRED';
  plan: 'FREE_TRIAL' | 'REGULAR' | 'PREMIUM' | 'PRO';
  trialStartsAt: string;
  trialEndsAt: string;
  accessEndsAt: string;
  daysRemaining: number;
  isExpired: boolean;
  isPro: boolean;
  isDeleted?: boolean;
  deletedAt?: string | null;
  createdAt: string;
  owner: {
    id?: string;
    fullName: string;
    email: string;
    isActive: boolean;
    deletedAt?: string | null;
  } | null;
  productCount: number;
  totalOrders: number;
  totalGmv: number;
}

interface Stats {
  totalTenants: number;
  activeTrials: number;
  expiredTrials: number;
  regularSubscribers: number;
  premiumSubscribers: number;
  totalOrders: number;
  totalGmv: number;
  deletedTenants?: number;
}

type StatusFilter = 'ALL' | 'ACTIVE' | 'TRIAL' | 'PAID' | 'SUSPENDED' | 'DELETED';
type AdminView = 'VENDORS' | 'CATALOG';
type CatalogStockFilter = 'ALL' | 'AVAILABLE' | 'UNAVAILABLE' | 'OUT_OF_STOCK';

interface AdminCatalogProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  sku: string;
  isAvailable: boolean;
  trackStock: boolean;
  stockQuantity: number;
  imageUrl: string;
  categoryId: string | null;
  createdAt?: string;
}

interface AdminCatalogCategory {
  id: string;
  name: string;
  displayOrder: number;
  isActive: boolean;
  products: AdminCatalogProduct[];
}

interface AdminCatalogVendor {
  id: string;
  businessName: string;
  businessType: string;
  status: string;
  isDeleted: boolean;
  country: string;
  countryCode: string;
  currency: string;
  currencyCode: string;
  countryName: string;
  categoryCount: number;
  productCount: number;
  categories: AdminCatalogCategory[];
}

interface AdminCatalogSummary {
  totalVendors: number;
  totalCategories: number;
  totalProducts: number;
  availableProducts: number;
  outOfStockProducts: number;
}

const INITIAL_CREATE_FORM = {
  fullName: '',
  email: '',
  password: '',
  businessName: '',
  businessType: 'Retail shops',
  phone: '',
  address: '',
};

export default function SuperAdminPage() {
  const router = useRouter();
  const { showSuccess, showError, showWarning } = useSnackbar();
  const [tenants, setTenants] = useState<TenantItem[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [adminView, setAdminView] = useState<AdminView>('VENDORS');

  // Admin Catalog Explorer State
  const [catalogVendors, setCatalogVendors] = useState<AdminCatalogVendor[]>([]);
  const [catalogSummary, setCatalogSummary] = useState<AdminCatalogSummary | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [catalogVendorFilter, setCatalogVendorFilter] = useState<string>('ALL');
  const [catalogStockFilter, setCatalogStockFilter] = useState<CatalogStockFilter>('ALL');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [expandedVendorIds, setExpandedVendorIds] = useState<Record<string, boolean>>({});

  // Create Vendor Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState(INITIAL_CREATE_FORM);
  const [createCountry, setCreateCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [creatingVendor, setCreatingVendor] = useState(false);

  // Edit Vendor Modal
  const [editingVendor, setEditingVendor] = useState<TenantItem | null>(null);
  const [editCountry, setEditCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [editForm, setEditForm] = useState<Record<string, any>>({});
  const [loadingEditDetails, setLoadingEditDetails] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  // Soft Delete Confirmation Modal
  const [softDeleteTarget, setSoftDeleteTarget] = useState<TenantItem | null>(null);
  const [deletingVendor, setDeletingVendor] = useState(false);

  const fetchAdminData = async () => {
    try {
      const res = await fetch('/api/admin/tenants');
      if (res.status === 401 || res.status === 403) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load vendors');
      }
      if (data.success) {
        setTenants(data.tenants || []);
        setStats(data.stats || null);
      }
    } catch (err: any) {
      showError(err?.message || 'Failed to load tenants data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, [router]);

  const fetchCatalogData = async () => {
    setCatalogLoading(true);
    try {
      const res = await fetch('/api/admin/catalog');
      if (res.status === 401 || res.status === 403) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load catalog data');
      }
      const list: AdminCatalogVendor[] = data.vendors || [];
      setCatalogVendors(list);
      setCatalogSummary(data.summary || null);
      setCatalogLoaded(true);
      setExpandedVendorIds((prev) => {
        if (Object.keys(prev).length > 0) return prev;
        const initial: Record<string, boolean> = {};
        list.slice(0, 3).forEach((v) => {
          initial[v.id] = true;
        });
        return initial;
      });
    } catch (err: any) {
      showError(err?.message || 'Failed to load products & categories');
    } finally {
      setCatalogLoading(false);
    }
  };

  useEffect(() => {
    if (adminView === 'CATALOG' && !catalogLoaded && !catalogLoading) {
      fetchCatalogData();
    }
  }, [adminView, catalogLoaded, catalogLoading]);

  const handleViewVendorProducts = (tenantId: string) => {
    setCatalogVendorFilter(tenantId);
    setCatalogStockFilter('ALL');
    setCatalogSearch('');
    setExpandedVendorIds((prev) => ({ ...prev, [tenantId]: true }));
    setAdminView('CATALOG');
  };

  const toggleVendorExpanded = (vendorId: string) => {
    setExpandedVendorIds((prev) => ({ ...prev, [vendorId]: !prev[vendorId] }));
  };

  const handleAction = async (tenantId: string, action: string, extra?: Record<string, any>) => {
    setActionLoading(`${tenantId}-${action}`);
    try {
      const res = await fetch(`/api/admin/tenants/${tenantId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed');

      showSuccess(data.message || 'Action completed successfully');
      fetchAdminData();
    } catch (err: any) {
      showError(err.message || 'Action failed');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCreateVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.fullName.trim() || !createForm.businessName.trim()) {
      showError('Owner full name and business name are required.');
      return;
    }
    const phoneCheck = validateNationalPhone(createForm.phone, createCountry);
    if (!phoneCheck.valid) {
      showError(
        `Please enter a valid ${phoneCheck.expectedLabel}-digit WhatsApp number for ${createCountry.name} (${createCountry.dialCode}).`
      );
      return;
    }
    if (createForm.password.length < 6) {
      showError('Temporary password must be at least 6 characters.');
      return;
    }

    setCreatingVendor(true);
    try {
      const canonical = getTenantCountryFields(createCountry);
      const res = await fetch('/api/admin/tenants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: createForm.fullName.trim(),
          email: createForm.email.trim().toLowerCase(),
          password: createForm.password,
          businessName: createForm.businessName.trim(),
          businessType: createForm.businessType,
          phone: formatInternationalPhone(phoneCheck.subscriber, createCountry),
          address: createForm.address.trim(),
          country: canonical.country,
          countryCode: canonical.countryCode,
          currency: canonical.currency,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create vendor');

      showSuccess(data.message || 'Vendor created successfully.');
      setShowCreateModal(false);
      setCreateForm(INITIAL_CREATE_FORM);
      setCreateCountry(DEFAULT_COUNTRY);
      fetchAdminData();
    } catch (err: any) {
      showError(err.message || 'Failed to create vendor');
    } finally {
      setCreatingVendor(false);
    }
  };

  const populateEditForm = (tenant: TenantItem) => {
    const resolved = resolveCountry(tenant);
    setEditCountry(resolved);
    setEditForm({
      ownerFullName: tenant.owner?.fullName || '',
      ownerEmail: tenant.owner?.email || '',
      businessName: tenant.businessName || '',
      businessType: tenant.businessType || 'Retail shops',
      phone: stripDialCode(tenant.phone || '', resolved),
      location: tenant.location || 'Main Store',
      address: tenant.address || '',
      city: tenant.city || '',
      province: tenant.province || '',
      provinceCode: tenant.provinceCode || '',
      zip: tenant.zip || '',
      defaultEmployee: tenant.defaultEmployee || '',
      defaultTaxName: tenant.defaultTaxName || '',
      defaultTaxRate: tenant.defaultTaxRate ?? 0,
      defaultTax2Name: tenant.defaultTax2Name || '',
      defaultTaxType: tenant.defaultTaxType || 'EXCLUDED',
      enableTaxOnCheckout: Boolean(tenant.enableTaxOnCheckout),
      gstNumber: tenant.gstNumber || '',
      showGstOnReceipt: Boolean(tenant.showGstOnReceipt),
      googleProfileUrl: tenant.googleProfileUrl || '',
      showGoogleReviewOnReceipt: Boolean(tenant.showGoogleReviewOnReceipt),
      deviceId: tenant.deviceId || '',
    });
  };

  const handleOpenEdit = async (tenant: TenantItem) => {
    setEditingVendor(tenant);
    populateEditForm(tenant);
    setLoadingEditDetails(true);
    try {
      const res = await fetch(`/api/admin/tenants/${tenant.id}`);
      const data = await res.json();
      if (res.ok && data.tenant) {
        setEditingVendor({ ...tenant, ...data.tenant });
        populateEditForm({ ...tenant, ...data.tenant });
      }
    } catch {
      showWarning('Loaded cached vendor details; latest refresh failed.');
    } finally {
      setLoadingEditDetails(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVendor) return;
    if (!String(editForm.businessName || '').trim()) {
      showError('Business name is required.');
      return;
    }

    const phoneCheck = validateNationalPhone(editForm.phone, editCountry);
    if (String(editForm.phone || '').trim() && !phoneCheck.valid) {
      showError(
        `Please enter a valid ${phoneCheck.expectedLabel}-digit WhatsApp number for ${editCountry.name} (${editCountry.dialCode}).`
      );
      return;
    }

    setSavingEdit(true);
    try {
      const canonical = getTenantCountryFields(editCountry);
      const res = await fetch(`/api/admin/tenants/${editingVendor.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'UPDATE_VENDOR',
          vendor: {
            ...editForm,
            phone: String(editForm.phone || '').trim()
              ? formatInternationalPhone(phoneCheck.subscriber, editCountry)
              : '',
            country: canonical.country,
            countryCode: canonical.countryCode,
            currency: canonical.currency,
            defaultTaxRate: Number(editForm.defaultTaxRate) || 0,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update vendor');

      showSuccess(data.message || 'Vendor updated successfully.');
      setEditingVendor(null);
      fetchAdminData();
    } catch (err: any) {
      showError(err.message || 'Failed to update vendor');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmSoftDelete = async () => {
    if (!softDeleteTarget) return;
    setDeletingVendor(true);
    try {
      const res = await fetch(`/api/admin/tenants/${softDeleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to soft-delete vendor');

      showSuccess(
        data.message ||
          `"${softDeleteTarget.businessName}" soft-deleted. Data is preserved and can be restored anytime.`
      );
      setSoftDeleteTarget(null);
      fetchAdminData();
    } catch (err: any) {
      showError(err.message || 'Failed to soft-delete vendor');
    } finally {
      setDeletingVendor(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  };

  const filterCounts = useMemo(() => {
    return {
      ALL: tenants.length,
      ACTIVE: tenants.filter((t) => !t.isDeleted && t.status === 'ACTIVE' && !t.isExpired).length,
      TRIAL: tenants.filter((t) => !t.isDeleted && !t.isPro).length,
      PAID: tenants.filter((t) => !t.isDeleted && t.isPro).length,
      SUSPENDED: tenants.filter((t) => !t.isDeleted && t.status === 'SUSPENDED').length,
      DELETED: tenants.filter((t) => Boolean(t.isDeleted)).length,
    };
  }, [tenants]);

  const filteredTenants = useMemo(() => {
    const q = search.toLowerCase().trim();
    return tenants.filter((t) => {
      if (statusFilter === 'DELETED' && !t.isDeleted) return false;
      if (statusFilter === 'ACTIVE' && (t.isDeleted || t.status !== 'ACTIVE' || t.isExpired)) return false;
      if (statusFilter === 'TRIAL' && (t.isDeleted || t.isPro)) return false;
      if (statusFilter === 'PAID' && (t.isDeleted || !t.isPro)) return false;
      if (statusFilter === 'SUSPENDED' && (t.isDeleted || t.status !== 'SUSPENDED')) return false;

      if (!q) return true;
      return (
        t.businessName.toLowerCase().includes(q) ||
        (t.phone || '').toLowerCase().includes(q) ||
        (t.owner?.email || '').toLowerCase().includes(q) ||
        (t.owner?.fullName || '').toLowerCase().includes(q) ||
        (t.country || '').toLowerCase().includes(q)
      );
    });
  }, [tenants, search, statusFilter]);

  const renderStatusBadges = (t: TenantItem) => (
    <div className="admin-badge-stack">
      {t.isPro ? (
        <span className="badge badge-pro">{t.plan === 'REGULAR' ? 'Regular' : 'Premium'}</span>
      ) : (
        <span className="badge badge-trial">Trial</span>
      )}
      {t.isDeleted ? (
        <span className="badge badge-expired admin-badge-deleted">Deleted</span>
      ) : t.status === 'SUSPENDED' ? (
        <span className="badge badge-expired">Suspended</span>
      ) : t.isExpired ? (
        <span className="badge badge-expired">Expired</span>
      ) : (
        <span className="badge badge-pro admin-badge-active">Active</span>
      )}
    </div>
  );

  const renderAccessInfo = (t: TenantItem) => {
    if (t.isDeleted) {
      return (
        <div>
          <span style={{ color: 'var(--danger)', fontWeight: 700, fontSize: '0.82rem' }}>Soft-Deleted</span>
          {t.deletedAt && (
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {new Date(t.deletedAt).toLocaleDateString()}
            </div>
          )}
        </div>
      );
    }
    if (t.isPro && !t.isExpired) {
      return (
        <div>
          <span style={{ color: 'var(--primary)', fontWeight: 700, fontSize: '0.84rem' }}>
            {t.daysRemaining} days left
          </span>
          <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
            Ends {new Date(t.accessEndsAt).toLocaleDateString()}
          </div>
        </div>
      );
    }
    if (t.isExpired) {
      return <span style={{ color: 'var(--danger)', fontWeight: 700, fontSize: '0.82rem' }}>0 Days (Locked)</span>;
    }
    return (
      <div>
        <span style={{ color: 'var(--whatsapp)', fontWeight: 700, fontSize: '0.84rem' }}>
          {t.daysRemaining} days left
        </span>
        <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
          Ends {new Date(t.trialEndsAt).toLocaleDateString()}
        </div>
      </div>
    );
  };

  const renderManagementButtons = (t: TenantItem) => (
    <>
      <button
        type="button"
        onClick={() => handleViewVendorProducts(t.id)}
        className="btn btn-secondary btn-sm admin-action-btn"
        title="View vendor categories and products"
      >
        <Package size={12} /> Products
      </button>
      <button
        type="button"
        onClick={() => handleOpenEdit(t)}
        className="btn btn-secondary btn-sm admin-action-btn"
        title="View / Edit complete vendor data"
      >
        <Edit3 size={12} /> Edit
      </button>
      {t.isDeleted ? (
        <button
          type="button"
          onClick={() => handleAction(t.id, 'RESTORE')}
          disabled={actionLoading === `${t.id}-RESTORE`}
          className="btn btn-primary btn-sm admin-action-btn"
          title="Restore soft-deleted vendor"
        >
          <RotateCcw size={12} /> Restore
        </button>
      ) : (
        <>
          {t.status === 'SUSPENDED' ? (
            <button
              type="button"
              onClick={() => handleAction(t.id, 'SET_STATUS', { status: 'ACTIVE' })}
              className="btn btn-secondary btn-sm admin-action-btn admin-action-btn-ok"
            >
              Reactivate
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleAction(t.id, 'SET_STATUS', { status: 'SUSPENDED' })}
              className="btn btn-secondary btn-sm admin-action-btn admin-action-btn-warn"
              title="Suspend this vendor temporarily"
            >
              <Ban size={12} /> Suspend
            </button>
          )}
          <button
            type="button"
            onClick={() => setSoftDeleteTarget(t)}
            className="btn btn-danger btn-sm admin-action-btn"
            title="Soft delete vendor (preserves all data)"
          >
            <Trash2 size={12} /> Delete
          </button>
        </>
      )}
    </>
  );

  const renderBillingButtons = (t: TenantItem) => {
    if (t.isDeleted) return null;
    return (
      <>
        <button
          type="button"
          onClick={() => handleAction(t.id, 'EXTEND_TRIAL', { days: 15 })}
          disabled={actionLoading === `${t.id}-EXTEND_TRIAL`}
          className="btn btn-secondary btn-sm admin-action-btn"
          title="Add +15 days to trial"
        >
          <Plus size={12} /> +15d
        </button>
        <button
          type="button"
          onClick={() => handleAction(t.id, 'ACTIVATE_REGULAR')}
          disabled={actionLoading === `${t.id}-ACTIVATE_REGULAR`}
          className="btn btn-primary btn-sm admin-action-btn"
          title="Activate Regular for 30 days"
        >
          <Sparkles size={12} /> {t.plan === 'REGULAR' ? '+30d Reg' : `Reg · ${DEFAULT_COUNTRY.currency}299`}
        </button>
        <button
          type="button"
          onClick={() => handleAction(t.id, 'ACTIVATE_PREMIUM')}
          disabled={actionLoading === `${t.id}-ACTIVATE_PREMIUM`}
          className="btn btn-primary btn-sm admin-action-btn"
          title="Activate Premium for 90 days"
        >
          <Sparkles size={12} /> {t.plan === 'PREMIUM' || t.plan === 'PRO' ? '+90d Prem' : `Prem · ${DEFAULT_COUNTRY.currency}799`}
        </button>
        {t.isPro && (
          <button
            type="button"
            onClick={() => handleAction(t.id, 'DOWNGRADE_TRIAL')}
            disabled={actionLoading === `${t.id}-DOWNGRADE_TRIAL`}
            className="btn btn-secondary btn-sm admin-action-btn"
            title="Revert back to Free Trial"
          >
            Downgrade
          </button>
        )}
      </>
    );
  };

  const filteredCatalogVendors = useMemo(() => {
    const q = catalogSearch.toLowerCase().trim();
    return catalogVendors
      .filter((v) => catalogVendorFilter === 'ALL' || v.id === catalogVendorFilter)
      .map((v) => {
        const vendorMatches = !q || v.businessName.toLowerCase().includes(q);
        const filteredCategories = v.categories
          .map((cat) => {
            const catMatches = !q || vendorMatches || cat.name.toLowerCase().includes(q);
            const filteredProducts = cat.products.filter((p) => {
              if (catalogStockFilter === 'AVAILABLE' && !p.isAvailable) return false;
              if (catalogStockFilter === 'UNAVAILABLE' && p.isAvailable) return false;
              if (catalogStockFilter === 'OUT_OF_STOCK' && !(p.trackStock && p.stockQuantity <= 0)) {
                return false;
              }
              if (!q) return true;
              return (
                catMatches ||
                p.name.toLowerCase().includes(q) ||
                p.sku.toLowerCase().includes(q) ||
                p.description.toLowerCase().includes(q)
              );
            });
            return { ...cat, products: filteredProducts };
          })
          .filter((cat) => {
            if (catalogStockFilter !== 'ALL') return cat.products.length > 0;
            if (!q) return true;
            return vendorMatches || cat.name.toLowerCase().includes(q) || cat.products.length > 0;
          });

        return {
          ...v,
          categories: filteredCategories,
          matchedProducts: filteredCategories.reduce((sum, c) => sum + c.products.length, 0),
        };
      })
      .filter((v) => {
        if (catalogVendorFilter !== 'ALL') return true;
        if (catalogStockFilter !== 'ALL' || q) return v.categories.length > 0;
        return true;
      });
  }, [catalogVendors, catalogVendorFilter, catalogStockFilter, catalogSearch]);

  const handleRefresh = () => {
    fetchAdminData();
    if (catalogLoaded || adminView === 'CATALOG') {
      fetchCatalogData();
    }
  };

  const renderStockChip = (p: AdminCatalogProduct) => {
    if (!p.trackStock) return <span className="admin-stock-chip is-ok">Unlimited</span>;
    if (p.stockQuantity <= 0) return <span className="admin-stock-chip is-out">Out of Stock</span>;
    if (p.stockQuantity <= 10) {
      return <span className="admin-stock-chip is-low">{p.stockQuantity} left</span>;
    }
    return <span className="admin-stock-chip is-ok">{p.stockQuantity} in stock</span>;
  };

  return (
    <div className="admin-page">
      {/* Top Super Admin Navbar */}
      <header className="admin-header">
        <div className="admin-header-brand">
          <div className="admin-header-icon">
            <Shield size={20} />
          </div>
          <div>
            <div className="admin-header-title">Super Admin Control Plane</div>
            <div className="admin-header-title-sub">
              Vendor CRUD, Subscriptions &amp; Soft-Delete Management
            </div>
          </div>
        </div>

        <div className="admin-header-actions">
          <button type="button" onClick={() => setShowCreateModal(true)} className="btn btn-primary btn-sm">
            <UserPlus size={14} /> Add Vendor
          </button>
          <button type="button" onClick={handleRefresh} className="btn btn-secondary btn-sm">
            <RefreshCw size={14} /> Refresh
          </button>
          <button type="button" onClick={handleLogout} className="btn btn-secondary btn-sm">
            <LogOut size={14} /> Logout
          </button>
        </div>
      </header>

      {/* Main Admin Surface */}
      <main className="admin-main">
        {/* Primary Section Switcher */}
        <div className="admin-view-tabs" role="tablist" aria-label="Admin sections">
          <button
            type="button"
            role="tab"
            aria-selected={adminView === 'VENDORS'}
            onClick={() => setAdminView('VENDORS')}
            className={`admin-view-tab${adminView === 'VENDORS' ? ' active' : ''}`}
          >
            <Store size={15} /> Vendors ({tenants.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={adminView === 'CATALOG'}
            onClick={() => setAdminView('CATALOG')}
            className={`admin-view-tab${adminView === 'CATALOG' ? ' active' : ''}`}
          >
            <Package size={15} /> Products &amp; Categories
            {catalogSummary ? ` (${catalogSummary.totalProducts})` : ''}
          </button>
        </div>

        {adminView === 'VENDORS' ? (
          <>
            {/* KPI Stats Strip */}
        {stats && (
          <div className="admin-kpi-grid">
            <div className="admin-kpi-card">
              <div className="admin-kpi-label"><Store size={14} /> Total Vendors</div>
              <div className="admin-kpi-value">{tenants.length}</div>
            </div>
            <div className="admin-kpi-card">
              <div className="admin-kpi-label is-primary"><Clock size={14} /> Active Trials</div>
              <div className="admin-kpi-value is-primary">{stats.activeTrials}</div>
            </div>
            <div className="admin-kpi-card">
              <div className="admin-kpi-label is-warning"><AlertTriangle size={14} /> Expired Trials</div>
              <div className="admin-kpi-value is-warning">{stats.expiredTrials}</div>
            </div>
            <div className="admin-kpi-card">
              <div className="admin-kpi-label is-primary"><CheckCircle size={14} /> Paid Plans</div>
              <div className="admin-kpi-value is-primary">{stats.regularSubscribers + stats.premiumSubscribers}</div>
              <div className="admin-kpi-sub">{stats.regularSubscribers} Reg · {stats.premiumSubscribers} Prem</div>
            </div>
            <div className="admin-kpi-card">
              <div className="admin-kpi-label is-danger"><Trash2 size={14} /> Soft-Deleted</div>
              <div className="admin-kpi-value is-danger">{filterCounts.DELETED}</div>
            </div>
            <div className="admin-kpi-card">
              <div className="admin-kpi-label"><TrendingUp size={14} /> Orders</div>
              <div className="admin-kpi-value">{stats.totalOrders}</div>
            </div>
            <div className="admin-kpi-card">
              <div className="admin-kpi-label"><DollarSign size={14} /> Platform GMV</div>
              <div className="admin-kpi-value is-primary">{DEFAULT_COUNTRY.currency}{stats.totalGmv.toFixed(0)}</div>
            </div>
          </div>
        )}

        {/* Filter Chips */}
        <div className="admin-toolbar">
          <div className="admin-filter-chips">
            {([
              ['ALL', 'All Vendors'],
              ['ACTIVE', 'Active'],
              ['TRIAL', 'Trial'],
              ['PAID', 'Paid'],
              ['SUSPENDED', 'Suspended'],
              ['DELETED', 'Soft-Deleted'],
            ] as Array<[StatusFilter, string]>).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`btn btn-sm ${statusFilter === key ? 'btn-primary' : 'btn-secondary'}`}
                style={{ fontSize: '0.8rem' }}
              >
                {label} ({filterCounts[key]})
              </button>
            ))}
          </div>
        </div>

        {/* Vendors Table / Mobile Cards */}
        <div className="admin-table-card">
          <div className="admin-table-card-header">
            <h2 className="admin-table-title">Vendor Stores ({filteredTenants.length})</h2>
            <div className="admin-search-wrap">
              <Search size={16} className="admin-search-icon" />
              <input
                type="text"
                className="form-input admin-search-input"
                placeholder="Search name, owner, email, phone, country..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <div className="admin-empty-state">Loading global vendor data...</div>
          ) : filteredTenants.length === 0 ? (
            <div className="admin-empty-state">No vendors matched the current filter or search criteria.</div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="admin-desktop-table">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Business &amp; Owner</th>
                      <th>WhatsApp &amp; Region</th>
                      <th>Plan &amp; Status</th>
                      <th>Access</th>
                      <th className="admin-col-stats">Items / Orders</th>
                      <th style={{ textAlign: 'right' }}>Admin Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTenants.map((t) => {
                      const vendorCountry = resolveCountry(t);
                      return (
                        <tr key={t.id} className={t.isDeleted ? 'is-deleted' : undefined}>
                          <td>
                            <div className="admin-vendor-name">{t.businessName}</div>
                            <div className="admin-vendor-owner">
                              {t.owner?.fullName} • {t.owner?.email || 'No email'}
                            </div>
                            {t.businessType && (
                              <span className="admin-vendor-type-chip">{t.businessType}</span>
                            )}
                          </td>
                          <td>
                            <a
                              href={
                                buildWhatsAppLink(
                                  t.phone,
                                  `Hello ${t.businessName}, this is HYNOX Billing Super Admin regarding your account.`,
                                  vendorCountry
                                ).url
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="admin-wa-link"
                            >
                              <MessageSquare size={13} /> {t.phone || '—'} <ExternalLink size={11} />
                            </a>
                            <div className="admin-region-meta">
                              {vendorCountry.name} ({vendorCountry.code}) · {vendorCountry.currency} {vendorCountry.currencyCode}
                            </div>
                          </td>
                          <td>{renderStatusBadges(t)}</td>
                          <td>{renderAccessInfo(t)}</td>
                          <td className="admin-col-stats" style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ fontWeight: 600 }}>{t.productCount} products</div>
                            <div style={{ fontSize: '0.77rem', color: 'var(--text-muted)' }}>
                              {t.totalOrders} orders ({vendorCountry.currency}{t.totalGmv.toFixed(2)})
                            </div>
                          </td>
                          <td>
                            <div className="admin-actions-cell">
                              <div className="admin-actions-row">{renderManagementButtons(t)}</div>
                              {!t.isDeleted && (
                                <div className="admin-actions-row">{renderBillingButtons(t)}</div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Tablet / Mobile Card Layout */}
              <div className="admin-mobile-list">
                {filteredTenants.map((t) => {
                  const vendorCountry = resolveCountry(t);
                  return (
                    <div key={t.id} className={`admin-mobile-card${t.isDeleted ? ' is-deleted' : ''}`}>
                      <div className="admin-mobile-card-head">
                        <div style={{ minWidth: 0 }}>
                          <div className="admin-vendor-name">{t.businessName}</div>
                          <div className="admin-vendor-owner">
                            {t.owner?.fullName} • {t.owner?.email || 'No email'}
                          </div>
                          {t.businessType && (
                            <span className="admin-vendor-type-chip">{t.businessType}</span>
                          )}
                        </div>
                        {renderStatusBadges(t)}
                      </div>

                      <div className="admin-mobile-card-meta">
                        <div>
                          <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>WhatsApp</div>
                          <a
                            href={
                              buildWhatsAppLink(
                                t.phone,
                                `Hello ${t.businessName}, this is HYNOX Billing Super Admin regarding your account.`,
                                vendorCountry
                              ).url
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="admin-wa-link"
                          >
                            <MessageSquare size={12} /> {t.phone || '—'}
                          </a>
                        </div>
                        <div>
                          <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Region &amp; Currency</div>
                          <div style={{ fontWeight: 600 }}>
                            {vendorCountry.name} ({vendorCountry.currency} {vendorCountry.currencyCode})
                          </div>
                        </div>
                        <div>
                          <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Access</div>
                          {renderAccessInfo(t)}
                        </div>
                        <div>
                          <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>Items / Orders</div>
                          <div style={{ fontWeight: 600 }}>
                            {t.productCount} items · {t.totalOrders} orders ({vendorCountry.currency}{t.totalGmv.toFixed(0)})
                          </div>
                        </div>
                      </div>

                      <div className="admin-mobile-card-actions">
                        {renderManagementButtons(t)}
                        {renderBillingButtons(t)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
          </>
        ) : (
          <>
            {/* Catalog Summary KPIs */}
            {catalogSummary && (
              <div className="admin-catalog-summary">
                <div className="admin-kpi-card">
                  <div className="admin-kpi-label"><Store size={14} /> Vendors</div>
                  <div className="admin-kpi-value">{catalogSummary.totalVendors}</div>
                </div>
                <div className="admin-kpi-card">
                  <div className="admin-kpi-label is-primary"><Layers size={14} /> Categories</div>
                  <div className="admin-kpi-value is-primary">{catalogSummary.totalCategories}</div>
                </div>
                <div className="admin-kpi-card">
                  <div className="admin-kpi-label is-primary"><Package size={14} /> Total Products</div>
                  <div className="admin-kpi-value is-primary">{catalogSummary.totalProducts}</div>
                </div>
                <div className="admin-kpi-card">
                  <div className="admin-kpi-label is-primary"><CheckCircle size={14} /> Available</div>
                  <div className="admin-kpi-value is-primary">{catalogSummary.availableProducts}</div>
                </div>
                <div className="admin-kpi-card">
                  <div className="admin-kpi-label is-danger"><AlertTriangle size={14} /> Out of Stock</div>
                  <div className="admin-kpi-value is-danger">{catalogSummary.outOfStockProducts}</div>
                </div>
              </div>
            )}

            {/* Catalog Filters & Controls */}
            <div className="admin-catalog-controls">
              <div className="admin-catalog-filters">
                <select
                  className="form-select admin-catalog-select"
                  value={catalogVendorFilter}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCatalogVendorFilter(next);
                    if (next !== 'ALL') {
                      setExpandedVendorIds((prev) => ({ ...prev, [next]: true }));
                    }
                  }}
                  aria-label="Filter by vendor"
                >
                  <option value="ALL">All Vendors ({catalogVendors.length})</option>
                  {catalogVendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.businessName} ({v.productCount} products)
                    </option>
                  ))}
                </select>

                <select
                  className="form-select admin-catalog-select"
                  value={catalogStockFilter}
                  onChange={(e) => setCatalogStockFilter(e.target.value as CatalogStockFilter)}
                  aria-label="Filter by availability"
                >
                  <option value="ALL">All Stock &amp; Status</option>
                  <option value="AVAILABLE">Available Only</option>
                  <option value="UNAVAILABLE">Hidden / Unavailable</option>
                  <option value="OUT_OF_STOCK">Out of Stock</option>
                </select>

                <div className="admin-search-wrap">
                  <Search size={16} className="admin-search-icon" />
                  <input
                    type="text"
                    className="form-input admin-search-input"
                    placeholder="Search vendor, category, product, SKU..."
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    const all: Record<string, boolean> = {};
                    filteredCatalogVendors.forEach((v) => {
                      all[v.id] = true;
                    });
                    setExpandedVendorIds(all);
                  }}
                >
                  Expand All
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setExpandedVendorIds({})}
                >
                  Collapse All
                </button>
              </div>
            </div>

            {/* Vendors -> Categories -> Products List */}
            {catalogLoading ? (
              <div className="admin-table-card">
                <div className="admin-empty-state">Loading products and categories across all vendors...</div>
              </div>
            ) : filteredCatalogVendors.length === 0 ? (
              <div className="admin-table-card">
                <div className="admin-empty-state">No vendors, categories, or products matched your filters.</div>
              </div>
            ) : (
              <div className="admin-vendor-catalog-list">
                {filteredCatalogVendors.map((v) => {
                  const forceExpand =
                    catalogVendorFilter !== 'ALL' ||
                    catalogStockFilter !== 'ALL' ||
                    catalogSearch.trim().length > 0;
                  const isExpanded = forceExpand || Boolean(expandedVendorIds[v.id]);

                  return (
                    <div
                      key={v.id}
                      className={`admin-vendor-catalog-card${v.isDeleted ? ' is-deleted' : ''}`}
                    >
                      <button
                        type="button"
                        className="admin-vendor-catalog-head"
                        onClick={() => toggleVendorExpanded(v.id)}
                        aria-expanded={isExpanded}
                      >
                        <div className="admin-vendor-catalog-head-left">
                          <span className="admin-vendor-catalog-chevron">
                            {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <div className="admin-vendor-name">{v.businessName}</div>
                            <div className="admin-vendor-owner">
                              {v.businessType || 'Store'} · {v.countryName} ({v.currency} {v.currencyCode})
                            </div>
                          </div>
                        </div>

                        <div className="admin-vendor-catalog-counts">
                          <span className="badge badge-trial">
                            <Layers size={11} /> {v.categoryCount} categor{v.categoryCount === 1 ? 'y' : 'ies'}
                          </span>
                          <span className="badge badge-pro admin-badge-active">
                            <Package size={11} /> {v.matchedProducts} product{v.matchedProducts === 1 ? '' : 's'}
                          </span>
                          {v.isDeleted && (
                            <span className="badge badge-expired admin-badge-deleted">Deleted</span>
                          )}
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="admin-vendor-catalog-body">
                          {v.categories.length === 0 ? (
                            <div className="admin-empty-state" style={{ padding: '20px' }}>
                              No categories or products found for this vendor.
                            </div>
                          ) : (
                            v.categories.map((cat) => (
                              <div key={cat.id} className="admin-category-section">
                                <div className="admin-category-head">
                                  <div className="admin-category-title">
                                    <Layers size={15} style={{ color: 'var(--primary)' }} />
                                    <span>{cat.name}</span>
                                    <span
                                      className={`badge ${cat.isActive ? 'admin-badge-active' : 'badge-expired'}`}
                                      style={{ fontSize: '0.68rem', padding: '2px 7px' }}
                                    >
                                      {cat.isActive ? 'Active' : 'Inactive'}
                                    </span>
                                  </div>
                                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                                    {cat.products.length} product{cat.products.length === 1 ? '' : 's'}
                                  </span>
                                </div>

                                {cat.products.length === 0 ? (
                                  <div style={{ padding: '14px 16px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                    No products in this category.
                                  </div>
                                ) : (
                                  <>
                                    {/* Desktop Product Table */}
                                    <div className="admin-product-table-wrap">
                                      <table className="admin-product-table">
                                        <thead>
                                          <tr>
                                            <th>Product</th>
                                            <th>SKU</th>
                                            <th>Price</th>
                                            <th>Stock</th>
                                            <th>Status</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {cat.products.map((p) => (
                                            <tr key={p.id}>
                                              <td>
                                                <div className="admin-product-name">{p.name}</div>
                                                {p.description && (
                                                  <div className="admin-product-desc">{p.description}</div>
                                                )}
                                              </td>
                                              <td>
                                                <span className="admin-product-sku">{p.sku || '—'}</span>
                                              </td>
                                              <td>
                                                <span className="admin-product-price">
                                                  {v.currency}{p.price.toFixed(2)}
                                                </span>
                                              </td>
                                              <td>{renderStockChip(p)}</td>
                                              <td>
                                                <span
                                                  className={`badge ${p.isAvailable ? 'admin-badge-active' : 'badge-expired'}`}
                                                >
                                                  {p.isAvailable ? 'Available' : 'Hidden'}
                                                </span>
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>

                                    {/* Mobile Product Cards */}
                                    <div className="admin-product-mobile-list">
                                      {cat.products.map((p) => (
                                        <div key={p.id} className="admin-product-mobile-item">
                                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'flex-start' }}>
                                            <div style={{ minWidth: 0 }}>
                                              <div className="admin-product-name">{p.name}</div>
                                              {p.description && (
                                                <div className="admin-product-desc">{p.description}</div>
                                              )}
                                            </div>
                                            <span className="admin-product-price">
                                              {v.currency}{p.price.toFixed(2)}
                                            </span>
                                          </div>
                                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                                            {p.sku && <span className="admin-product-sku">SKU: {p.sku}</span>}
                                            {renderStockChip(p)}
                                            <span
                                              className={`badge ${p.isAvailable ? 'admin-badge-active' : 'badge-expired'}`}
                                            >
                                              {p.isAvailable ? 'Available' : 'Hidden'}
                                            </span>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      {/* CREATE VENDOR MODAL */}
      {showCreateModal && (
        <div className="admin-modal-backdrop" onClick={() => !creatingVendor && setShowCreateModal(false)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div>
                <h3 className="admin-modal-title">Create New Vendor</h3>
                <p className="admin-modal-subtitle">
                  Creates a Vendor account with a 15-day free trial. Currency derives automatically from country.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowCreateModal(false)}
                disabled={creatingVendor}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateVendor} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
              <div className="admin-modal-body">
                <div className="admin-form-grid-2">
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Owner Full Name *</label>
                    <input
                      type="text"
                      className="form-input"
                      value={createForm.fullName}
                      onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Owner Email *</label>
                    <input
                      type="email"
                      className="form-input"
                      value={createForm.email}
                      onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Temporary Password *</label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="Minimum 6 characters"
                    value={createForm.password}
                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                    required
                  />
                </div>

                <div className="admin-form-grid-2">
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Business / Store Name *</label>
                    <input
                      type="text"
                      className="form-input"
                      value={createForm.businessName}
                      onChange={(e) => setCreateForm({ ...createForm, businessName: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Business Type *</label>
                    <select
                      className="form-select"
                      value={createForm.businessType}
                      onChange={(e) => setCreateForm({ ...createForm, businessType: e.target.value })}
                      required
                    >
                      {BUSINESS_TYPES.map((bt) => (
                        <option key={bt.id} value={bt.name}>
                          {bt.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Store Country &amp; Currency *</label>
                  <CountryDropdown
                    value={createCountry}
                    onChange={setCreateCountry}
                    fullWidth
                    headerBadge="Store Region"
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Business WhatsApp Phone *</label>
                  <div className="phone-fixed-input-group">
                    <div className="phone-fixed-prefix">
                      <span className="phone-fixed-prefix-code">{createCountry.code}</span>
                      <span>{createCountry.dialCode}</span>
                    </div>
                    <input
                      type="tel"
                      className="form-input phone-fixed-input"
                      placeholder="Phone number"
                      value={createForm.phone}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          phone: stripDialCode(e.target.value, createCountry),
                        })
                      }
                      required
                    />
                  </div>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Store Address</label>
                  <input
                    type="text"
                    className="form-input"
                    value={createForm.address}
                    onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
                  />
                </div>
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                  disabled={creatingVendor}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={creatingVendor}>
                  <UserPlus size={15} /> {creatingVendor ? 'Creating...' : 'Create Vendor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT VENDOR MODAL */}
      {editingVendor && (
        <div className="admin-modal-backdrop" onClick={() => !savingEdit && setEditingVendor(null)}>
          <div className="admin-modal admin-modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div>
                <h3 className="admin-modal-title">Edit Vendor — {editingVendor.businessName}</h3>
                <p className="admin-modal-subtitle">
                  {loadingEditDetails ? 'Loading latest database fields...' : `Role: VENDOR · ID: ${editingVendor.id}`}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setEditingVendor(null)}
                disabled={savingEdit}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
              <div className="admin-modal-body">
                <div className="admin-form-grid-2">
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Owner Full Name</label>
                    <input
                      type="text"
                      className="form-input"
                      value={editForm.ownerFullName || ''}
                      onChange={(e) => setEditForm({ ...editForm, ownerFullName: e.target.value })}
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Owner Email (Read-only)</label>
                    <input
                      type="email"
                      className="form-input"
                      value={editForm.ownerEmail || ''}
                      disabled
                      style={{ background: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
                    />
                  </div>
                </div>

                <div className="admin-form-grid-2">
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Business Name *</label>
                    <input
                      type="text"
                      className="form-input"
                      value={editForm.businessName || ''}
                      onChange={(e) => setEditForm({ ...editForm, businessName: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Business Type</label>
                    <select
                      className="form-select"
                      value={editForm.businessType || 'Retail shops'}
                      onChange={(e) => setEditForm({ ...editForm, businessType: e.target.value })}
                    >
                      {BUSINESS_TYPES.map((bt) => (
                        <option key={bt.id} value={bt.name}>
                          {bt.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="admin-form-grid-2">
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Country &amp; Currency *</label>
                    <CountryDropdown
                      value={editCountry}
                      onChange={setEditCountry}
                      fullWidth
                      headerBadge="Store Region"
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Business WhatsApp Phone</label>
                    <div className="phone-fixed-input-group">
                      <div className="phone-fixed-prefix">
                        <span className="phone-fixed-prefix-code">{editCountry.code}</span>
                        <span>{editCountry.dialCode}</span>
                      </div>
                      <input
                        type="tel"
                        className="form-input phone-fixed-input"
                        value={editForm.phone || ''}
                        onChange={(e) =>
                          setEditForm({ ...editForm, phone: stripDialCode(e.target.value, editCountry) })
                        }
                      />
                    </div>
                  </div>
                </div>

                <div className="admin-form-grid-3">
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Location / Branch</label>
                    <input
                      type="text"
                      className="form-input"
                      value={editForm.location || ''}
                      onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Default Staff</label>
                    <input
                      type="text"
                      className="form-input"
                      value={editForm.defaultEmployee || ''}
                      onChange={(e) => setEditForm({ ...editForm, defaultEmployee: e.target.value })}
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Device ID</label>
                    <input
                      type="text"
                      className="form-input"
                      value={editForm.deviceId || ''}
                      onChange={(e) => setEditForm({ ...editForm, deviceId: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Street Address</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editForm.address || ''}
                    onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  />
                </div>

                <div className="admin-form-grid-4">
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">City</label>
                    <input
                      type="text"
                      className="form-input"
                      value={editForm.city || ''}
                      onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">State / Province</label>
                    <input
                      type="text"
                      className="form-input"
                      value={editForm.province || ''}
                      onChange={(e) => setEditForm({ ...editForm, province: e.target.value })}
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Province Code</label>
                    <input
                      type="text"
                      className="form-input"
                      value={editForm.provinceCode || ''}
                      onChange={(e) => setEditForm({ ...editForm, provinceCode: e.target.value })}
                    />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">ZIP / Postal</label>
                    <input
                      type="text"
                      className="form-input"
                      value={editForm.zip || ''}
                      onChange={(e) => setEditForm({ ...editForm, zip: e.target.value })}
                    />
                  </div>
                </div>

                <div className="admin-form-section">
                  <div className="admin-form-section-title">Tax, GST &amp; Receipt Settings</div>
                  <div className="admin-form-grid-4">
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Default Tax Name</label>
                      <input
                        type="text"
                        className="form-input"
                        value={editForm.defaultTaxName || ''}
                        onChange={(e) => setEditForm({ ...editForm, defaultTaxName: e.target.value })}
                      />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Tax Rate (%)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="form-input"
                        value={editForm.defaultTaxRate ?? 0}
                        onChange={(e) => setEditForm({ ...editForm, defaultTaxRate: e.target.value })}
                      />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">Tax Type</label>
                      <select
                        className="form-select"
                        value={editForm.defaultTaxType || 'EXCLUDED'}
                        onChange={(e) => setEditForm({ ...editForm, defaultTaxType: e.target.value })}
                      >
                        <option value="EXCLUDED">Excluded</option>
                        <option value="INCLUDED">Included</option>
                      </select>
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label">GST / Tax ID</label>
                      <input
                        type="text"
                        className="form-input"
                        value={editForm.gstNumber || ''}
                        onChange={(e) => setEditForm({ ...editForm, gstNumber: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Google Review Profile URL</label>
                    <input
                      type="url"
                      className="form-input"
                      value={editForm.googleProfileUrl || ''}
                      onChange={(e) => setEditForm({ ...editForm, googleProfileUrl: e.target.value })}
                    />
                  </div>

                  <div className="admin-checkbox-row">
                    <label className="admin-checkbox-label">
                      <input
                        type="checkbox"
                        checked={Boolean(editForm.enableTaxOnCheckout)}
                        onChange={(e) => setEditForm({ ...editForm, enableTaxOnCheckout: e.target.checked })}
                      />
                      Enable tax on checkout
                    </label>
                    <label className="admin-checkbox-label">
                      <input
                        type="checkbox"
                        checked={Boolean(editForm.showGstOnReceipt)}
                        onChange={(e) => setEditForm({ ...editForm, showGstOnReceipt: e.target.checked })}
                      />
                      Show GST on receipt
                    </label>
                    <label className="admin-checkbox-label">
                      <input
                        type="checkbox"
                        checked={Boolean(editForm.showGoogleReviewOnReceipt)}
                        onChange={(e) => setEditForm({ ...editForm, showGoogleReviewOnReceipt: e.target.checked })}
                      />
                      Show Google review on receipt
                    </label>
                  </div>
                </div>
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditingVendor(null)}
                  disabled={savingEdit}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                  <Save size={15} /> {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SOFT DELETE CONFIRMATION MODAL */}
      {softDeleteTarget && (
        <div className="admin-modal-backdrop" onClick={() => !deletingVendor && setSoftDeleteTarget(null)}>
          <div className="admin-modal admin-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div className="admin-delete-icon">
                  <Trash2 size={18} />
                </div>
                <div>
                  <h3 className="admin-modal-title">Soft-Delete Vendor?</h3>
                  <p className="admin-modal-subtitle">{softDeleteTarget.businessName}</p>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSoftDeleteTarget(null)}
                disabled={deletingVendor}
              >
                <X size={16} />
              </button>
            </div>

            <div className="admin-modal-body">
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.55, margin: 0 }}>
                You are about to soft-delete <strong>{softDeleteTarget.businessName}</strong> ({softDeleteTarget.owner?.email}).
                <br />
                <br />
                • <strong>No data will be permanently deleted.</strong> All orders, products, and receipts stay preserved.
                <br />
                • Vendor login will be disabled immediately and re-registration with this email will be blocked until restored.
                <br />
                • Restore anytime from the <strong>Soft-Deleted</strong> tab.
              </p>
            </div>

            <div className="admin-modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSoftDeleteTarget(null)}
                disabled={deletingVendor}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmSoftDelete}
                disabled={deletingVendor}
              >
                <Trash2 size={14} /> {deletingVendor ? 'Deleting...' : 'Soft Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
