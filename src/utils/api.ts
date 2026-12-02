import { Capacitor } from '@capacitor/core';
import type {
  AccountingEntryPayload,
  AccountingWorkspacePayload,
  AppFullBackupManifest,
  AppUser,
  AppUserPayload,
  AuthSessionInfo,
  Branch,
  BranchPayload,
  CashVoucher,
  CashVoucherPayload,
  CreditSlip,
  CreditSlipPayload,
  Customer,
  CustomerCreditTransactionPayload,
  CustomerGalleryPayload,
  CustomerPayload,
  CustomerPurchasePayload,
  CustomerSummary,
  EntrySlip,
  EntrySlipPayload,
  ExcelImportMode,
  ExcelImportResult,
  ExitSlip,
  ExitSlipPayload,
  FacebookPublishPayload,
  InstagramPublishPayload,
  InventoryAdjustment,
  InventoryAdjustmentPayload,
  InventorySummary,
  Language,
  MetaAuthStatus,
  MoroccanTaxSettings,
  PaymentInstrument,
  PaymentInstrumentPayload,
  PaymentPortfolioSummary,
  PcgmAccount,
  PcgmAccountPayload,
  PosInvoice,
  PosSalePayload,
  PosSummary,
  Product,
  ProductDigitalFile,
  ProductPayload,
  PurchaseOrder,
  PurchaseOrderPayload,
  PurchasePaymentMethod,
  ReturnSlip,
  ReturnSlipPayload,
  SalesQuote,
  SalesQuotePayload,
  SecurityOverview,
  SecurityPolicy,
  ShopSettings,
  Supplier,
  SupplierGalleryPayload,
  SupplierPayload,
  SupplierPurchasePayload,
  SupplierSummary,
  Warehouse,
  WarehousePayload,
} from '../types';
import {
  localAddCustomerCreditTransaction,
  localAddCustomerGalleryImages,
  localAddPurchase,
  localAddSupplierGalleryImages,
  localAddSupplierPurchase,
  localAdminLock,
  localAdminLogin,
  localAdminRecover,
  localAdminSetup,
  localAdminUnlock,
  localAdminUpdate,
  localConvertBlToInvoice,
  localConvertCreditSlipsToInvoice,
  localCreateAdjustment,
  localCreateBranch,
  localCreateCashVoucher,
  localCreateCreditSlip,
  localCreateCustomer,
  localCreateEntrySlip,
  localCreateExitSlip,
  localCreatePaymentInstrument,
  localCreatePosSale,
  localCreateProduct,
  localCreatePurchaseOrder,
  localCreateReturnSlip,
  localCreateSalesQuote,
  localCreateSupplier,
  localCreateUser,
  localCreateWarehouse,
  localDeleteAdjustment,
  localDeleteBranch,
  localDeleteCashVoucher,
  localDeleteCreditSlip,
  localDeleteCustomer,
  localDeleteCustomerCreditTransaction,
  localDeleteCustomerGalleryImage,
  localDeleteEntrySlip,
  localDeleteExitSlip,
  localDeletePaymentInstrument,
  localDeletePosSale,
  localDeleteProduct,
  localDeletePurchase,
  localDeletePurchaseOrder,
  localDeleteReturnSlip,
  localDeleteSalesQuote,
  localDeleteSupplier,
  localDeleteSupplierGalleryImage,
  localDeleteSupplierPurchase,
  localDeleteUser,
  localDeleteWarehouse,
  localExportFullBackupZip,
  localClearSecurityEvents,
  localClearSecurityLockouts,
  localGetAuthStatus,
  localGetProductDigitalFile,
  localGetProductDigitalFileByQr,
  localGetSecurityOverview,
  localGetSettings,
  localImportProducts,
  localListAdjustments,
  localListBranches,
  localListCashVouchers,
  localListCreditSlips,
  localListCustomers,
  localListEntrySlips,
  localListExitSlips,
  localListPaymentInstruments,
  localListPosSales,
  localListProducts,
  localListPurchaseOrders,
  localListReturnSlips,
  localListSalesQuotes,
  localListSuppliers,
  localListUsers,
  localListWarehouses,
  localLoginUser,
  localLogoutUser,
  localMarkInvoicePrinted,
  localNextCode,
  localRestoreFullBackupZip,
  localRevokeSecuritySessions,
  localSaveSettings,
  localSetNextBlSequence,
  localSwitchBranch,
  localUpdateBranch,
  localUpdateCustomer,
  localUpdatePaymentInstrument,
  localUpdateProduct,
  localUpdatePurchase,
  localUpdateSecurityPolicy,
  localUpdateSupplier,
  localUpdateSupplierPurchase,
  localUpdateUser,
  localUpdateWarehouse,
} from './storage';
import { getExchangeRates, setExchangeRates } from './currency';
import { buildDigitalFileFromQrSnapshot } from './qr';

const isNative = () => Capacitor.isNativePlatform();

// Session token held strictly in JS memory (never in localStorage or sessionStorage)
let inMemoryAuthToken = '';
let authUnauthorizedListener: (() => void) | null = null;

export function setAuthToken(token: string): void {
  inMemoryAuthToken = (token || '').trim();
}

export function getAuthToken(): string {
  return inMemoryAuthToken;
}

export function setUnauthorizedListener(listener: (() => void) | null): void {
  authUnauthorizedListener = listener;
}

export async function apiFetch(input: string, init?: RequestInit): Promise<globalThis.Response> {
  const headers = new Headers(init?.headers || undefined);
  if (inMemoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }
  const res = await fetch(input, {
    ...init,
    headers,
    credentials: 'same-origin',
  });
  if (
    res.status === 401 &&
    !input.startsWith('/api/auth/login') &&
    !input.startsWith('/api/auth/admin/unlock') &&
    !input.startsWith('/api/auth/admin/login') &&
    !input.startsWith('/api/auth/admin/recover')
  ) {
    authUnauthorizedListener?.();
  }
  return res;
}

