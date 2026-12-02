import type { AppSectionKey, UserPermissions } from '../types';

export const ALL_APP_SECTIONS: AppSectionKey[] = [
  'inventory',
  'addProduct',
  'caisse',
  'invoices',
  'portfolio',
  'qrScanner',
  'customers',
  'suppliers',
  'purchases',
  'adjustments',
  'warehouses',
  'accounting',
  'reports',
  'calculator',
  'settings',
];

export function createFullPermissions(): UserPermissions {
  return {
    visibleSections: {
      inventory: true,
      addProduct: true,
      caisse: true,
      invoices: true,
      portfolio: true,
      qrScanner: true,
      customers: true,
      suppliers: true,
      purchases: true,
      adjustments: true,
      warehouses: true,
      accounting: true,
      reports: true,
      calculator: true,
      settings: true,
    },
    canCreateSales: true,
    canConvertBl: true,
    canManageReturns: true,
    canManageCreditSlips: true,
    canManageQuotes: true,
    canManageCashVouchers: true,
    canManagePurchases: true,
    canManageExitSlips: true,
    canManageProducts: true,
    canDeleteRecords: true,
    canViewPurchasePrices: true,
    canSwitchBranch: true,
  };
}

export function createPresetPermissions(
  preset: 'admin' | 'seller' | 'cashier' | 'warehouse'
): UserPermissions {
  if (preset === 'admin') {
    return createFullPermissions();
  }
  if (preset === 'seller') {
    return {
      visibleSections: {
        inventory: true,
        addProduct: false,
        caisse: true,
        invoices: true,
        portfolio: true,
        qrScanner: true,
        customers: true,
        suppliers: false,
        purchases: false,
        adjustments: false,
        warehouses: false,
        accounting: false,
        reports: false,
        calculator: true,
        settings: false,
      },
      canCreateSales: true,
      canConvertBl: true,
      canManageReturns: true,
      canManageCreditSlips: true,
      canManageQuotes: true,
      canManageCashVouchers: false,
      canManagePurchases: false,
      canManageExitSlips: false,
      canManageProducts: false,
      canDeleteRecords: false,
      canViewPurchasePrices: false,
      canSwitchBranch: false,
    };
  }
  if (preset === 'cashier') {
    return {
      visibleSections: {
        inventory: true,
        addProduct: false,
        caisse: true,
        invoices: true,
        portfolio: true,
        qrScanner: true,
        customers: true,
        suppliers: false,
        purchases: false,
        adjustments: false,
        warehouses: false,
        accounting: false,
        reports: true,
        calculator: true,
        settings: false,
      },
      canCreateSales: true,
      canConvertBl: true,
      canManageReturns: true,
      canManageCreditSlips: true,
      canManageQuotes: true,
      canManageCashVouchers: true,
      canManagePurchases: false,
      canManageExitSlips: false,
      canManageProducts: false,
      canDeleteRecords: false,
      canViewPurchasePrices: false,
      canSwitchBranch: false,
    };
  }
  // warehouse
  return {
    visibleSections: {
      inventory: true,
      addProduct: true,
      caisse: false,
      invoices: false,
      portfolio: false,
      qrScanner: true,
      customers: false,
      suppliers: true,
      purchases: true,
      adjustments: true,
      warehouses: true,
      accounting: false,
      reports: false,
      calculator: true,
      settings: false,
    },
    canCreateSales: false,
    canConvertBl: false,
    canManageReturns: false,
    canManageCreditSlips: false,
    canManageQuotes: false,
    canManageCashVouchers: false,
    canManagePurchases: true,
    canManageExitSlips: true,
    canManageProducts: true,
    canDeleteRecords: false,
    canViewPurchasePrices: true,
    canSwitchBranch: false,
  };
}

export function normalizeUserPermissions(raw: unknown, isAdmin = false): UserPermissions {
  if (isAdmin) {
    return createFullPermissions();
  }
  const base = createFullPermissions();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const rawVis =
    obj.visibleSections && typeof obj.visibleSections === 'object'
      ? (obj.visibleSections as Record<string, unknown>)
      : {};
  for (const key of ALL_APP_SECTIONS) {
    if (typeof rawVis[key] === 'boolean') {
      base.visibleSections[key] = rawVis[key] as boolean;
    }
  }
  base.canCreateSales = typeof obj.canCreateSales === 'boolean' ? obj.canCreateSales : true;
  base.canConvertBl = typeof obj.canConvertBl === 'boolean' ? obj.canConvertBl : true;
  base.canManageReturns = typeof obj.canManageReturns === 'boolean' ? obj.canManageReturns : true;
  base.canManageCreditSlips =
    typeof obj.canManageCreditSlips === 'boolean' ? obj.canManageCreditSlips : true;
  base.canManageQuotes = typeof obj.canManageQuotes === 'boolean' ? obj.canManageQuotes : true;
  base.canManageCashVouchers =
    typeof obj.canManageCashVouchers === 'boolean' ? obj.canManageCashVouchers : true;
  base.canManagePurchases =
    typeof obj.canManagePurchases === 'boolean' ? obj.canManagePurchases : true;
  base.canManageExitSlips =
    typeof obj.canManageExitSlips === 'boolean' ? obj.canManageExitSlips : true;
  base.canManageProducts =
    typeof obj.canManageProducts === 'boolean' ? obj.canManageProducts : true;
  base.canDeleteRecords = typeof obj.canDeleteRecords === 'boolean' ? obj.canDeleteRecords : false;
  base.canViewPurchasePrices =
    typeof obj.canViewPurchasePrices === 'boolean' ? obj.canViewPurchasePrices : true;
  base.canSwitchBranch = typeof obj.canSwitchBranch === 'boolean' ? obj.canSwitchBranch : false;
  return base;
}
