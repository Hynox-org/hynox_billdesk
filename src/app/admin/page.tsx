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
          <button type="button" onClick={fetchAdminData} className="btn btn-secondary btn-sm">
            <RefreshCw size={14} /> Refresh
          </button>
          <button type="button" onClick={handleLogout} className="btn btn-secondary btn-sm">
            <LogOut size={14} /> Logout
          </button>
        </div>
      </header>

      {/* Main Admin Surface */}
      <main className="admin-main">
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