export class ApiError extends Error {
  retryAfterSeconds?: number;
  constructor(message: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

async function throwIfHttpError(res: globalThis.Response, defaultCode: string): Promise<void> {
  if (res.ok) return;
  let errCode = defaultCode;
  let retryAfterSeconds: number | undefined;
  try {
    const body = (await res.json()) as { error?: string; retryAfterSeconds?: number };
    if (body?.error) errCode = body.error;
    if (typeof body?.retryAfterSeconds === 'number') {
      retryAfterSeconds = body.retryAfterSeconds;
    }
  } catch {
    // ignore non-json
  }
  throw new ApiError(errCode, retryAfterSeconds);
}

function isAuthStatusError(res: globalThis.Response): boolean {
  return res.status === 401 || res.status === 403;
}

// --- Auth, Admin Protection, Branches & Users API ---

export async function fetchAuthStatusApi(): Promise<AuthSessionInfo> {
  if (isNative()) {
    return localGetAuthStatus();
  }
  try {
    const res = await apiFetch('/api/auth/status', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as AuthSessionInfo;
  } catch {
    return localGetAuthStatus();
  }
}

export async function setupAdminPasswordApi(payload: {
  password: string;
  recoveryQuestion: string;
  recoveryAnswer: string;
}): Promise<{ ok: true; token: string; recoveryKey: string; auth: AuthSessionInfo }> {
  if (isNative()) {
    return localAdminSetup(payload);
  }
  const res = await apiFetch('/api/auth/admin/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'ADMIN_SETUP_FAILED');
  const data = (await res.json()) as {
    ok: true;
    token: string;
    recoveryKey: string;
    auth: AuthSessionInfo;
  };
  if (data.token) setAuthToken(data.token);
  return data;
}

export async function unlockAdminApi(
  password: string
): Promise<{ ok: true; token: string; auth: AuthSessionInfo }> {
  if (isNative()) {
    return localAdminUnlock(password);
  }
  const res = await apiFetch('/api/auth/admin/unlock', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  await throwIfHttpError(res, 'INVALID_ADMIN_PASSWORD');
  const data = (await res.json()) as { ok: true; token: string; auth: AuthSessionInfo };
  if (data.token) setAuthToken(data.token);
  return data;
}

export async function loginAdminApi(
  password: string,
  branchId?: string
): Promise<{ ok: true; token: string; auth: AuthSessionInfo }> {
  if (isNative()) {
    return localAdminLogin(password, branchId);
  }
  const res = await apiFetch('/api/auth/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password, branchId }),
  });
  await throwIfHttpError(res, 'INVALID_ADMIN_PASSWORD');
  const data = (await res.json()) as { ok: true; token: string; auth: AuthSessionInfo };
  if (data.token) setAuthToken(data.token);
  return data;
}

export async function lockAdminApi(): Promise<{ ok: true; token: string; auth: AuthSessionInfo }> {
  if (isNative()) {
    return localAdminLock();
  }
  const res = await apiFetch('/api/auth/admin/lock', { method: 'POST' });
  await throwIfHttpError(res, 'ADMIN_LOCK_FAILED');
  const data = (await res.json()) as { ok: true; token: string; auth: AuthSessionInfo };
  setAuthToken(data.token || '');
  return data;
}

export async function recoverAdminPasswordApi(payload: {
  method: 'security_question' | 'recovery_key';
  answer?: string;
  recoveryKey?: string;
  newPassword: string;
}): Promise<{ ok: true; token: string; recoveryKey: string; auth: AuthSessionInfo }> {
  if (isNative()) {
    return localAdminRecover(payload);
  }
  const res = await apiFetch('/api/auth/admin/recover', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'INVALID_RECOVERY_PROOF');
  const data = (await res.json()) as {
    ok: true;
    token: string;
    recoveryKey: string;
    auth: AuthSessionInfo;
  };
  if (data.token) setAuthToken(data.token);
  return data;
}

export async function updateAdminSecurityApi(payload: {
  currentPassword?: string;
  newPassword?: string;
  recoveryQuestion?: string;
  recoveryAnswer?: string;
  regenerateRecoveryKey?: boolean;
}): Promise<{ ok: true; recoveryKey?: string; auth: AuthSessionInfo }> {
  if (isNative()) {
    return localAdminUpdate(payload);
  }
  const res = await apiFetch('/api/auth/admin/update', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'ADMIN_UPDATE_FAILED');
  return (await res.json()) as { ok: true; recoveryKey?: string; auth: AuthSessionInfo };
}

export async function loginUserApi(payload: {
  userId?: string;
  username?: string;
  password: string;
  branchId?: string;
}): Promise<{ ok: true; token: string; auth: AuthSessionInfo }> {
  if (isNative()) {
    return localLoginUser(payload);
  }
  const res = await apiFetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'INVALID_CREDENTIALS');
  const data = (await res.json()) as { ok: true; token: string; auth: AuthSessionInfo };
  if (data.token) setAuthToken(data.token);
  return data;
}

export async function logoutUserApi(): Promise<{ ok: true; auth: AuthSessionInfo }> {
  if (isNative()) {
    return localLogoutUser();
  }
  const res = await apiFetch('/api/auth/logout', { method: 'POST' });
  setAuthToken('');
  await throwIfHttpError(res, 'LOGOUT_FAILED');
  return (await res.json()) as { ok: true; auth: AuthSessionInfo };
}

export async function switchBranchApi(
  branchId: string
): Promise<{ ok: true; auth: AuthSessionInfo }> {
  if (isNative()) {
    return localSwitchBranch(branchId);
  }
  const res = await apiFetch('/api/auth/switch-branch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ branchId }),
  });
  await throwIfHttpError(res, 'SWITCH_BRANCH_FAILED');
  return (await res.json()) as { ok: true; auth: AuthSessionInfo };
}

export async function fetchBranchesApi(): Promise<{ branches: Branch[] }> {
  if (isNative()) {
    return localListBranches();
  }
  const res = await apiFetch('/api/branches');
  if (isAuthStatusError(res)) {
    throw new Error('AUTH_REQUIRED');
  }
  if (!res.ok) throw new Error('HTTP error');
  return (await res.json()) as { branches: Branch[] };
}

export async function saveBranchApi(
  payload: BranchPayload,
  editingId?: string
): Promise<Branch> {
  if (isNative()) {
    return editingId ? localUpdateBranch(editingId, payload) : localCreateBranch(payload);
  }
  const url = editingId ? `/api/branches/${editingId}` : '/api/branches';
  const method = editingId ? 'PUT' : 'POST';
  const res = await apiFetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'BRANCH_SAVE_FAILED');
  const data = (await res.json()) as { branch: Branch };
  return data.branch;
}

export async function deleteBranchApi(branchId: string): Promise<void> {
  if (isNative()) {
    await localDeleteBranch(branchId);
    return;
  }
  const res = await apiFetch(`/api/branches/${branchId}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'BRANCH_DELETE_FAILED');
}

export async function fetchUsersApi(): Promise<{ users: AppUser[] }> {
  if (isNative()) {
    return localListUsers();
  }
  const res = await apiFetch('/api/users');
  await throwIfHttpError(res, 'USERS_FETCH_FAILED');
  return (await res.json()) as { users: AppUser[] };
}

export async function saveUserApi(
  payload: AppUserPayload,
  editingId?: string
): Promise<AppUser> {
  if (isNative()) {
    return editingId ? localUpdateUser(editingId, payload) : localCreateUser(payload);
  }
  const url = editingId ? `/api/users/${editingId}` : '/api/users';
  const method = editingId ? 'PUT' : 'POST';
  const res = await apiFetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'USER_SAVE_FAILED');
  const data = (await res.json()) as { user: AppUser };
  return data.user;
}

export async function deleteUserApi(userId: string): Promise<void> {
  if (isNative()) {
    await localDeleteUser(userId);
    return;
  }
  const res = await apiFetch(`/api/users/${userId}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'USER_DELETE_FAILED');
}

// --- Products API ---

export async function fetchProductsApi(
  query: string
): Promise<{ products: Product[]; summary: InventorySummary }> {
  if (isNative()) {
    return localListProducts(query);
  }
  try {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    const res = await apiFetch(`/api/products?${params.toString()}`);
    if (isAuthStatusError(res)) throw new Error('AUTH_REQUIRED');
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as { products: Product[]; summary: InventorySummary };
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') throw err;
    return localListProducts(query);
  }
}

export async function fetchNextCodeApi(name: string, excludeId?: string): Promise<string> {
  if (isNative()) {
    return localNextCode(name, excludeId);
  }
  try {
    const params = new URLSearchParams({ name: name || 'A' });
    if (excludeId) params.set('excludeId', excludeId);
    const res = await apiFetch(`/api/next-code?${params.toString()}`);
    if (!res.ok) throw new Error('HTTP error');
    const data = (await res.json()) as { code: string };
    return data.code;
  } catch {
    return localNextCode(name, excludeId);
  }
}

export async function saveProductWithEntryApi(
  payload: ProductPayload,
  editingId?: string
): Promise<{ product: Product; entrySlip?: EntrySlip | null }> {
  if (isNative()) {
    const product = editingId
      ? await localUpdateProduct(editingId, payload)
      : await localCreateProduct(payload);
    let entrySlip: EntrySlip | null = null;
    if (!editingId && (payload.createEntrySlip || payload.entryBeNumber)) {
      const allBe = await localListEntrySlips();
      entrySlip = allBe.entrySlips.find((e) => e.productId === product.id) || null;
    }
    return { product, entrySlip };
  }
  const url = editingId ? `/api/products/${editingId}` : '/api/products';
  const method = editingId ? 'PUT' : 'POST';
  const res = await apiFetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Save failed');
  return (await res.json()) as { product: Product; entrySlip?: EntrySlip | null };
}

export async function saveProductApi(payload: ProductPayload, editingId?: string): Promise<Product> {
  const data = await saveProductWithEntryApi(payload, editingId);
  return data.product;
}

export async function deleteProductApi(productId: string): Promise<void> {
  if (isNative()) {
    await localDeleteProduct(productId);
    return;
  }
  const res = await apiFetch(`/api/products/${productId}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'Delete failed');
}

export async function importProductsExcelApi(
  items: ProductPayload[],
  mode: ExcelImportMode = 'skip'
): Promise<ExcelImportResult> {
  if (isNative()) {
    return localImportProducts(items, mode);
  }
  const res = await apiFetch('/api/products/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items, mode }),
  });
  await throwIfHttpError(res, 'Import failed');
  return (await res.json()) as ExcelImportResult;
}

export async function fetchSettingsApi(): Promise<ShopSettings> {
  if (isNative()) {
    return localGetSettings();
  }
  try {
    const res = await apiFetch('/api/settings');
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as ShopSettings;
  } catch {
    return localGetSettings();
  }
}

export async function saveSettingsApi(settings: ShopSettings): Promise<ShopSettings> {
  if (isNative()) {
    return localSaveSettings(settings);
  }
  const res = await apiFetch('/api/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
  await throwIfHttpError(res, 'Settings save failed');
  return (await res.json()) as ShopSettings;
}

export async function fetchMetaAuthStatusApi(): Promise<MetaAuthStatus> {
  const fallback: MetaAuthStatus = {
    configured: false,
    callbackUrl: `${window.location.origin}/auth/meta/callback`,
    connected: false,
    pages: [],
  };
  if (isNative()) return fallback;
  try {
    const res = await apiFetch('/api/auth/meta/status');
    if (!res.ok) return fallback;
    return (await res.json()) as MetaAuthStatus;
  } catch {
    return fallback;
  }
}

export async function startMetaOAuthPopup(): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/auth/meta/url');
  const data = (await res.json()) as { url?: string; error?: string; callbackUrl?: string };
  if (!res.ok || !data.url) {
    return { ok: false, error: data.error || 'META_OAUTH_NOT_CONFIGURED' };
  }

  return new Promise((resolve) => {
    const authWindow = window.open(data.url, 'meta_oauth_popup', 'width=600,height=720');
    if (!authWindow) {
      resolve({ ok: false, error: 'POPUP_BLOCKED' });
      return;
    }

    let settled = false;
    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      clearInterval(closePoll);
      clearTimeout(timeoutId);
    };

    const finish = (result: { ok: boolean; error?: string }) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const onMessage = (event: MessageEvent) => {
      const origin = event.origin || '';
      if (
        origin !== window.location.origin &&
        !origin.endsWith('.run.app') &&
        !origin.includes('localhost')
      ) {
        return;
      }
      if (event.data?.type === 'META_OAUTH_SUCCESS') {
        finish({ ok: true });
      } else if (event.data?.type === 'META_OAUTH_ERROR') {
        finish({ ok: false, error: String(event.data.error || 'OAuth failed') });
      }
    };

    window.addEventListener('message', onMessage);

    const closePoll = setInterval(() => {
      if (authWindow.closed) {
        finish({ ok: false, error: 'CANCELED' });
      }
    }, 500);

    const timeoutId = setTimeout(() => {
      finish({ ok: false, error: 'TIMEOUT' });
    }, 180_000);
  });
}

export async function selectMetaTargetsApi(
  selectedPageId?: string,
  selectedIgId?: string
): Promise<void> {
  if (isNative()) return;
  await apiFetch('/api/auth/meta/select', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ selectedPageId, selectedIgId }),
  });
}

export async function disconnectMetaAuthApi(): Promise<void> {
  if (isNative()) return;
  await apiFetch('/api/auth/meta/disconnect', {
    method: 'POST',
  });
}

export async function publishFacebookApi(
  payload: FacebookPublishPayload
): Promise<{ ok: boolean; postId?: string; postUrl?: string; error?: string }> {
  const res = await apiFetch('/api/social/publish/facebook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    postId?: string;
    postUrl?: string;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || 'Publish failed' };
  }
  return { ok: true, postId: data.postId, postUrl: data.postUrl };
}

export async function publishInstagramApi(
  payload: InstagramPublishPayload
): Promise<{ ok: boolean; mediaId?: string; permalink?: string; error?: string }> {
  const res = await apiFetch('/api/social/publish/instagram', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    mediaId?: string;
    permalink?: string;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || 'Publish failed' };
  }
  return { ok: true, mediaId: data.mediaId, permalink: data.permalink };
}

export async function fetchExchangeRatesApi(): Promise<Record<string, number>> {
  if (isNative()) {
    return getExchangeRates();
  }
  try {
    const res = await apiFetch('/api/exchange-rates');
    if (!res.ok) return getExchangeRates();
    const data = (await res.json()) as { rates?: Record<string, number> };
    if (data.rates) {
      setExchangeRates(data.rates);
    }
  } catch {
    // keep cached/default rates
  }
  return getExchangeRates();
}

export async function fetchCustomersApi(
  query: string,
  category?: string
): Promise<{ customers: Customer[]; summary: CustomerSummary }> {
  if (isNative()) {
    return localListCustomers(query, category);
  }
  try {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (category && category !== 'all') params.set('category', category);
    const res = await apiFetch(`/api/customers?${params.toString()}`);
    if (isAuthStatusError(res)) throw new Error('AUTH_REQUIRED');
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as { customers: Customer[]; summary: CustomerSummary };
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') throw err;
    return localListCustomers(query, category);
  }
}

export async function saveCustomerApi(
  payload: CustomerPayload,
  editingId?: string
): Promise<Customer> {
  if (isNative()) {
    return editingId ? localUpdateCustomer(editingId, payload) : localCreateCustomer(payload);
  }
  const url = editingId ? `/api/customers/${editingId}` : '/api/customers';
  const method = editingId ? 'PUT' : 'POST';
  const res = await apiFetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Customer save failed');
  const data = (await res.json()) as { customer: Customer };
  return data.customer;
}

export async function deleteCustomerApi(customerId: string): Promise<void> {
  if (isNative()) {
    await localDeleteCustomer(customerId);
    return;
  }
  const res = await apiFetch(`/api/customers/${customerId}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'Customer delete failed');
}

export async function saveCustomerPurchaseApi(
  customerId: string,
  payload: CustomerPurchasePayload,
  editingPurchaseId?: string
): Promise<Customer> {
  if (isNative()) {
    return editingPurchaseId
      ? localUpdatePurchase(customerId, editingPurchaseId, payload)
      : localAddPurchase(customerId, payload);
  }
  const url = editingPurchaseId
    ? `/api/customers/${customerId}/purchases/${editingPurchaseId}`
    : `/api/customers/${customerId}/purchases`;
  const method = editingPurchaseId ? 'PUT' : 'POST';
  const res = await apiFetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Purchase save failed');
  const data = (await res.json()) as { customer: Customer };
  return data.customer;
}

export async function deleteCustomerPurchaseApi(
  customerId: string,
  purchaseId: string
): Promise<Customer> {
  if (isNative()) {
    return localDeletePurchase(customerId, purchaseId);
  }
  const res = await apiFetch(`/api/customers/${customerId}/purchases/${purchaseId}`, {
    method: 'DELETE',
  });
  await throwIfHttpError(res, 'Purchase delete failed');
  const data = (await res.json()) as { customer: Customer };
  return data.customer;
}

export async function saveCustomerCreditTransactionApi(
  customerId: string,
  payload: CustomerCreditTransactionPayload
): Promise<Customer> {
  if (isNative()) {
    return localAddCustomerCreditTransaction(customerId, payload);
  }
  const res = await apiFetch(`/api/customers/${customerId}/credit-transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Credit transaction save failed');
  const data = (await res.json()) as { customer: Customer };
  return data.customer;
}

export async function deleteCustomerCreditTransactionApi(
  customerId: string,
  txId: string
): Promise<Customer> {
  if (isNative()) {
    return localDeleteCustomerCreditTransaction(customerId, txId);
  }
  const res = await apiFetch(`/api/customers/${customerId}/credit-transactions/${txId}`, {
    method: 'DELETE',
  });
  await throwIfHttpError(res, 'Credit transaction delete failed');
  const data = (await res.json()) as { customer: Customer };
  return data.customer;
}

export async function saveCustomerGalleryImagesApi(
  customerId: string,
  items: CustomerGalleryPayload[],
  customerSnapshot?: Partial<Customer>
): Promise<{ customer: Customer; addedCount: number }> {
  if (isNative()) {
    const customer = await localAddCustomerGalleryImages(customerId, items);
    return { customer, addedCount: items.length };
  }
  const res = await apiFetch(`/api/customers/${customerId}/gallery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items, customerSnapshot }),
  });
  await throwIfHttpError(res, 'Gallery save failed');
  return (await res.json()) as { customer: Customer; addedCount: number };
}

