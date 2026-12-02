import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Ban,
  Building2,
  Check,
  Edit3,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  AppSectionKey,
  AppUser,
  AuthSessionInfo,
  Branch,
  Language,
  SecurityOverview,
  SecurityPolicy,
  SecuritySeverity,
  UserGender,
  UserPermissions,
  Warehouse,
} from '../types';
import { formatNumber, translations } from '../i18n';
import {
  ALL_APP_SECTIONS,
  createFullPermissions,
  createPresetPermissions,
  normalizeUserPermissions,
} from '../utils/permissions';
import {
  ApiError,
  clearSecurityEventsApi,
  clearSecurityLockoutsApi,
  deleteBranchApi,
  deleteUserApi,
  fetchSecurityOverviewApi,
  fetchUsersApi,
  revokeSecuritySessionsApi,
  saveBranchApi,
  saveUserApi,
  updateAdminSecurityApi,
  updateSecurityPolicyApi,
} from '../utils/api';

interface AdminManagementPanelProps {
  lang: Language;
  activeTab: 'branches' | 'users' | 'security';
  authInfo: AuthSessionInfo;
  warehouses: Warehouse[];
  onRefreshAuth: () => Promise<void>;
  onNotify?: (message: string) => void;
  onShowRecoveryKey?: (key: string) => void;
}

const SECTION_LABEL_KEYS: Record<AppSectionKey, keyof (typeof translations)['fr']> = {
  inventory: 'permSecInventory',
  addProduct: 'permSecAddProduct',
  caisse: 'permSecCaisse',
  invoices: 'permSecInvoices',
  portfolio: 'permSecPortfolio',
  qrScanner: 'permSecQrScanner',
  customers: 'permSecCustomers',
  suppliers: 'permSecSuppliers',
  purchases: 'permSecPurchases',
  adjustments: 'permSecAdjustments',
  warehouses: 'permSecWarehouses',
  reports: 'permSecReports',
  calculator: 'permSecCalculator',
  settings: 'permSecSettings',
  accounting: 'permSecAccounting',
};

type ActionRightKey = Exclude<keyof UserPermissions, 'visibleSections'>;

const ACTION_RIGHT_ITEMS: Array<{ key: ActionRightKey; labelKey: keyof (typeof translations)['fr'] }> = [
  { key: 'canCreateSales', labelKey: 'permActSales' },
  { key: 'canConvertBl', labelKey: 'permActConvertBl' },
  { key: 'canManageReturns', labelKey: 'permActReturns' },
  { key: 'canManageCreditSlips', labelKey: 'permActCreditSlips' },
  { key: 'canManageQuotes', labelKey: 'permActQuotes' },
  { key: 'canManageCashVouchers', labelKey: 'permActCashVouchers' },
  { key: 'canManagePurchases', labelKey: 'permActPurchases' },
  { key: 'canManageExitSlips', labelKey: 'permActExitSlips' },
  { key: 'canManageProducts', labelKey: 'permActProducts' },
  { key: 'canDeleteRecords', labelKey: 'permActDelete' },
  { key: 'canViewPurchasePrices', labelKey: 'permActViewCosts' },
  { key: 'canSwitchBranch', labelKey: 'permActSwitchBranch' },
];