export async function deleteCustomerGalleryImageApi(
  customerId: string,
  imageId: string
): Promise<Customer> {
  if (isNative()) {
    return localDeleteCustomerGalleryImage(customerId, imageId);
  }
  const res = await apiFetch(`/api/customers/${customerId}/gallery/${imageId}`, {
    method: 'DELETE',
  });
  await throwIfHttpError(res, 'Gallery delete failed');
  const data = (await res.json()) as { customer: Customer };
  return data.customer;
}

export async function lookupProductByQrApi(
  codeOrUrl: string,
  logScan = false
): Promise<ProductDigitalFile> {
  if (isNative()) {
    try {
      return await localGetProductDigitalFileByQr(codeOrUrl, logScan);
    } catch {
      const snap = buildDigitalFileFromQrSnapshot(codeOrUrl);
      if (snap) return snap;
      throw new Error('QR_NOT_FOUND');
    }
  }
  try {
    const params = new URLSearchParams({ code: codeOrUrl });
    if (logScan) params.set('logScan', '1');
    const res = await apiFetch(`/api/products/by-qr?${params.toString()}`);
    if (res.ok) {
      return (await res.json()) as ProductDigitalFile;
    }
  } catch {
    // fallback to local IndexedDB below
  }
  try {
    return await localGetProductDigitalFileByQr(codeOrUrl, logScan);
  } catch {
    const snap = buildDigitalFileFromQrSnapshot(codeOrUrl);
    if (snap) return snap;
    throw new Error('QR_NOT_FOUND');
  }
}

export async function fetchProductDigitalFileApi(
  productId: string,
  logScan = false
): Promise<ProductDigitalFile> {
  if (isNative()) {
    return localGetProductDigitalFile(productId, logScan);
  }
  const params = new URLSearchParams();
  if (logScan) params.set('logScan', '1');
  const res = await apiFetch(`/api/products/${productId}/digital-file?${params.toString()}`);
  if (!res.ok) {
    throw new Error('NOT_FOUND');
  }
  return (await res.json()) as ProductDigitalFile;
}

export async function fetchPosSalesApi(): Promise<{
  invoices: PosInvoice[];
  summary: PosSummary;
}> {
  if (isNative()) {
    return localListPosSales();
  }
  try {
    const res = await apiFetch('/api/pos/sales');
    if (isAuthStatusError(res)) throw new Error('AUTH_REQUIRED');
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as {
      invoices: PosInvoice[];
      summary: PosSummary;
    };
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') throw err;
    return localListPosSales();
  }
}

export async function createPosSaleApi(payload: PosSalePayload): Promise<{
  invoice: PosInvoice;
  digitalFile: ProductDigitalFile;
  summary: InventorySummary;
  nextBlSeq?: number;
}> {
  if (isNative()) {
    return localCreatePosSale(payload);
  }
  const res = await apiFetch('/api/pos/sales', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (res.status === 409) {
    throw new Error('OUT_OF_STOCK');
  }
  await throwIfHttpError(res, 'POS_SALE_FAILED');
  return (await res.json()) as {
    invoice: PosInvoice;
    digitalFile: ProductDigitalFile;
    summary: InventorySummary;
    nextBlSeq?: number;
  };
}

export async function setNextBlSequenceApi(
  nextSeqOrLabel: number | string
): Promise<{ nextBlSeq: number; blNumber: string }> {
  if (isNative()) {
    return localSetNextBlSequence(nextSeqOrLabel);
  }
  const res = await apiFetch('/api/pos/bl-sequence', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(
      typeof nextSeqOrLabel === 'number'
        ? { nextSeq: nextSeqOrLabel }
        : { blNumber: nextSeqOrLabel }
    ),
  });
  await throwIfHttpError(res, 'BL_SEQUENCE_FAILED');
  return (await res.json()) as { nextBlSeq: number; blNumber: string };
}