export function AdminManagementPanel({
  lang,
  activeTab,
  authInfo,
  warehouses,
  onRefreshAuth,
  onNotify,
  onShowRecoveryKey,
}: AdminManagementPanelProps) {
  const t = translations[lang];

  // --- Branches state ---
  const [branchEditingId, setBranchEditingId] = useState<string | null>(null);
  const [branchFormOpen, setBranchFormOpen] = useState(false);
  const [branchCode, setBranchCode] = useState('');
  const [branchName, setBranchName] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchPhone, setBranchPhone] = useState('');
  const [branchManager, setBranchManager] = useState('');
  const [branchWarehouseId, setBranchWarehouseId] = useState('');
  const [branchNotes, setBranchNotes] = useState('');
  const [branchIsDefault, setBranchIsDefault] = useState(false);
  const [branchIsActive, setBranchIsActive] = useState(true);
  const [branchSaving, setBranchSaving] = useState(false);
  const [branchConfirmDeleteId, setBranchConfirmDeleteId] = useState<string | null>(null);
  const [branchError, setBranchError] = useState('');

  // --- Users state ---
  const [usersList, setUsersList] = useState<AppUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState('');
  const [userFormOpen, setUserFormOpen] = useState(false);
  const [userEditingId, setUserEditingId] = useState<string | null>(null);
  const [userFullName, setUserFullName] = useState('');
  const [userUsername, setUserUsername] = useState('');
  const [userGender, setUserGender] = useState<UserGender>('male');
  const [userPassword, setUserPassword] = useState('');
  const [userBranchId, setUserBranchId] = useState('');
  const [userIsAdmin, setUserIsAdmin] = useState(false);
  const [userIsActive, setUserIsActive] = useState(true);
  const [userPermissions, setUserPermissions] = useState<UserPermissions>(() =>
    createPresetPermissions('seller')
  );
  const [userSaving, setUserSaving] = useState(false);
  const [userFormError, setUserFormError] = useState('');
  const [userConfirmDeleteId, setUserConfirmDeleteId] = useState<string | null>(null);

  // --- Security state ---
  const [secCurrentPassword, setSecCurrentPassword] = useState('');
  const [secNewPassword, setSecNewPassword] = useState('');
  const [secConfirmPassword, setSecConfirmPassword] = useState('');
  const [secQuestion, setSecQuestion] = useState(authInfo.adminRecoveryQuestion || '');
  const [secAnswer, setSecAnswer] = useState('');
  const [secSaving, setSecSaving] = useState(false);
  const [secError, setSecError] = useState('');
  const [secIssuedKey, setSecIssuedKey] = useState('');

  // --- Anti-Intrusion Shield state ---
  const [secOverview, setSecOverview] = useState<SecurityOverview | null>(null);
  const [secOverviewLoading, setSecOverviewLoading] = useState(false);
  const [secShieldBusy, setSecShieldBusy] = useState(false);
  const [secShieldError, setSecShieldError] = useState('');
  const [secPolicyDraft, setSecPolicyDraft] = useState<SecurityPolicy>({
    maxFailedAttempts: 5,
    lockoutMinutes: 15,
    sessionIdleMinutes: 120,
    blockSuspiciousProbes: true,
    requireStrongPasswords: false,
  });

  useEffect(() => {
    setSecQuestion(authInfo.adminRecoveryQuestion || '');
  }, [authInfo.adminRecoveryQuestion]);

  const loadUsers = useCallback(async () => {
    if (!authInfo.adminUnlocked) return;
    setUsersLoading(true);
    setUsersError('');
    try {
      const res = await fetchUsersApi();
      setUsersList(res.users || []);
    } catch (err) {
      setUsersError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setUsersLoading(false);
    }
  }, [authInfo.adminUnlocked]);

  const loadSecurityOverview = useCallback(async () => {
    if (!authInfo.adminUnlocked) return;
    setSecOverviewLoading(true);
    setSecShieldError('');
    try {
      const data = await fetchSecurityOverviewApi();
      setSecOverview(data);
      if (data.policy) {
        setSecPolicyDraft(data.policy);
      }
    } catch (err) {
      setSecShieldError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setSecOverviewLoading(false);
    }
  }, [authInfo.adminUnlocked]);

  useEffect(() => {
    if (activeTab === 'users' && authInfo.adminUnlocked) {
      void loadUsers();
    } else if (activeTab === 'security' && authInfo.adminUnlocked) {
      void loadSecurityOverview();
    }
  }, [activeTab, authInfo.adminUnlocked, loadUsers, loadSecurityOverview]);

  // --- Branch handlers ---
  const resetBranchForm = () => {
    setBranchEditingId(null);
    setBranchCode('');
    setBranchName('');
    setBranchAddress('');
    setBranchPhone('');
    setBranchManager('');
    setBranchWarehouseId(warehouses.find((w) => w.isDefault)?.id || warehouses[0]?.id || '');
    setBranchNotes('');
    setBranchIsDefault(authInfo.branches.length === 0);
    setBranchIsActive(true);
    setBranchError('');
  };

  const openNewBranch = () => {
    resetBranchForm();
    setBranchFormOpen(true);
  };

  const openEditBranch = (branch: Branch) => {
    setBranchEditingId(branch.id);
    setBranchCode(branch.code || '');
    setBranchName(branch.name || '');
    setBranchAddress(branch.address || '');
    setBranchPhone(branch.phone || '');
    setBranchManager(branch.managerName || '');
    setBranchWarehouseId(branch.warehouseId || '');
    setBranchNotes(branch.notes || '');
    setBranchIsDefault(Boolean(branch.isDefault));
    setBranchIsActive(branch.isActive !== false);
    setBranchError('');
    setBranchFormOpen(true);
  };

  const handleSaveBranch = async () => {
    if (!branchName.trim()) {
      setBranchError(t.branchNameLabel);
      return;
    }
    setBranchSaving(true);
    setBranchError('');
    try {
      await saveBranchApi(
        {
          code: branchCode.trim() || undefined,
          name: branchName.trim(),
          address: branchAddress.trim(),
          phone: branchPhone.trim(),
          managerName: branchManager.trim(),
          warehouseId: branchWarehouseId || '',
          notes: branchNotes.trim(),
          isDefault: branchIsDefault,
          isActive: branchIsActive,
        },
        branchEditingId || undefined
      );
      await onRefreshAuth();
      setBranchFormOpen(false);
      resetBranchForm();
      onNotify?.(t.branchSavedToast);
    } catch (err) {
      setBranchError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBranchSaving(false);
    }
  };

  const handleDeleteBranch = async (id: string) => {
    setBranchSaving(true);
    setBranchError('');
    try {
      await deleteBranchApi(id);
      setBranchConfirmDeleteId(null);
      await onRefreshAuth();
      onNotify?.(t.branchDeletedToast);
    } catch (err) {
      setBranchError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBranchSaving(false);
    }
  };

  // --- User handlers ---
  const resetUserForm = () => {
    setUserEditingId(null);
    setUserFullName('');
    setUserUsername('');
    setUserGender('male');
    setUserPassword('');
    setUserBranchId(
      authInfo.branches.find((b) => b.isDefault)?.id || authInfo.branches[0]?.id || ''
    );
    setUserIsAdmin(false);
    setUserIsActive(true);
    setUserPermissions(createPresetPermissions('seller'));
    setUserFormError('');
  };

  const openNewUser = () => {
    resetUserForm();
    setUserFormOpen(true);
  };

  const openEditUser = (u: AppUser) => {
    setUserEditingId(u.id);
    setUserFullName(u.fullName);
    setUserUsername(u.username);
    setUserGender(u.gender === 'female' ? 'female' : 'male');
    setUserPassword('');
    setUserBranchId(u.defaultBranchId || '');
    setUserIsAdmin(Boolean(u.isAdmin));
    setUserIsActive(u.isActive !== false);
    setUserPermissions(normalizeUserPermissions(u.permissions, u.isAdmin));
    setUserFormError('');
    setUserFormOpen(true);
  };

  const handleSaveUser = async () => {
    if (!userFullName.trim()) {
      setUserFormError(t.userNameLabel);
      return;
    }
    if (!userEditingId && userPassword.trim().length < 4) {
      setUserFormError(t.adminPasswordMinError);
      return;
    }
    if (userEditingId && userPassword.trim() && userPassword.trim().length < 4) {
      setUserFormError(t.adminPasswordMinError);
      return;
    }

    setUserSaving(true);
    setUserFormError('');
    try {
      await saveUserApi(
        {
          fullName: userFullName.trim(),
          username: userUsername.trim() || undefined,
          gender: userGender,
          password: userPassword.trim() || undefined,
          defaultBranchId: userBranchId || '',
          isAdmin: userIsAdmin,
          isActive: userIsActive,
          permissions: userIsAdmin ? createFullPermissions() : userPermissions,
        },
        userEditingId || undefined
      );
      await loadUsers();
      await onRefreshAuth();
      setUserFormOpen(false);
      resetUserForm();
      onNotify?.(t.userSavedToast);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'Erreur';
      setUserFormError(
        code === 'USERNAME_EXISTS'
          ? 'Identifiant déjà utilisé.'
          : code === 'WEAK_PASSWORD'
            ? t.securityWeakPasswordError
            : code === 'PASSWORD_TOO_SHORT'
              ? t.adminPasswordMinError
              : code === 'RATE_LIMITED'
                ? t.securityRateLimitError
                : code
      );
    } finally {
      setUserSaving(false);
    }
  };

  const handleDeleteUser = async (id: string) => {
    setUserSaving(true);
    setUserFormError('');
    try {
      await deleteUserApi(id);
      setUserConfirmDeleteId(null);
      await loadUsers();
      await onRefreshAuth();
      onNotify?.(t.userDeletedToast);
    } catch (err) {
      setUsersError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setUserSaving(false);
    }
  };

  const toggleSectionPerm = (key: AppSectionKey) => {
    setUserPermissions((prev) => ({
      ...prev,
      visibleSections: {
        ...prev.visibleSections,
        [key]: !prev.visibleSections[key],
      },
    }));
  };

  const toggleActionPerm = (key: ActionRightKey) => {
    setUserPermissions((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // --- Security handlers ---
  const formatSecError = (err: unknown): string => {
    const code = err instanceof Error ? err.message : '';
    if (code === 'RATE_LIMITED_LOCKOUT') {
      const secs = err instanceof ApiError && err.retryAfterSeconds ? err.retryAfterSeconds : 60;
      return `${t.securityLockoutError} ${Math.max(1, Math.ceil(secs / 60))} min`;
    }
    if (code === 'RATE_LIMITED') return t.securityRateLimitError;
    if (code === 'WEAK_PASSWORD') return t.securityWeakPasswordError;
    if (code === 'PASSWORD_TOO_SHORT') return t.adminPasswordMinError;
    if (code === 'INVALID_ADMIN_PASSWORD') return t.adminWrongPasswordError;
    return code || 'Erreur';
  };

  const handleUpdateSecurity = async (regenerateKey = false) => {
    setSecError('');
    setSecIssuedKey('');
    if (!regenerateKey && secNewPassword) {
      if (secNewPassword.length < 4) {
        setSecError(t.adminPasswordMinError);
        return;
      }
      if (secNewPassword !== secConfirmPassword) {
        setSecError(t.adminPasswordMismatchError);
        return;
      }
    }
    if (authInfo.adminConfigured && !secCurrentPassword.trim()) {
      setSecError(t.adminWrongPasswordError);
      return;
    }
    setSecSaving(true);
    try {
      const res = await updateAdminSecurityApi({
        currentPassword: secCurrentPassword || undefined,
        newPassword: secNewPassword || undefined,
        recoveryQuestion: secQuestion.trim() || undefined,
        recoveryAnswer: secAnswer.trim() || undefined,
        regenerateRecoveryKey: regenerateKey,
      });
      if (res.recoveryKey) {
        setSecIssuedKey(res.recoveryKey);
        onShowRecoveryKey?.(res.recoveryKey);
      }
      setSecCurrentPassword('');
      setSecNewPassword('');
      setSecConfirmPassword('');
      setSecAnswer('');
      await onRefreshAuth();
      onNotify?.(t.adminSecurityUpdatedToast);
    } catch (err) {
      setSecError(formatSecError(err));
    } finally {
      setSecSaving(false);
    }
  };

  const handleSaveSecurityPolicy = async () => {
    setSecShieldBusy(true);
    setSecShieldError('');
    try {
      const res = await updateSecurityPolicyApi(secPolicyDraft);
      setSecPolicyDraft(res.policy);
      await loadSecurityOverview();
      onNotify?.(t.secPolicySavedToast);
    } catch (err) {
      setSecShieldError(formatSecError(err));
    } finally {
      setSecShieldBusy(false);
    }
  };

  const handleClearLockout = async (key?: string) => {
    setSecShieldBusy(true);
    setSecShieldError('');
    try {
      await clearSecurityLockoutsApi(key);
      await loadSecurityOverview();
      onNotify?.(t.secLockoutClearedToast);
    } catch (err) {
      setSecShieldError(formatSecError(err));
    } finally {
      setSecShieldBusy(false);
    }
  };

  const handleRevokeSession = async (sessionPrefix: string) => {
    setSecShieldBusy(true);
    setSecShieldError('');
    try {
      await revokeSecuritySessionsApi({ sessionPrefix });
      await loadSecurityOverview();
      onNotify?.(t.secSessionsRevokedToast);
    } catch (err) {
      setSecShieldError(formatSecError(err));
    } finally {
      setSecShieldBusy(false);
    }
  };

  const handlePanicRevokeAll = async () => {
    setSecShieldBusy(true);
    setSecShieldError('');
    try {
      await revokeSecuritySessionsApi({ all: true, keepCurrent: true });
      await loadSecurityOverview();
      onNotify?.(t.secSessionsRevokedToast);
    } catch (err) {
      setSecShieldError(formatSecError(err));
    } finally {
      setSecShieldBusy(false);
    }
  };

  const handleClearSecurityEvents = async () => {
    setSecShieldBusy(true);
    setSecShieldError('');
    try {
      await clearSecurityEventsApi();
      await loadSecurityOverview();
      onNotify?.(t.secEventsClearedToast);
    } catch (err) {
      setSecShieldError(formatSecError(err));
    } finally {
      setSecShieldBusy(false);
    }
  };

  const severityBadgeClass = (sev: SecuritySeverity): string => {
    if (sev === 'critical') {
      return 'border-red-300 bg-red-100 text-red-800 dark:border-red-800/70 dark:bg-red-950/60 dark:text-red-300';
    }
    if (sev === 'high') {
      return 'border-orange-300 bg-orange-100 text-orange-800 dark:border-orange-800/70 dark:bg-orange-950/50 dark:text-orange-300';
    }
    if (sev === 'medium') {
      return 'border-amber-300 bg-amber-100 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300';
    }
    return 'border-[#DCE7E0] bg-[#ECF7F1] text-[#115E3B] dark:border-[#1E3A2D] dark:bg-[#132B20] dark:text-[#34D399]';
  };

  const severityLabel = (sev: SecuritySeverity): string => {
    if (sev === 'critical') return t.secSeverityCritical;
    if (sev === 'high') return t.secSeverityHigh;
    if (sev === 'medium') return t.secSeverityMedium;
    return t.secSeverityLow;
  };

  const formatSecTime = (iso?: string): string => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(lang === 'ar' ? 'ar-MA' : 'fr-FR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  };

  const branchNameById = (branchId?: string) => {
    if (!branchId) return t.branchAllOption;
    return authInfo.branches.find((b) => b.id === branchId)?.name || t.branchAllOption;
  };

  if (activeTab === 'branches') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
              <Building2 className="h-4 w-4 text-[#115E3B] dark:text-[#34D399]" />
              <span>{t.branchesTitle}</span>
            </h3>
            <p className="mt-0.5 text-xs text-[#335947] dark:text-[#9EC0AE]">{t.branchesSubtitle}</p>
          </div>
          {!branchFormOpen && (
            <button
              type="button"
              onClick={openNewBranch}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#115E3B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
            >
              <Plus className="h-4 w-4" />
              <span>{t.branchAddButton}</span>
            </button>
          )}
        </div>

        {branchError && (
          <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{branchError}</span>
          </div>
        )}

        {branchFormOpen && (
          <div className="space-y-3 rounded-2xl border border-[#115E3B]/35 bg-[#ECF7F1]/55 p-4 dark:border-[#10B981]/35 dark:bg-[#0C2118]">
            <h4 className="text-xs font-bold text-[#115E3B] dark:text-[#34D399]">
              {branchEditingId ? t.branchEditTitle : t.branchAddButton}
            </h4>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {t.branchNameLabel} *
                </label>
                <input
                  type="text"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  placeholder={t.branchNamePlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  Code
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={branchCode}
                  onChange={(e) => setBranchCode(e.target.value)}
                  placeholder="SUC01"
                  className="font-mono-code min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {t.branchCityLabel}
                </label>
                <input
                  type="text"
                  value={branchAddress}
                  onChange={(e) => setBranchAddress(e.target.value)}
                  placeholder={t.companyAddressPlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {t.companyPhoneLabel}
                </label>
                <input
                  type="tel"
                  value={branchPhone}
                  onChange={(e) => setBranchPhone(e.target.value)}
                  placeholder={t.companyPhonePlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {t.branchManagerLabel}
                </label>
                <input
                  type="text"
                  value={branchManager}
                  onChange={(e) => setBranchManager(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {t.branchWarehouseLabel}
                </label>
                <select
                  value={branchWarehouseId}
                  onChange={(e) => setBranchWarehouseId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                >
                  <option value="">—</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs font-semibold text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]">
                <span>{t.branchActiveLabel}</span>
                <input
                  type="checkbox"
                  checked={branchIsActive}
                  onChange={(e) => setBranchIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#115E3B] dark:accent-[#10B981]"
                />
              </label>
              <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs font-semibold text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]">
                <span>{t.branchDefaultLabel}</span>
                <input
                  type="checkbox"
                  checked={branchIsDefault}
                  onChange={(e) => setBranchIsDefault(e.target.checked)}
                  className="h-4 w-4 accent-[#115E3B] dark:accent-[#10B981]"
                />
              </label>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setBranchFormOpen(false);
                  resetBranchForm();
                }}
                className="min-h-[44px] flex-1 rounded-xl border border-[#DCE7E0] bg-white text-xs font-semibold text-[#335947] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={branchSaving}
                onClick={() => void handleSaveBranch()}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#115E3B] text-xs font-semibold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
              >
                <Check className="h-4 w-4" />
                <span>{branchSaving ? t.saving : t.saveSettings}</span>
              </button>
            </div>
          </div>
        )}

        {authInfo.branches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DCE7E0] bg-[#F7FAF8] p-6 text-center dark:border-[#1E3A2D] dark:bg-[#091611]">
            <Building2 className="mx-auto mb-2 h-7 w-7 text-[#115E3B]/60 dark:text-[#34D399]/60" />
            <p className="text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">{t.branchEmptyTitle}</p>
            <p className="mt-1 text-xs text-[#335947] dark:text-[#9EC0AE]">{t.branchEmptySubtitle}</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {authInfo.branches.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl border border-[#DCE7E0] bg-white p-3.5 dark:border-[#1E3A2D] dark:bg-[#091611]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-code text-xs font-bold text-[#115E3B] dark:text-[#34D399]">
                        {b.code}
                      </span>
                      <span className="truncate text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                        {b.name}
                      </span>
                      {b.isDefault && (
                        <span className="rounded-md border border-[#115E3B]/30 bg-[#ECF7F1] px-1.5 py-0.5 text-[10px] font-bold text-[#115E3B] dark:border-[#34D399]/30 dark:bg-[#132B20] dark:text-[#34D399]">
                          {t.branchDefaultLabel}
                        </span>
                      )}
                      {!b.isActive && (
                        <span className="rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-300">
                          Inactive
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[#335947] dark:text-[#9EC0AE]">
                      {b.address && <span>{b.address}</span>}
                      {b.phone && <span dir="ltr">{b.phone}</span>}
                      {b.managerName && <span>{b.managerName}</span>}
                      {b.warehouseName && (
                        <span>
                          {t.branchWarehouseLabel}: {b.warehouseName}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditBranch(b)}
                      aria-label={t.branchEditTitle}
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#DCE7E0] text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:text-[#34D399] dark:hover:bg-[#162E23]"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    {authInfo.branches.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setBranchConfirmDeleteId(branchConfirmDeleteId === b.id ? null : b.id)
                        }
                        aria-label={t.cancel}
                        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#DCE7E0] text-red-600 hover:bg-red-50 dark:border-[#1E3A2D] dark:text-red-400 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
                {branchConfirmDeleteId === b.id && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs dark:border-red-900/60 dark:bg-red-950/30">
                    <span className="font-semibold text-red-700 dark:text-red-300">
                      {b.name} ?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setBranchConfirmDeleteId(null)}
                        className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#335947] dark:border-red-900/60 dark:bg-[#0F2119] dark:text-[#9EC0AE]"
                      >
                        {t.cancel}
                      </button>
                      <button
                        type="button"
                        disabled={branchSaving}
                        onClick={() => void handleDeleteBranch(b.id)}
                        className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        OK
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'users') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
              <Users className="h-4 w-4 text-[#115E3B] dark:text-[#34D399]" />
              <span>{t.usersTitle}</span>
            </h3>
            <p className="mt-0.5 text-xs text-[#335947] dark:text-[#9EC0AE]">{t.usersSubtitle}</p>
          </div>
          {!userFormOpen && (
            <button
              type="button"
              onClick={openNewUser}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#115E3B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
            >
              <Plus className="h-4 w-4" />
              <span>{t.userAddButton}</span>
            </button>
          )}
        </div>

        {usersError && (
          <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{usersError}</span>
          </div>
        )}

        {userFormOpen && (
          <div className="space-y-3.5 rounded-2xl border border-[#115E3B]/35 bg-[#ECF7F1]/55 p-4 dark:border-[#10B981]/35 dark:bg-[#0C2118]">
            <h4 className="text-xs font-bold text-[#115E3B] dark:text-[#34D399]">
              {userEditingId ? t.userEditTitle : t.userAddButton}
            </h4>

            {userFormError && (
              <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 p-2.5 text-xs font-medium text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{userFormError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {t.userNameLabel} *
                </label>
                <input
                  type="text"
                  value={userFullName}
                  onChange={(e) => setUserFullName(e.target.value)}
                  placeholder={t.userNamePlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {t.loginSelectUserLabel} (Code)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={userUsername}
                  onChange={(e) => setUserUsername(e.target.value)}
                  placeholder="USR01"
                  className="font-mono-code min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {t.userGenderLabel}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['male', 'female'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setUserGender(g)}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${
                        userGender === g
                          ? 'border-[#115E3B] bg-[#115E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#052E1C]'
                          : 'border-[#DCE7E0] bg-white text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]'
                      }`}
                    >
                      {g === 'male' ? t.userGenderMale : t.userGenderFemale}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {t.userBranchLabel}
                </label>
                <select
                  value={userBranchId}
                  onChange={(e) => setUserBranchId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                >
                  <option value="">{t.branchAllOption}</option>
                  {authInfo.branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                {t.userPasswordLabel} {!userEditingId && '*'}
              </label>
              <input
                type="password"
                value={userPassword}
                onChange={(e) => setUserPassword(e.target.value)}
                placeholder={userEditingId ? t.userPasswordEditHint : t.adminPasswordPlaceholder}
                className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
              />
              {userEditingId && (
                <p className="mt-1 text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                  {t.userPasswordEditHint}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs font-semibold text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]">
                <span>{t.userActiveLabel}</span>
                <input
                  type="checkbox"
                  checked={userIsActive}
                  onChange={(e) => setUserIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#115E3B] dark:accent-[#10B981]"
                />
              </label>
              <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs font-semibold text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]">
                <span>{t.userAdminFlagLabel}</span>
                <input
                  type="checkbox"
                  checked={userIsAdmin}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setUserIsAdmin(checked);
                    if (checked) {
                      setUserPermissions(createFullPermissions());
                    }
                  }}
                  className="h-4 w-4 accent-[#115E3B] dark:accent-[#10B981]"
                />
              </label>
            </div>

            {!userIsAdmin && (
              <>
                <div>
                  <p className="mb-1.5 text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                    {t.userPresetLabel}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {(
                      [
                        ['seller', t.userPresetSeller],
                        ['cashier', t.userPresetCashier],
                        ['warehouse', t.userPresetWarehouse],
                        ['admin', t.userPresetAdmin],
                      ] as const
                    ).map(([presetKey, label]) => (
                      <button
                        key={presetKey}
                        type="button"
                        onClick={() => setUserPermissions(createPresetPermissions(presetKey))}
                        className="min-h-[38px] rounded-xl border border-[#DCE7E0] bg-white px-2.5 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399]"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-bold text-[#115E3B] dark:text-[#34D399]">
                    {t.userVisibleSectionsTitle}
                  </p>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {ALL_APP_SECTIONS.map((sec) => (
                      <label
                        key={sec}
                        className="flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#DCE7E0] bg-white px-3 py-1.5 text-xs font-medium text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                      >
                        <span>{t[SECTION_LABEL_KEYS[sec]]}</span>
                        <input
                          type="checkbox"
                          checked={Boolean(userPermissions.visibleSections[sec])}
                          onChange={() => toggleSectionPerm(sec)}
                          className="h-4 w-4 accent-[#115E3B] dark:accent-[#10B981]"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-bold text-[#115E3B] dark:text-[#34D399]">
                    {t.userActionRightsTitle}
                  </p>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {ACTION_RIGHT_ITEMS.map((item) => (
                      <label
                        key={item.key}
                        className="flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#DCE7E0] bg-white px-3 py-1.5 text-xs font-medium text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                      >
                        <span>{t[item.labelKey]}</span>
                        <input
                          type="checkbox"
                          checked={Boolean(userPermissions[item.key])}
                          onChange={() => toggleActionPerm(item.key)}
                          className="h-4 w-4 accent-[#115E3B] dark:accent-[#10B981]"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setUserFormOpen(false);
                  resetUserForm();
                }}
                className="min-h-[44px] flex-1 rounded-xl border border-[#DCE7E0] bg-white text-xs font-semibold text-[#335947] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={userSaving}
                onClick={() => void handleSaveUser()}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#115E3B] text-xs font-semibold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
              >
                <Check className="h-4 w-4" />
                <span>{userSaving ? t.saving : t.saveSettings}</span>
              </button>
            </div>
          </div>
        )}

        {usersLoading ? (
          <div className="py-6 text-center text-xs font-medium text-[#335947] dark:text-[#9EC0AE]">
            ...
          </div>
        ) : usersList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DCE7E0] bg-[#F7FAF8] p-6 text-center dark:border-[#1E3A2D] dark:bg-[#091611]">
            <UserCheck className="mx-auto mb-2 h-7 w-7 text-[#115E3B]/60 dark:text-[#34D399]/60" />
            <p className="text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">{t.userEmptyTitle}</p>
            <p className="mt-1 text-xs text-[#335947] dark:text-[#9EC0AE]">{t.userEmptySubtitle}</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {usersList.map((u) => {
              const visibleCount = ALL_APP_SECTIONS.filter(
                (sec) => u.isAdmin || u.permissions?.visibleSections?.[sec]
              ).length;
              return (
                <div
                  key={u.id}
                  className="rounded-2xl border border-[#DCE7E0] bg-white p-3.5 dark:border-[#1E3A2D] dark:bg-[#091611]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-code text-xs font-bold text-[#115E3B] dark:text-[#34D399]">
                          {u.username}
                        </span>
                        <span className="truncate text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                          {u.fullName}
                        </span>
                        <span className="rounded-md border border-[#DCE7E0] bg-[#F7FAF8] px-1.5 py-0.5 text-[10px] font-semibold text-[#335947] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]">
                          {u.gender === 'female' ? t.userGenderFemale : t.userGenderMale}
                        </span>
                        {u.isAdmin && (
                          <span className="rounded-md border border-[#115E3B]/30 bg-[#ECF7F1] px-1.5 py-0.5 text-[10px] font-bold text-[#115E3B] dark:border-[#34D399]/30 dark:bg-[#132B20] dark:text-[#34D399]">
                            {t.loginAdminMode}
                          </span>
                        )}
                        {!u.isActive && (
                          <span className="rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-300">
                            Inactive
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[#335947] dark:text-[#9EC0AE]">
                        <span>
                          {t.branchMetaLabel}: {branchNameById(u.defaultBranchId)}
                        </span>
                        <span>
                          {visibleCount}/{ALL_APP_SECTIONS.length} sections
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditUser(u)}
                        aria-label={t.userEditTitle}
                        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#DCE7E0] text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:text-[#34D399] dark:hover:bg-[#162E23]"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setUserConfirmDeleteId(userConfirmDeleteId === u.id ? null : u.id)
                        }
                        aria-label={t.cancel}
                        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#DCE7E0] text-red-600 hover:bg-red-50 dark:border-[#1E3A2D] dark:text-red-400 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {userConfirmDeleteId === u.id && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs dark:border-red-900/60 dark:bg-red-950/30">
                      <span className="font-semibold text-red-700 dark:text-red-300">
                        {u.fullName} ?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setUserConfirmDeleteId(null)}
                          className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#335947] dark:border-red-900/60 dark:bg-[#0F2119] dark:text-[#9EC0AE]"
                        >
                          {t.cancel}
                        </button>
                        <button
                          type="button"
                          disabled={userSaving}
                          onClick={() => void handleDeleteUser(u.id)}
                          className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          OK
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // --- Security tab ---
  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
        <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
          <Shield className="h-4 w-4 text-[#115E3B] dark:text-[#34D399]" />
          <span>{t.adminChangePasswordTitle}</span>
        </h3>

        {secError && (
          <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{secError}</span>
          </div>
        )}

        {secIssuedKey && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 dark:border-amber-700/60 dark:bg-amber-950/30">
            <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
              {t.adminRecoveryKeyBannerTitle}
            </p>
            <p className="mt-1 text-[11px] text-amber-800 dark:text-amber-300">
              {t.adminRecoveryKeyBannerHint}
            </p>
            <p
              dir="ltr"
              className="font-mono-code mt-2 select-all rounded-lg border border-amber-300 bg-white px-3 py-2 text-center text-sm font-bold tracking-wider text-[#0B1F16] dark:border-amber-700/60 dark:bg-[#0F2119] dark:text-[#F2F9F5]"
            >
              {secIssuedKey}
            </p>
          </div>
        )}

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
            {t.adminCurrentPasswordLabel}
          </label>
          <input
            type="password"
            value={secCurrentPassword}
            onChange={(e) => setSecCurrentPassword(e.target.value)}
            placeholder={t.adminPasswordPlaceholder}
            className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
              {t.adminNewPasswordLabel}
            </label>
            <input
              type="password"
              value={secNewPassword}
              onChange={(e) => setSecNewPassword(e.target.value)}
              placeholder={t.adminPasswordPlaceholder}
              className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
              {t.adminPasswordConfirmLabel}
            </label>
            <input
              type="password"
              value={secConfirmPassword}
              onChange={(e) => setSecConfirmPassword(e.target.value)}
              placeholder={t.adminPasswordPlaceholder}
              className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
            {t.adminRecoveryQuestionLabel}
          </label>
          <input
            type="text"
            value={secQuestion}
            onChange={(e) => setSecQuestion(e.target.value)}
            placeholder={t.adminRecoveryQuestionPlaceholder}
            className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
            {t.adminRecoveryAnswerLabel}
          </label>
          <input
            type="text"
            value={secAnswer}
            onChange={(e) => setSecAnswer(e.target.value)}
            placeholder={t.adminRecoveryAnswerPlaceholder}
            className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
          />
        </div>

        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
          <button
            type="button"
            disabled={secSaving}
            onClick={() => void handleUpdateSecurity(false)}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#115E3B] px-4 text-xs font-semibold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
          >
            <KeyRound className="h-4 w-4" />
            <span>{t.adminUpdateSecurityButton}</span>
          </button>

          <button
            type="button"
            disabled={secSaving}
            onClick={() => void handleUpdateSecurity(true)}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#115E3B]/35 bg-white px-4 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] disabled:opacity-60 dark:border-[#34D399]/35 dark:bg-[#0F2119] dark:text-[#34D399]"
          >
            <RefreshCw className="h-4 w-4" />
            <span>{t.adminRegenerateKeyButton}</span>
          </button>
        </div>
      </div>

      {/* Anti-Intrusion Shield Dashboard */}
      <div className="space-y-4 rounded-2xl border border-[#115E3B]/25 bg-[#F7FAF8] p-4 dark:border-[#10B981]/30 dark:bg-[#091611]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
              <span>{t.secShieldTitle}</span>
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
              {t.secShieldSubtitle}
            </p>
          </div>
          <button
            type="button"
            disabled={secOverviewLoading || secShieldBusy}
            onClick={() => void loadSecurityOverview()}
            className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] disabled:opacity-60 dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${secOverviewLoading ? 'animate-spin' : ''}`} />
            <span>{t.secRefreshButton}</span>
          </button>
        </div>

        {secShieldError && (
          <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{secShieldError}</span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-[#DCE7E0] bg-white p-3 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
              <Ban className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span className="truncate">{t.secKpiLockouts}</span>
            </div>
            <p className="tabular-nums mt-1 text-lg font-extrabold text-[#0B1F16] dark:text-[#F2F9F5]">
              {formatNumber(secOverview?.lockedCount ?? 0, lang)}
            </p>
          </div>
          <div className="rounded-xl border border-[#DCE7E0] bg-white p-3 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />
              <span className="truncate">{t.secKpiBlocked24h}</span>
            </div>
            <p className="tabular-nums mt-1 text-lg font-extrabold text-[#0B1F16] dark:text-[#F2F9F5]">
              {formatNumber(secOverview?.blockedCount24h ?? 0, lang)}
            </p>
          </div>
          <div className="rounded-xl border border-[#DCE7E0] bg-white p-3 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
              <Activity className="h-3.5 w-3.5 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
              <span className="truncate">{t.secKpiActiveSessions}</span>
            </div>
            <p className="tabular-nums mt-1 text-lg font-extrabold text-[#0B1F16] dark:text-[#F2F9F5]">
              {formatNumber(secOverview?.activeSessionsCount ?? 0, lang)}
            </p>
          </div>
        </div>

        {/* Defense Policy Card */}
        <div className="space-y-3 rounded-xl border border-[#DCE7E0] bg-white p-3.5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
          <h4 className="text-xs font-bold text-[#115E3B] dark:text-[#34D399]">{t.secPolicyTitle}</h4>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                {t.secPolicyMaxAttempts}
              </label>
              <input
                type="number"
                min={3}
                max={20}
                dir="ltr"
                value={secPolicyDraft.maxFailedAttempts}
                onChange={(e) =>
                  setSecPolicyDraft((prev) => ({
                    ...prev,
                    maxFailedAttempts: Math.max(3, Math.min(20, Number(e.target.value) || 5)),
                  }))
                }
                className="tabular-nums min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-sm font-semibold text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                {t.secPolicyLockoutMinutes}
              </label>
              <input
                type="number"
                min={1}
                max={1440}
                dir="ltr"
                value={secPolicyDraft.lockoutMinutes}
                onChange={(e) =>
                  setSecPolicyDraft((prev) => ({
                    ...prev,
                    lockoutMinutes: Math.max(1, Math.min(1440, Number(e.target.value) || 15)),
                  }))
                }
                className="tabular-nums min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-sm font-semibold text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                {t.secPolicyIdleMinutes}
              </label>
              <input
                type="number"
                min={5}
                max={10080}
                dir="ltr"
                value={secPolicyDraft.sessionIdleMinutes}
                onChange={(e) =>
                  setSecPolicyDraft((prev) => ({
                    ...prev,
                    sessionIdleMinutes: Math.max(5, Math.min(10080, Number(e.target.value) || 120)),
                  }))
                }
                className="tabular-nums min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-sm font-semibold text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 py-2 text-xs font-medium text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]">
              <span>{t.secPolicyBlockProbes}</span>
              <input
                type="checkbox"
                checked={secPolicyDraft.blockSuspiciousProbes}
                onChange={(e) =>
                  setSecPolicyDraft((prev) => ({
                    ...prev,
                    blockSuspiciousProbes: e.target.checked,
                  }))
                }
                className="h-4 w-4 shrink-0 accent-[#115E3B] dark:accent-[#10B981]"
              />
            </label>
            <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 py-2 text-xs font-medium text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]">
              <span>{t.secPolicyStrongPasswords}</span>
              <input
                type="checkbox"
                checked={secPolicyDraft.requireStrongPasswords}
                onChange={(e) =>
                  setSecPolicyDraft((prev) => ({
                    ...prev,
                    requireStrongPasswords: e.target.checked,
                  }))
                }
                className="h-4 w-4 shrink-0 accent-[#115E3B] dark:accent-[#10B981]"
              />
            </label>
          </div>

          <button
            type="button"
            disabled={secShieldBusy}
            onClick={() => void handleSaveSecurityPolicy()}
            className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#115E3B] px-4 text-xs font-semibold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
          >
            <Check className="h-4 w-4" />
            <span>{t.secPolicySaveButton}</span>
          </button>
        </div>

        {/* Temporary Lockouts */}
        <div className="space-y-2.5 rounded-xl border border-[#DCE7E0] bg-white p-3.5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
              {t.secLockoutsTitle}
            </h4>
            {(secOverview?.lockouts.length || 0) > 0 && (
              <button
                type="button"
                disabled={secShieldBusy}
                onClick={() => void handleClearLockout()}
                className="flex min-h-[34px] items-center gap-1 rounded-lg border border-[#115E3B]/30 bg-[#ECF7F1] px-2.5 text-[11px] font-semibold text-[#115E3B] hover:bg-[#DCE7E0] dark:border-[#34D399]/30 dark:bg-[#132B20] dark:text-[#34D399]"
              >
                <Unlock className="h-3.5 w-3.5" />
                <span>{t.secUnblockAllButton}</span>
              </button>
            )}
          </div>

          {!secOverview || secOverview.lockouts.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#DCE7E0] bg-[#F7FAF8] px-3 py-2.5 text-center text-xs text-[#335947] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#9EC0AE]">
              {t.secLockoutsEmpty}
            </p>
          ) : (
            <div className="space-y-2">
              {secOverview.lockouts.map((entry) => (
                <div
                  key={entry.key}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/70 bg-amber-50/70 p-2.5 text-xs dark:border-amber-700/60 dark:bg-amber-950/30"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span dir="ltr" className="font-mono-code font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                        {entry.lastIp || entry.key}
                      </span>
                      <span className="rounded-md border border-amber-400/50 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                        {entry.failedCount}x · {entry.reason}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                      {entry.key} · {formatSecTime(entry.lockedUntil)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={secShieldBusy}
                    onClick={() => void handleClearLockout(entry.key)}
                    className="flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-[#115E3B] px-2.5 text-[11px] font-semibold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    <span>{t.secUnlockIpButton}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active Sessions */}
        <div className="space-y-2.5 rounded-xl border border-[#DCE7E0] bg-white p-3.5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
              {t.secSessionsTitle}
            </h4>
            {(secOverview?.activeSessions.filter((s) => !s.isCurrent).length || 0) > 0 && (
              <button
                type="button"
                disabled={secShieldBusy}
                onClick={() => void handlePanicRevokeAll()}
                className="flex min-h-[34px] items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-2.5 text-[11px] font-semibold text-red-700 hover:bg-red-100 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{t.secPanicRevokeAllButton}</span>
              </button>
            )}
          </div>

          {!secOverview || secOverview.activeSessions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#DCE7E0] bg-[#F7FAF8] px-3 py-2.5 text-center text-xs text-[#335947] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#9EC0AE]">
              {t.secSessionsEmpty}
            </p>
          ) : (
            <div className="space-y-2">
              {secOverview.activeSessions.map((sess) => (
                <div
                  key={sess.sessionIdPrefix}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] p-2.5 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                        {sess.userName || (sess.sessionType === 'admin' ? t.loginAdminMode : t.loginUserMode)}
                      </span>
                      <span className="rounded-md border border-[#DCE7E0] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#335947] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]">
                        {sess.sessionType === 'admin' ? t.loginAdminMode : t.loginUserMode}
                      </span>
                      {sess.branchName && (
                        <span className="rounded-md border border-[#115E3B]/25 bg-[#ECF7F1] px-1.5 py-0.5 text-[10px] font-semibold text-[#115E3B] dark:border-[#34D399]/30 dark:bg-[#132B20] dark:text-[#34D399]">
                          {sess.branchName}
                        </span>
                      )}
                      {sess.isCurrent && (
                        <span className="rounded-md border border-[#115E3B]/35 bg-[#115E3B] px-1.5 py-0.5 text-[10px] font-bold text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#052E1C]">
                          {t.secSessionCurrentBadge}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                      <span dir="ltr" className="font-mono-code">
                        {sess.ipAddress}
                      </span>{' '}
                      · {formatSecTime(sess.lastActiveAt)}
                    </p>
                  </div>
                  {!sess.isCurrent && (
                    <button
                      type="button"
                      disabled={secShieldBusy}
                      onClick={() => void handleRevokeSession(sess.sessionIdPrefix)}
                      className="flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-red-300 bg-white px-2.5 text-[11px] font-semibold text-red-700 hover:bg-red-50 dark:border-red-800/60 dark:bg-[#0F2119] dark:text-red-300"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      <span>{t.secSessionRevokeButton}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Security Events Journal */}
        <div className="space-y-2.5 rounded-xl border border-[#DCE7E0] bg-white p-3.5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
              {t.secEventsTitle}
            </h4>
            {(secOverview?.recentEvents.length || 0) > 0 && (
              <button
                type="button"
                disabled={secShieldBusy}
                onClick={() => void handleClearSecurityEvents()}
                className="flex min-h-[34px] items-center gap-1 rounded-lg border border-[#DCE7E0] bg-[#F7FAF8] px-2.5 text-[11px] font-semibold text-[#335947] hover:bg-red-50 hover:text-red-700 dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#9EC0AE]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.secEventsClearButton}</span>
              </button>
            )}
          </div>

          {!secOverview || secOverview.recentEvents.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#DCE7E0] bg-[#F7FAF8] px-3 py-2.5 text-center text-xs text-[#335947] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#9EC0AE]">
              {t.secEventsEmpty}
            </p>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {secOverview.recentEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] p-2.5 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${severityBadgeClass(ev.severity)}`}
                      >
                        {severityLabel(ev.severity)}
                      </span>
                      {ev.blocked && (
                        <span className="rounded-md border border-red-300 bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white dark:border-red-700 dark:bg-red-700">
                          {t.secBlockedBadge}
                        </span>
                      )}
                      <span dir="ltr" className="font-mono-code text-[11px] font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                        {ev.eventType}
                      </span>
                    </div>
                    <span className="text-[10px] text-[#335947] dark:text-[#9EC0AE]">
                      {formatSecTime(ev.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#0B1F16] dark:text-[#F2F9F5]">
                    {ev.message}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-[#335947] dark:text-[#9EC0AE]">
                    <span dir="ltr" className="font-mono-code">
                      {ev.ipAddress}
                    </span>
                    {ev.routePath ? ` · ${ev.routePath}` : ''}
                    {ev.username ? ` · ${ev.username}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