export async function convertBlToInvoiceApi(invoiceId: string): Promise<PosInvoice> {
  if (isNative()) {
    return localConvertBlToInvoice(invoiceId);
  }
  const res = await apiFetch(`/api/pos/sales/${invoiceId}/convert`, { method: 'POST' });
  await throwIfHttpError(res, 'Convert BL failed');
  const data = (await res.json()) as { invoice: PosInvoice };
  return data.invoice;
}

export async function deletePosSaleApi(invoiceId: string): Promise<void> {
  if (isNative()) {
    await localDeletePosSale(invoiceId);
    return;
  }
  const res = await apiFetch(`/api/pos/sales/${invoiceId}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'Delete invoice failed');
}

export async function markInvoicePrintedApi(invoiceId: string): Promise<PosInvoice> {
  if (isNative()) {
    return localMarkInvoicePrinted(invoiceId);
  }
  try {
    const res = await apiFetch(`/api/pos/sales/${invoiceId}/print`, { method: 'POST' });
    if (!res.ok) throw new Error('HTTP error');
    const data = (await res.json()) as { invoice: PosInvoice };
    return data.invoice;
  } catch {
    return localMarkInvoicePrinted(invoiceId);
  }
}

// Warehouses API
export async function fetchWarehousesApi(): Promise<{ warehouses: Warehouse[] }> {
  if (isNative()) {
    return localListWarehouses();
  }
  try {
    const res = await apiFetch('/api/warehouses');
    if (isAuthStatusError(res)) throw new Error('AUTH_REQUIRED');
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as { warehouses: Warehouse[] };
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') throw err;
    return localListWarehouses();
  }
}

export async function saveWarehouseApi(
  payload: WarehousePayload,
  editingId?: string
): Promise<Warehouse> {
  if (isNative()) {
    return editingId ? localUpdateWarehouse(editingId, payload) : localCreateWarehouse(payload);
  }
  const url = editingId ? `/api/warehouses/${editingId}` : '/api/warehouses';
  const method = editingId ? 'PUT' : 'POST';
  const res = await apiFetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Warehouse save failed');
  const data = (await res.json()) as { warehouse: Warehouse };
  return data.warehouse;
}

export async function deleteWarehouseApi(warehouseId: string): Promise<void> {
  if (isNative()) {
    await localDeleteWarehouse(warehouseId);
    return;
  }
  const res = await apiFetch(`/api/warehouses/${warehouseId}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'Warehouse delete failed');
}

// Suppliers API
export async function fetchSuppliersApi(
  query: string,
  category?: string
): Promise<{ suppliers: Supplier[]; summary: SupplierSummary }> {
  if (isNative()) {
    return localListSuppliers(query, category);
  }
  try {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (category && category !== 'all') params.set('category', category);
    const res = await apiFetch(`/api/suppliers?${params.toString()}`);
    if (isAuthStatusError(res)) throw new Error('AUTH_REQUIRED');
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as { suppliers: Supplier[]; summary: SupplierSummary };
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') throw err;
    return localListSuppliers(query, category);
  }
}

export async function saveSupplierApi(
  payload: SupplierPayload,
  editingId?: string
): Promise<Supplier> {
  if (isNative()) {
    return editingId ? localUpdateSupplier(editingId, payload) : localCreateSupplier(payload);
  }
  const url = editingId ? `/api/suppliers/${editingId}` : '/api/suppliers';
  const method = editingId ? 'PUT' : 'POST';
  const res = await apiFetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Supplier save failed');
  const data = (await res.json()) as { supplier: Supplier };
  return data.supplier;
}

export async function deleteSupplierApi(supplierId: string): Promise<void> {
  if (isNative()) {
    await localDeleteSupplier(supplierId);
    return;
  }
  const res = await apiFetch(`/api/suppliers/${supplierId}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'Supplier delete failed');
}

export async function saveSupplierPurchaseApi(
  supplierId: string,
  payload: SupplierPurchasePayload,
  editingPurchaseId?: string
): Promise<Supplier> {
  if (isNative()) {
    return editingPurchaseId
      ? localUpdateSupplierPurchase(supplierId, editingPurchaseId, payload)
      : localAddSupplierPurchase(supplierId, payload);
  }
  const url = editingPurchaseId
    ? `/api/suppliers/${supplierId}/purchases/${editingPurchaseId}`
    : `/api/suppliers/${supplierId}/purchases`;
  const method = editingPurchaseId ? 'PUT' : 'POST';
  const res = await apiFetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Supplier purchase save failed');
  const data = (await res.json()) as { supplier: Supplier };
  return data.supplier;
}

export async function deleteSupplierPurchaseApi(
  supplierId: string,
  purchaseId: string
): Promise<Supplier> {
  if (isNative()) {
    return localDeleteSupplierPurchase(supplierId, purchaseId);
  }
  const res = await apiFetch(`/api/suppliers/${supplierId}/purchases/${purchaseId}`, {
    method: 'DELETE',
  });
  await throwIfHttpError(res, 'Supplier purchase delete failed');
  const data = (await res.json()) as { supplier: Supplier };
  return data.supplier;
}

export async function saveSupplierGalleryImagesApi(
  supplierId: string,
  items: SupplierGalleryPayload[]
): Promise<{ supplier: Supplier; addedCount: number }> {
  if (isNative()) {
    const supplier = await localAddSupplierGalleryImages(supplierId, items);
    return { supplier, addedCount: items.length };
  }
  const res = await apiFetch(`/api/suppliers/${supplierId}/gallery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  });
  await throwIfHttpError(res, 'Supplier gallery save failed');
  return (await res.json()) as { supplier: Supplier; addedCount: number };
}

export async function deleteSupplierGalleryImageApi(
  supplierId: string,
  imageId: string
): Promise<Supplier> {
  if (isNative()) {
    return localDeleteSupplierGalleryImage(supplierId, imageId);
  }
  const res = await apiFetch(`/api/suppliers/${supplierId}/gallery/${imageId}`, {
    method: 'DELETE',
  });
  await throwIfHttpError(res, 'Supplier gallery delete failed');
  const data = (await res.json()) as { supplier: Supplier };
  return data.supplier;
}

// Inventory Adjustments API
export async function fetchAdjustmentsApi(): Promise<{ adjustments: InventoryAdjustment[] }> {
  if (isNative()) {
    return localListAdjustments();
  }
  try {
    const res = await apiFetch('/api/adjustments');
    if (isAuthStatusError(res)) throw new Error('AUTH_REQUIRED');
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as { adjustments: InventoryAdjustment[] };
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') throw err;
    return localListAdjustments();
  }
}

export async function createAdjustmentApi(
  payload: InventoryAdjustmentPayload
): Promise<{ adjustment: InventoryAdjustment; summary: InventorySummary }> {
  if (isNative()) {
    return localCreateAdjustment(payload);
  }
  const res = await apiFetch('/api/adjustments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Adjustment failed');
  return (await res.json()) as { adjustment: InventoryAdjustment; summary: InventorySummary };
}

export async function deleteAdjustmentApi(adjustmentId: string): Promise<void> {
  if (isNative()) {
    await localDeleteAdjustment(adjustmentId);
    return;
  }
  const res = await apiFetch(`/api/adjustments/${adjustmentId}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'Adjustment delete failed');
}

// Payment Instruments Portfolio API (Checks, Bills of Exchange, Cards)
export async function fetchPaymentInstrumentsApi(): Promise<{
  instruments: PaymentInstrument[];
  summary: PaymentPortfolioSummary;
}> {
  if (isNative()) {
    return localListPaymentInstruments();
  }
  try {
    const res = await apiFetch('/api/payment-instruments');
    if (isAuthStatusError(res)) throw new Error('AUTH_REQUIRED');
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as {
      instruments: PaymentInstrument[];
      summary: PaymentPortfolioSummary;
    };
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') throw err;
    return localListPaymentInstruments();
  }
}

export async function createPaymentInstrumentApi(
  payload: PaymentInstrumentPayload
): Promise<{ instrument: PaymentInstrument; summary: PaymentPortfolioSummary }> {
  if (isNative()) {
    return localCreatePaymentInstrument(payload);
  }
  const res = await apiFetch('/api/payment-instruments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Create payment instrument failed');
  return (await res.json()) as {
    instrument: PaymentInstrument;
    summary: PaymentPortfolioSummary;
  };
}

export async function updatePaymentInstrumentApi(
  id: string,
  payload: Partial<PaymentInstrumentPayload>
): Promise<{ instrument: PaymentInstrument; summary: PaymentPortfolioSummary }> {
  if (isNative()) {
    return localUpdatePaymentInstrument(id, payload);
  }
  const res = await apiFetch(`/api/payment-instruments/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Update payment instrument failed');
  return (await res.json()) as {
    instrument: PaymentInstrument;
    summary: PaymentPortfolioSummary;
  };
}

export async function deletePaymentInstrumentApi(
  id: string
): Promise<{ summary: PaymentPortfolioSummary }> {
  if (isNative()) {
    return localDeletePaymentInstrument(id);
  }
  const res = await apiFetch(`/api/payment-instruments/${id}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'Delete payment instrument failed');
  return (await res.json()) as { summary: PaymentPortfolioSummary };
}

export async function exportFullBackupZipApi(options?: {
  lang?: Language;
  theme?: 'light' | 'dark';
  isAuto?: boolean;
}): Promise<{ blob: Blob; filename: string; settings?: ShopSettings }> {
  if (isNative()) {
    return localExportFullBackupZip(options);
  }
  try {
    const params = new URLSearchParams();
    if (options?.lang) params.set('lang', options.lang);
    if (options?.theme) params.set('theme', options.theme);
    if (options?.isAuto) params.set('auto', '1');
    const res = await apiFetch(`/api/backup/export-zip?${params.toString()}`, {
      cache: 'no-store',
    });
    if (isAuthStatusError(res)) throw new Error('AUTH_REQUIRED');
    if (!res.ok) throw new Error('Backup export failed');
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (bytes.byteLength < 22 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
      throw new Error('Invalid ZIP payload');
    }
    const disposition = res.headers.get('content-disposition') || '';
    const match = /filename="?([^";\n]+)"?/i.exec(disposition);
    const filename =
      match?.[1] ||
      `sauvegarde-gestion-antiquites-${new Date().toISOString().slice(0, 10)}.zip`;
    return {
      blob: new Blob([buf], { type: 'application/zip' }),
      filename,
    };
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') throw err;
    return localExportFullBackupZip(options);
  }
}

async function uploadBackupZipInChunks(fileBytes: ArrayBuffer): Promise<globalThis.Response> {
  const initRes = await apiFetch('/api/backup/restore-zip-init', { method: 'POST' });
  if (!initRes.ok) {
    throw new Error(initRes.status === 403 ? 'ADMIN_REQUIRED' : 'BACKUP_RESTORE_FAILED');
  }
  const { uploadId } = (await initRes.json()) as { uploadId: string };
  const chunkSize = 3 * 1024 * 1024;
  const total = fileBytes.byteLength;
  for (let offset = 0; offset < total; offset += chunkSize) {
    const slice = fileBytes.slice(offset, Math.min(offset + chunkSize, total));
    const chunkRes = await apiFetch('/api/backup/restore-zip-chunk', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'x-upload-id': uploadId,
      },
      body: slice,
    });
    if (!chunkRes.ok) {
      throw new Error('BACKUP_RESTORE_FAILED');
    }
  }
  return apiFetch('/api/backup/restore-zip-commit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uploadId }),
  });
}

export async function restoreFullBackupZipApi(fileBytes: ArrayBuffer): Promise<{
  ok: true;
  manifest: AppFullBackupManifest;
  settings: ShopSettings;
  uiPreferences?: { lang?: Language; theme?: 'light' | 'dark' };
}> {
  if (isNative()) {
    return localRestoreFullBackupZip(fileBytes);
  }
  let res: globalThis.Response;
  try {
    if (fileBytes.byteLength > 4 * 1024 * 1024) {
      res = await uploadBackupZipInChunks(fileBytes);
    } else {
      res = await apiFetch('/api/backup/restore-zip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/zip',
        },
        body: fileBytes,
      });
      if (res.status === 413) {
        res = await uploadBackupZipInChunks(fileBytes);
      }
    }
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message === 'BACKUP_RESTORE_FAILED' || err.message === 'ADMIN_REQUIRED')
    ) {
      throw err;
    }
    return localRestoreFullBackupZip(fileBytes);
  }

  if (res.status === 400) {
    throw new Error('INVALID_BACKUP_ARCHIVE');
  }
  if (res.status === 403 || res.status === 401) {
    throw new Error('ADMIN_REQUIRED');
  }
  if (!res.ok) {
    throw new Error('BACKUP_RESTORE_FAILED');
  }
  const data = (await res.json()) as {
    ok: true;
    manifest: AppFullBackupManifest;
    settings: ShopSettings;
    uiPreferences?: { lang?: Language; theme?: 'light' | 'dark' };
  };
  try {
    await localRestoreFullBackupZip(fileBytes);
  } catch {
    // IndexedDB mirror is best-effort when online
  }
  return data;
}

// --- Purchase Orders (BC) ---
export async function fetchPurchaseOrdersApi(): Promise<{ purchaseOrders: PurchaseOrder[] }> {
  if (isNative()) return localListPurchaseOrders();
  try {
    const res = await apiFetch('/api/purchase-orders');
    if (isAuthStatusError(res)) throw new Error('AUTH_REQUIRED');
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as { purchaseOrders: PurchaseOrder[] };
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') throw err;
    return localListPurchaseOrders();
  }
}

export async function createPurchaseOrderApi(
  payload: PurchaseOrderPayload
): Promise<{ purchaseOrder: PurchaseOrder }> {
  if (isNative()) return localCreatePurchaseOrder(payload);
  const res = await apiFetch('/api/purchase-orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Purchase order creation failed');
  return (await res.json()) as { purchaseOrder: PurchaseOrder };
}

export async function deletePurchaseOrderApi(id: string): Promise<void> {
  if (isNative()) {
    await localDeletePurchaseOrder(id);
    return;
  }
  const res = await apiFetch(`/api/purchase-orders/${id}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'Purchase order delete failed');
}

// --- Entry Slips (BE) ---
export async function fetchEntrySlipsApi(): Promise<{ entrySlips: EntrySlip[] }> {
  if (isNative()) return localListEntrySlips();
  try {
    const res = await apiFetch('/api/entry-slips');
    if (isAuthStatusError(res)) throw new Error('AUTH_REQUIRED');
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as { entrySlips: EntrySlip[] };
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') throw err;
    return localListEntrySlips();
  }
}

export async function createEntrySlipApi(
  payload: EntrySlipPayload
): Promise<{ entrySlip: EntrySlip }> {
  if (isNative()) return localCreateEntrySlip(payload);
  const res = await apiFetch('/api/entry-slips', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Entry slip creation failed');
  return (await res.json()) as { entrySlip: EntrySlip };
}

export async function deleteEntrySlipApi(id: string): Promise<void> {
  if (isNative()) {
    await localDeleteEntrySlip(id);
    return;
  }
  const res = await apiFetch(`/api/entry-slips/${id}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'Entry slip delete failed');
}

// --- Exit Slips (BS) ---
export async function fetchExitSlipsApi(): Promise<{ exitSlips: ExitSlip[] }> {
  if (isNative()) return localListExitSlips();
  try {
    const res = await apiFetch('/api/exit-slips');
    if (isAuthStatusError(res)) throw new Error('AUTH_REQUIRED');
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as { exitSlips: ExitSlip[] };
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') throw err;
    return localListExitSlips();
  }
}

export async function createExitSlipApi(
  payload: ExitSlipPayload
): Promise<{ exitSlip: ExitSlip; summary: InventorySummary }> {
  if (isNative()) return localCreateExitSlip(payload);
  const res = await apiFetch('/api/exit-slips', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (res.status === 409) throw new Error('OUT_OF_STOCK');
  await throwIfHttpError(res, 'Exit slip creation failed');
  return (await res.json()) as { exitSlip: ExitSlip; summary: InventorySummary };
}

export async function deleteExitSlipApi(id: string): Promise<void> {
  if (isNative()) {
    await localDeleteExitSlip(id);
    return;
  }
  const res = await apiFetch(`/api/exit-slips/${id}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'Exit slip delete failed');
}

// --- Cash Vouchers (BCSS) ---
export async function fetchCashVouchersApi(): Promise<{ cashVouchers: CashVoucher[] }> {
  if (isNative()) return localListCashVouchers();
  try {
    const res = await apiFetch('/api/cash-vouchers');
    if (isAuthStatusError(res)) throw new Error('AUTH_REQUIRED');
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as { cashVouchers: CashVoucher[] };
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') throw err;
    return localListCashVouchers();
  }
}

export async function createCashVoucherApi(
  payload: CashVoucherPayload
): Promise<{ cashVoucher: CashVoucher }> {
  if (isNative()) return localCreateCashVoucher(payload);
  const res = await apiFetch('/api/cash-vouchers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Cash voucher creation failed');
  return (await res.json()) as { cashVoucher: CashVoucher };
}

export async function deleteCashVoucherApi(id: string): Promise<void> {
  if (isNative()) {
    await localDeleteCashVoucher(id);
    return;
  }
  const res = await apiFetch(`/api/cash-vouchers/${id}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'Cash voucher delete failed');
}

// --- Credit Slips (BCRT) ---
export async function fetchCreditSlipsApi(): Promise<{ creditSlips: CreditSlip[] }> {
  if (isNative()) return localListCreditSlips();
  try {
    const res = await apiFetch('/api/credit-slips');
    if (isAuthStatusError(res)) throw new Error('AUTH_REQUIRED');
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as { creditSlips: CreditSlip[] };
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') throw err;
    return localListCreditSlips();
  }
}

export async function createCreditSlipApi(
  payload: CreditSlipPayload
): Promise<{ creditSlip: CreditSlip; summary: InventorySummary }> {
  if (isNative()) return localCreateCreditSlip(payload);
  const res = await apiFetch('/api/credit-slips', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (res.status === 409) throw new Error('OUT_OF_STOCK');
  if (res.status === 403) {
    await throwIfHttpError(res, 'CREDIT_NOT_AUTHORIZED');
  }
  await throwIfHttpError(res, 'Credit slip creation failed');
  return (await res.json()) as { creditSlip: CreditSlip; summary: InventorySummary };
}

export async function convertCreditSlipsToInvoiceApi(payload: {
  customerId: string;
  creditSlipIds?: string[];
  startDate?: string;
  endDate?: string;
  paymentMethod?: PurchasePaymentMethod;
  saleDate?: string;
  notes?: string;
}): Promise<{ invoice: PosInvoice; creditSlips: CreditSlip[] }> {
  if (isNative()) return localConvertCreditSlipsToInvoice(payload);
  const res = await apiFetch('/api/credit-slips/convert-to-invoice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Convert credit slips failed');
  return (await res.json()) as { invoice: PosInvoice; creditSlips: CreditSlip[] };
}

export async function deleteCreditSlipApi(id: string): Promise<void> {
  if (isNative()) {
    await localDeleteCreditSlip(id);
    return;
  }
  const res = await apiFetch(`/api/credit-slips/${id}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'Credit slip delete failed');
}

// --- Sales Quotes (Devis) ---
export async function fetchSalesQuotesApi(): Promise<{ salesQuotes: SalesQuote[] }> {
  if (isNative()) return localListSalesQuotes();
  try {
    const res = await apiFetch('/api/sales-quotes');
    if (isAuthStatusError(res)) throw new Error('AUTH_REQUIRED');
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as { salesQuotes: SalesQuote[] };
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') throw err;
    return localListSalesQuotes();
  }
}

export async function createSalesQuoteApi(
  payload: SalesQuotePayload
): Promise<{ salesQuote: SalesQuote }> {
  if (isNative()) return localCreateSalesQuote(payload);
  const res = await apiFetch('/api/sales-quotes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Sales quote creation failed');
  return (await res.json()) as { salesQuote: SalesQuote };
}

export async function deleteSalesQuoteApi(id: string): Promise<void> {
  if (isNative()) {
    await localDeleteSalesQuote(id);
    return;
  }
  const res = await apiFetch(`/api/sales-quotes/${id}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'Sales quote delete failed');
}

// --- Return Slips (BR, BRC, BAV) ---
export async function fetchReturnSlipsApi(): Promise<{ returnSlips: ReturnSlip[] }> {
  if (isNative()) return localListReturnSlips();
  try {
    const res = await apiFetch('/api/return-slips');
    if (isAuthStatusError(res)) throw new Error('AUTH_REQUIRED');
    if (!res.ok) throw new Error('HTTP error');
    return (await res.json()) as { returnSlips: ReturnSlip[] };
  } catch (err) {
    if (err instanceof Error && err.message === 'AUTH_REQUIRED') throw err;
    return localListReturnSlips();
  }
}

export async function createReturnSlipApi(
  payload: ReturnSlipPayload
): Promise<{ returnSlip: ReturnSlip; summary: InventorySummary }> {
  if (isNative()) return localCreateReturnSlip(payload);
  const res = await apiFetch('/api/return-slips', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Return slip creation failed');
  return (await res.json()) as { returnSlip: ReturnSlip; summary: InventorySummary };
}

export async function deleteReturnSlipApi(id: string): Promise<void> {
  if (isNative()) {
    await localDeleteReturnSlip(id);
    return;
  }
  const res = await apiFetch(`/api/return-slips/${id}`, { method: 'DELETE' });
  await throwIfHttpError(res, 'Return slip delete failed');
}

// --- Anti-Intrusion Security Shield ---

export async function fetchSecurityOverviewApi(): Promise<SecurityOverview> {
  if (isNative()) {
    return localGetSecurityOverview();
  }
  const res = await apiFetch('/api/security/overview', { cache: 'no-store' });
  await throwIfHttpError(res, 'SECURITY_FETCH_FAILED');
  return (await res.json()) as SecurityOverview;
}

export async function updateSecurityPolicyApi(
  policy: Partial<SecurityPolicy>
): Promise<{ ok: true; policy: SecurityPolicy }> {
  if (isNative()) {
    return localUpdateSecurityPolicy(policy);
  }
  const res = await apiFetch('/api/security/policy', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(policy),
  });
  await throwIfHttpError(res, 'SECURITY_POLICY_SAVE_FAILED');
  return (await res.json()) as { ok: true; policy: SecurityPolicy };
}

export async function clearSecurityLockoutsApi(key?: string): Promise<{ ok: true }> {
  if (isNative()) {
    return localClearSecurityLockouts();
  }
  const res = await apiFetch('/api/security/lockouts/clear', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(key ? { key } : { all: true }),
  });
  await throwIfHttpError(res, 'SECURITY_CLEAR_LOCKOUTS_FAILED');
  return (await res.json()) as { ok: true };
}

export async function revokeSecuritySessionsApi(payload: {
  sessionPrefix?: string;
  sessionIdPrefix?: string;
  all?: boolean;
  keepCurrent?: boolean;
}): Promise<{ ok: true; revoked: number; revokedCount?: number }> {
  if (isNative()) {
    return localRevokeSecuritySessions();
  }
  const res = await apiFetch('/api/security/sessions/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionIdPrefix: payload.sessionIdPrefix ?? payload.sessionPrefix,
      all: payload.all,
      keepCurrent: payload.keepCurrent,
    }),
  });
  await throwIfHttpError(res, 'SECURITY_REVOKE_FAILED');
  return (await res.json()) as { ok: true; revoked: number; revokedCount?: number };
}

export async function clearSecurityEventsApi(): Promise<{ ok: true }> {
  if (isNative()) {
    return localClearSecurityEvents();
  }
  const res = await apiFetch('/api/security/events', { method: 'DELETE' });
  await throwIfHttpError(res, 'SECURITY_CLEAR_EVENTS_FAILED');
  return (await res.json()) as { ok: true };
}

// --- Moroccan Accounting & Tax Module (PCGM / CGNC & DGI) ---

export async function fetchAccountingWorkspaceApi(sync = true): Promise<AccountingWorkspacePayload> {
  const res = await apiFetch(`/api/accounting/workspace?sync=${sync ? '1' : '0'}`, {
    cache: 'no-store',
  });
  await throwIfHttpError(res, 'Failed to load accounting workspace');
  return (await res.json()) as AccountingWorkspacePayload;
}

export async function syncAccountingApi(): Promise<AccountingWorkspacePayload> {
  const res = await apiFetch('/api/accounting/sync', { method: 'POST' });
  await throwIfHttpError(res, 'Failed to synchronize accounting entries');
  return (await res.json()) as AccountingWorkspacePayload;
}

export async function saveTaxSettingsApi(
  payload: Partial<MoroccanTaxSettings> & {
    storeName?: string;
    companyIce?: string;
    companyIf?: string;
    companyRc?: string;
    companyCnss?: string;
    companyAddress?: string;
  }
): Promise<{ workspace: AccountingWorkspacePayload; settings: ShopSettings }> {
  const res = await apiFetch('/api/accounting/tax-settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Failed to save tax settings');
  return (await res.json()) as { workspace: AccountingWorkspacePayload; settings: ShopSettings };
}

export async function createPcgmAccountApi(payload: PcgmAccountPayload): Promise<PcgmAccount[]> {
  const res = await apiFetch('/api/accounting/accounts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Failed to create PCGM account');
  const data = (await res.json()) as { accounts: PcgmAccount[] };
  return data.accounts;
}

export async function updatePcgmAccountApi(
  code: string,
  payload: Partial<PcgmAccountPayload>
): Promise<PcgmAccount[]> {
  const res = await apiFetch(`/api/accounting/accounts/${encodeURIComponent(code)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Failed to update PCGM account');
  const data = (await res.json()) as { accounts: PcgmAccount[] };
  return data.accounts;
}

export async function deletePcgmAccountApi(code: string): Promise<PcgmAccount[]> {
  const res = await apiFetch(`/api/accounting/accounts/${encodeURIComponent(code)}`, {
    method: 'DELETE',
  });
  await throwIfHttpError(res, 'Failed to delete PCGM account');
  const data = (await res.json()) as { accounts: PcgmAccount[] };
  return data.accounts;
}

export async function createAccountingEntryApi(
  payload: AccountingEntryPayload
): Promise<AccountingWorkspacePayload> {
  const res = await apiFetch('/api/accounting/entries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Failed to create accounting entry');
  return (await res.json()) as AccountingWorkspacePayload;
}

export async function deleteAccountingEntryApi(id: string): Promise<AccountingWorkspacePayload> {
  const res = await apiFetch(`/api/accounting/entries/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await throwIfHttpError(res, 'Failed to delete accounting entry');
  return (await res.json()) as AccountingWorkspacePayload;
}

export async function lettrageLinesApi(
  lineIds: string[],
  action: 'letter' | 'unletter' = 'letter'
): Promise<{ letterCode?: string; workspace: AccountingWorkspacePayload }> {
  const res = await apiFetch('/api/accounting/lettrage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lineIds, action }),
  });
  await throwIfHttpError(res, 'Failed to letter lines');
  const data = (await res.json()) as
    | { letterCode?: string; workspace?: AccountingWorkspacePayload }
    | AccountingWorkspacePayload;
  if ('workspace' in data && data.workspace) {
    return { letterCode: data.letterCode, workspace: data.workspace };
  }
  return { workspace: data as AccountingWorkspacePayload };
}

export async function declareVatPeriodApi(payload: {
  year: number;
  periodicity: 'monthly' | 'quarterly';
  periodIndex: number;
  status?: 'draft' | 'filed' | 'paid';
  postLiquidationOd?: boolean;
}): Promise<AccountingWorkspacePayload> {
  const res = await apiFetch('/api/accounting/vat/declare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await throwIfHttpError(res, 'Failed to save VAT declaration');
  return (await res.json()) as AccountingWorkspacePayload;
}

export async function deleteVatDeclarationApi(id: string): Promise<AccountingWorkspacePayload> {
  const res = await apiFetch(`/api/accounting/vat/declare/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await throwIfHttpError(res, 'Failed to delete VAT declaration');
  return (await res.json()) as AccountingWorkspacePayload;
}


