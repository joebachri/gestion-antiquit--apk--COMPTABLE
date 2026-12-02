export type Language = 'fr' | 'ar';

export interface ProductPhoto {
  id: string;
  productId: string;
  photoCode: string;
  imageData: string;
  sortOrder: number;
  createdAt: string;
}

export interface Product {
  id: string;
  code: string;
  qrToken?: string;
  name: string;
  nameFr?: string;
  nameAr?: string;
  description: string;
  descriptionFr?: string;
  descriptionAr?: string;
  category?: string;
  categoryFr?: string;
  categoryAr?: string;
  color?: string;
  colorFr?: string;
  colorAr?: string;
  warehouseId?: string;
  warehouseName?: string;
  supplierId?: string;
  supplier?: string;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  thicknessCm: number;
  piecesCount: number;
  quantity: number;
  referencePrice: number;
  expenses: number;
  sellingPrice: number;
  addedDate: string;
  createdAt: string;
  updatedAt: string;
  createdByUserId?: string;
  createdByUserName?: string;
  branchId?: string;
  branchName?: string;
  photos: ProductPhoto[];
}

export interface InventorySummary {
  totalReferences: number;
  totalUnits: number;
  totalSellingValue: number;
  totalReferenceCost: number;
}

export type PrinterMode = 'pdf_system' | 'thermal_bt' | 'browser';
export type PrinterPaperFormat = 'a4' | 'label_50x30' | 'label_40x30' | 'roll_58' | 'roll_80';

export interface SavedPrinterProfile {
  id: string;
  name: string;
  mode: PrinterMode;
  paper: PrinterPaperFormat;
  isBluetooth?: boolean;
}

export type BarcodeScannerMode = 'hybrid' | 'hid_keyboard' | 'usb_serial' | 'camera_only';
export type BarcodeScannerSuffix = 'enter' | 'tab' | 'none';

export interface ShopSettings {
  customLogo: string;
  storeName?: string;
  currency: string;
  facebookHandle?: string;
  instagramHandle?: string;
  whatsappPhone?: string;
  companyAddress?: string;
  companyMobile?: string;
  companyPhone?: string;
  companyWebsite?: string;
  companyRc?: string;
  companyIce?: string;
  companyIf?: string;
  companyCnss?: string;
  companyPatente?: string;
  companyLegalForm?: string;
  printerMode?: PrinterMode;
  printerPaper?: PrinterPaperFormat;
  printerName?: string;
  printerLinked?: boolean;
  savedPrinters?: SavedPrinterProfile[];
  activePrinterId?: string;
  publicAppUrl?: string;
  autoBackupEnabled?: boolean;
  autoBackupTime?: string;
  lastAutoBackupAt?: string;
  scannerEnabled?: boolean;
  scannerMode?: BarcodeScannerMode;
  scannerDeviceName?: string;
  scannerSuffixKey?: BarcodeScannerSuffix;
  scannerAzertyFix?: boolean;
  scannerInterKeyMs?: number;
  scannerMinLength?: number;
  scannerPrefixStrip?: string;
  scannerSuffixStrip?: string;
  scannerSoundBeep?: boolean;
  scannerContinuousScan?: boolean;
  scannerSerialBaudRate?: number;
  adminConfigured?: boolean;
  adminRecoveryQuestion?: string;
}

export interface ProductPayload {
  code?: string;
  name: string;
  nameFr?: string;
  nameAr?: string;
  description: string;
  descriptionFr?: string;
  descriptionAr?: string;
  category?: string;
  categoryFr?: string;
  categoryAr?: string;
  color?: string;
  colorFr?: string;
  colorAr?: string;
  warehouseId?: string;
  warehouseName?: string;
  supplierId?: string;
  supplier?: string;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  thicknessCm: number;
  piecesCount: number;
  quantity: number;
  referencePrice: number;
  expenses: number;
  sellingPrice: number;
  addedDate: string;
  photos: Array<{ id?: string; imageData: string }>;
  regenerateCode?: boolean;
  entryBeNumber?: string;
  entryBcNumber?: string;
  entryDevisNumber?: string;
  entryDate?: string;
  createEntrySlip?: boolean;
  printEntrySlip?: boolean;
}

export type ExcelImportMode = 'skip' | 'update';

export interface ExcelImportResult {
  addedCount: number;
  updatedCount: number;
  skippedCount: number;
  products: Product[];
  summary: InventorySummary;
}

export type ProductHistoryEventType =
  | 'created'
  | 'updated'
  | 'qr_scanned'
  | 'sold'
  | 'restocked'
  | 'invoice_created'
  | 'adjusted'
  | 'transferred';

export interface ProductHistoryEvent {
  id: string;
  productId: string;
  eventType: ProductHistoryEventType;
  summary: string;
  details: string;
  quantityDelta: number;
  quantityAfter: number;
  createdAt: string;
  createdByUserId?: string;
  createdByUserName?: string;
  branchId?: string;
  branchName?: string;
}

export type PosDocumentType = 'bl' | 'facture';

export interface PosPaymentSplit {
  method: Exclude<PurchasePaymentMethod, 'mixed'>;
  amount: number;
}

export interface PosSummary {
  totalInvoices: number;
  totalFormalInvoices: number;
  totalBlCount: number;
  todayBlCount: number;
  totalUnitsSold: number;
  totalRevenueMad: number;
  totalProfitMad: number;
  nextBlSeq: number;
}

export interface PosInvoiceItem {
  productId: string;
  productCode: string;
  productName: string;
  category?: string;
  color?: string;
  warehouseId?: string;
  warehouseName?: string;
  supplier?: string;
  quantity: number;
  unitPrice: number;
  discountPercent?: number;
  totalPrice: number;
  purchasePrice: number;
}

export interface PosInvoice {
  id: string;
  invoiceNumber: string;
  documentType?: PosDocumentType;
  blNumber?: string;
  productId: string;
  productCode: string;
  productName: string;
  category?: string;
  warehouseId?: string;
  warehouseName?: string;
  items?: PosInvoiceItem[];
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  purchasePrice: number;
  paymentMethod: PurchasePaymentMethod;
  paymentBreakdown?: PosPaymentSplit[];
  saleDate: string;
  notes: string;
  printCount?: number;
  convertedCreditSlipIds?: string[];
  createdAt: string;
  createdByUserId?: string;
  createdByUserName?: string;
  branchId?: string;
  branchName?: string;
}

export interface PosSaleItemPayload {
  productId: string;
  quantity: number;
  unitPrice: number;
  discountPercent?: number;
}

export interface PosSalePayload {
  productId?: string;
  quantity?: number;
  unitPrice?: number;
  items?: PosSaleItemPayload[];
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  paymentMethod?: PurchasePaymentMethod;
  paymentBreakdown?: PosPaymentSplit[];
  paymentInstruments?: PosSaleInstrumentInput[];
  documentType?: PosDocumentType;
  blNumber?: string;
  saleDate?: string;
  notes?: string;
  source?: 'qr_scan' | 'pos_manual';
}

export interface ProductDigitalFile {
  product: Product;
  invoices: PosInvoice[];
  history: ProductHistoryEvent[];
  salesStats: {
    totalUnitsSold: number;
    totalRevenueMad: number;
    totalInvoices: number;
    lastSaleDate: string;
  };
}

export interface MetaIgAccount {
  id: string;
  username: string;
  name?: string;
  profilePictureUrl?: string;
}

export interface MetaPageAccount {
  id: string;
  name: string;
  pictureUrl?: string;
  igAccount?: MetaIgAccount;
}

export interface MetaAuthStatus {
  configured: boolean;
  callbackUrl: string;
  connected: boolean;
  userName?: string;
  userPicture?: string;
  pages: MetaPageAccount[];
  selectedPageId?: string;
  selectedIgId?: string;
}

export interface FacebookPublishPayload {
  message: string;
  mediaDataUrl?: string;
  mediaType?: 'image' | 'video' | 'none';
  pageId?: string;
}

export interface InstagramPublishPayload {
  caption: string;
  mediaDataUrl: string;
  publishMode: 'post' | 'reel';
  shareToFeed?: boolean;
  location?: string;
  igAccountId?: string;
}

export type CustomerCategory = 'seller' | 'hobbyist' | 'regular' | 'other';

export type PurchasePaymentMethod =
  | 'cash'
  | 'transfer'
  | 'check'
  | 'bill_of_exchange'
  | 'card'
  | 'credit'
  | 'mixed'
  | 'other';

export type PaymentInstrumentType = 'check' | 'bill_of_exchange' | 'card';

export type PaymentInstrumentStatus =
  | 'pending'
  | 'deposited'
  | 'collected'
  | 'bounced'
  | 'cancelled';

export interface PosSaleInstrumentInput {
  instrumentType: PaymentInstrumentType;
  holderName: string;
  customerPhone?: string;
  bankName: string;
  instrumentNumber: string;
  amount: number;
  blNumber?: string;
  receiptDate: string;
  dueDate: string;
  notes?: string;
}

export interface PaymentInstrument {
  id: string;
  instrumentType: PaymentInstrumentType;
  invoiceId: string;
  invoiceNumber: string;
  blNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  holderName: string;
  bankName: string;
  instrumentNumber: string;
  amount: number;
  receiptDate: string;
  dueDate: string;
  status: PaymentInstrumentStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
  createdByUserId?: string;
  createdByUserName?: string;
  branchId?: string;
  branchName?: string;
}

export interface PaymentInstrumentPayload {
  instrumentType: PaymentInstrumentType;
  invoiceId?: string;
  invoiceNumber?: string;
  blNumber?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  holderName: string;
  bankName: string;
  instrumentNumber: string;
  amount: number;
  receiptDate: string;
  dueDate: string;
  status?: PaymentInstrumentStatus;
  notes?: string;
}

export interface PaymentPortfolioSummary {
  totalCount: number;
  pendingCount: number;
  pendingAmountMad: number;
  dueSoonCount: number;
  dueSoonAmountMad: number;
  collectedCount: number;
  collectedAmountMad: number;
  bouncedCount: number;
  bouncedAmountMad: number;
}

export type CustomerImageSource = 'facebook' | 'instagram' | 'website' | 'upload';

export interface CustomerGalleryImage {
  id: string;
  customerId: string;
  title: string;
  source: CustomerImageSource;
  sourceUrl: string;
  imageData: string;
  createdAt: string;
}

export interface CustomerGalleryPayload {
  title?: string;
  source: CustomerImageSource;
  sourceUrl?: string;
  imageData?: string;
  imageUrl?: string;
}

export type CustomerCreditTransactionType = 'loan' | 'repayment';

export interface CustomerCreditTransaction {
  id: string;
  customerId: string;
  txType: CustomerCreditTransactionType;
  amount: number;
  txDate: string;
  paymentMethod: PurchasePaymentMethod;
  reference: string;
  notes: string;
  createdAt: string;
}

export interface CustomerCreditTransactionPayload {
  txType: CustomerCreditTransactionType;
  amount: number;
  txDate?: string;
  paymentMethod?: PurchasePaymentMethod;
  reference?: string;
  notes?: string;
}

export interface CustomerPurchase {
  id: string;
  customerId: string;
  productId?: string;
  productCode: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  creditAmount?: number;
  purchaseDate: string;
  paymentMethod: PurchasePaymentMethod;
  notes: string;
  createdAt: string;
  createdByUserId?: string;
  createdByUserName?: string;
  branchId?: string;
  branchName?: string;
}

export interface Customer {
  id: string;
  code: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  category: CustomerCategory;
  notes: string;
  facebookUrl?: string;
  instagramUrl?: string;
  websiteUrl?: string;
  ice?: string;
  ifNumber?: string;
  rcNumber?: string;
  creditEnabled?: boolean;
  creditLimitMad?: number;
  creditAlertThresholdPct?: number;
  creditConditions?: string;
  collateralCheckNumber?: string;
  collateralBankName?: string;
  collateralHolderName?: string;
  collateralAmountMad?: number;
  collateralIssueDate?: string;
  collateralDueDate?: string;
  collateralNotes?: string;
  createdAt: string;
  updatedAt: string;
  purchases: CustomerPurchase[];
  gallery: CustomerGalleryImage[];
  creditTransactions?: CustomerCreditTransaction[];
}

export interface CustomerSummary {
  totalCustomers: number;
  totalPurchases: number;
  totalRevenueMad: number;
}

export interface CustomerPayload {
  name: string;
  phone: string;
  address: string;
  city: string;
  category: CustomerCategory;
  notes: string;
  facebookUrl?: string;
  instagramUrl?: string;
  websiteUrl?: string;
  ice?: string;
  ifNumber?: string;
  rcNumber?: string;
  creditEnabled?: boolean;
  creditLimitMad?: number;
  creditAlertThresholdPct?: number;
  creditConditions?: string;
  collateralCheckNumber?: string;
  collateralBankName?: string;
  collateralHolderName?: string;
  collateralAmountMad?: number;
  collateralIssueDate?: string;
  collateralDueDate?: string;
  collateralNotes?: string;
}

export interface CustomerPurchasePayload {
  productId?: string;
  productCode: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  creditAmount?: number;
  purchaseDate: string;
  paymentMethod: PurchasePaymentMethod;
  notes: string;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  location: string;
  address: string;
  phone: string;
  managerName: string;
  notes: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WarehousePayload {
  name: string;
  location: string;
  address: string;
  phone: string;
  managerName: string;
  notes: string;
  isDefault?: boolean;
}

export type SupplierCategory = 'artisan' | 'wholesaler' | 'collector' | 'other';

export interface SupplierGalleryImage {
  id: string;
  supplierId: string;
  title: string;
  source: CustomerImageSource;
  sourceUrl: string;
  imageData: string;
  createdAt: string;
}

export interface SupplierGalleryPayload {
  title?: string;
  source: CustomerImageSource;
  sourceUrl?: string;
  imageData?: string;
  imageUrl?: string;
}

export interface SupplierPurchase {
  id: string;
  supplierId: string;
  productId?: string;
  productCode: string;
  productName: string;
  category?: string;
  warehouseId?: string;
  warehouseName?: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  purchaseDate: string;
  paymentMethod: PurchasePaymentMethod;
  notes: string;
  createdAt: string;
  createdByUserId?: string;
  createdByUserName?: string;
  branchId?: string;
  branchName?: string;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  category: SupplierCategory;
  notes: string;
  facebookUrl?: string;
  instagramUrl?: string;
  websiteUrl?: string;
  ice?: string;
  ifNumber?: string;
  rcNumber?: string;
  createdAt: string;
  updatedAt: string;
  purchases: SupplierPurchase[];
  gallery: SupplierGalleryImage[];
}

export interface SupplierSummary {
  totalSuppliers: number;
  totalPurchases: number;
  totalSpentMad: number;
}

export interface SupplierPayload {
  name: string;
  phone: string;
  address: string;
  city: string;
  category: SupplierCategory;
  notes: string;
  facebookUrl?: string;
  instagramUrl?: string;
  websiteUrl?: string;
  ice?: string;
  ifNumber?: string;
  rcNumber?: string;
}

export interface SupplierPurchasePayload {
  productId?: string;
  productCode: string;
  productName: string;
  category?: string;
  warehouseId?: string;
  warehouseName?: string;
  quantity: number;
  unitCost: number;
  purchaseDate: string;
  paymentMethod: PurchasePaymentMethod;
  notes: string;
}

export type AdjustmentType =
  | 'deduction'
  | 'restock'
  | 'damage'
  | 'loss'
  | 'transfer'
  | 'correction';

export interface InventoryAdjustment {
  id: string;
  referenceNumber: string;
  adjustmentType: AdjustmentType;
  warehouseId: string;
  warehouseName: string;
  targetWarehouseId: string;
  targetWarehouseName: string;
  productId: string;
  productCode: string;
  productName: string;
  category: string;
  color: string;
  supplierId: string;
  supplierName: string;
  quantityBefore: number;
  quantityDelta: number;
  quantityAfter: number;
  unitCost: number;
  totalValue: number;
  reason: string;
  notes: string;
  adjustmentDate: string;
  createdAt: string;
  createdByUserId?: string;
  createdByUserName?: string;
  branchId?: string;
  branchName?: string;
}

export interface InventoryAdjustmentPayload {
  adjustmentType: AdjustmentType;
  warehouseId?: string;
  targetWarehouseId?: string;
  productId: string;
  quantityDelta: number;
  supplierId?: string;
  reason: string;
  notes?: string;
  adjustmentDate?: string;
}

export type ReportType =
  | 'invoice_single'
  | 'invoices_aggregate'
  | 'inventory'
  | 'customers'
  | 'suppliers'
  | 'purchases'
  | 'sales'
  | 'products'
  | 'product_single'
  | 'warehouses'
  | 'cash_register_summary';

export interface ReportFilters {
  reportType: ReportType;
  startDate?: string;
  endDate?: string;
  timeOfDay?: 'all' | 'morning' | 'afternoon';
  warehouseId?: string;
  category?: string;
  productId?: string;
  customerId?: string;
  supplierId?: string;
  invoiceId?: string;
  isCopy?: boolean;
}

export interface PurchaseOrderLineItem {
  productId?: string;
  productCode?: string;
  supplierCode?: string;
  productName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface PurchaseOrder {
  id: string;
  bcNumber: string;
  orderDate: string;
  supplierId: string;
  supplierName: string;
  devisNumber: string;
  shippedTo: string;
  paymentMethod: PurchasePaymentMethod;
  items: PurchaseOrderLineItem[];
  totalHt: number;
  tvaRate: number;
  tvaAmount: number;
  taxExtra: number;
  shippingHandling: number;
  otherAmount: number;
  totalTtc: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
  createdByUserId?: string;
  createdByUserName?: string;
  branchId?: string;
  branchName?: string;
}

export interface PurchaseOrderPayload {
  bcNumber?: string;
  orderDate: string;
  supplierId?: string;
  supplierName: string;
  devisNumber?: string;
  shippedTo?: string;
  paymentMethod: PurchasePaymentMethod;
  items: PurchaseOrderLineItem[];
  tvaRate?: number;
  taxExtra?: number;
  shippingHandling?: number;
  otherAmount?: number;
  notes?: string;
  paymentInstrument?: PosSaleInstrumentInput;
}

export interface EntrySlip {
  id: string;
  beNumber: string;
  entryDate: string;
  supplierId: string;
  supplierName: string;
  devisNumber: string;
  bcNumber: string;
  warehouseId: string;
  warehouseName: string;
  productId: string;
  productCode: string;
  productName: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  notes: string;
  createdAt: string;
  createdByUserId?: string;
  createdByUserName?: string;
  branchId?: string;
  branchName?: string;
}

export interface EntrySlipPayload {
  beNumber?: string;
  entryDate: string;
  supplierId?: string;
  supplierName?: string;
  devisNumber?: string;
  bcNumber?: string;
  warehouseId?: string;
  warehouseName?: string;
  productId?: string;
  productCode?: string;
  productName?: string;
  quantity: number;
  unitCost?: number;
  notes?: string;
  incrementStock?: boolean;
}

export interface ExitSlipLineItem {
  productId: string;
  productCode: string;
  productName: string;
  unit: string;
  quantity: number;
}

export interface ExitSlip {
  id: string;
  bsNumber: string;
  exitDate: string;
  bcNumber: string;
  sourceWarehouseId: string;
  sourceWarehouseName: string;
  targetWarehouseId: string;
  targetWarehouseName: string;
  clientLabel: string;
  items: ExitSlipLineItem[];
  notes: string;
  createdAt: string;
  createdByUserId?: string;
  createdByUserName?: string;
  branchId?: string;
  branchName?: string;
}

export interface ExitSlipPayload {
  bsNumber?: string;
  exitDate: string;
  bcNumber?: string;
  sourceWarehouseId: string;
  targetWarehouseId?: string;
  clientLabel?: string;
  items: ExitSlipLineItem[];
  notes?: string;
}

export type CashVoucherDirection = 'out' | 'in';

export type CashExpenseCategory =
  | 'electricity'
  | 'phone'
  | 'supplier'
  | 'rent'
  | 'transport'
  | 'return'
  | 'avoir'
  | 'other';

export interface CashVoucherLineItem {
  quantity: number;
  designation: string;
  amount: number;
  total: number;
}

export interface CashVoucher {
  id: string;
  bcssNumber: string;
  voucherDate: string;
  direction: CashVoucherDirection;
  category: CashExpenseCategory;
  items: CashVoucherLineItem[];
  totalAmount: number;
  notes: string;
  createdAt: string;
  createdByUserId?: string;
  createdByUserName?: string;
  branchId?: string;
  branchName?: string;
}

export interface CashVoucherPayload {
  bcssNumber?: string;
  voucherDate: string;
  direction: CashVoucherDirection;
  category: CashExpenseCategory;
  items: CashVoucherLineItem[];
  notes?: string;
}

export interface CreditSlipLineItem {
  productId: string;
  productCode: string;
  productName: string;
  unit: string;
  quantity: number;
  returnedQuantity?: number;
  unitPrice: number;
  totalPrice: number;
  purchasePrice: number;
}

export interface CreditSlip {
  id: string;
  bcrtNumber: string;
  slipDate: string;
  clientOrderNumber: string;
  customerId: string;
  customerName: string;
  customerAddress: string;
  customerPhone: string;
  items: CreditSlipLineItem[];
  totalAmount: number;
  returnedAmount: number;
  convertedInvoiceId?: string;
  convertedInvoiceNumber?: string;
  notes: string;
  createdAt: string;
  createdByUserId?: string;
  createdByUserName?: string;
  branchId?: string;
  branchName?: string;
}

export interface CreditSlipPayload {
  bcrtNumber?: string;
  slipDate: string;
  clientOrderNumber?: string;
  customerId: string;
  items: Array<{
    productId: string;
    unit?: string;
    quantity: number;
    unitPrice: number;
  }>;
  notes?: string;
}

export interface SalesQuoteLineItem {
  productId?: string;
  productCode?: string;
  productName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discountPercent?: number;
  totalPrice: number;
}

export interface SalesQuote {
  id: string;
  quoteNumber: string;
  quoteDate: string;
  customerId: string;
  customerName: string;
  customerAddress: string;
  customerPhone: string;
  items: SalesQuoteLineItem[];
  totalPrice: number;
  notes: string;
  createdAt: string;
  createdByUserId?: string;
  createdByUserName?: string;
  branchId?: string;
  branchName?: string;
}

export interface SalesQuotePayload {
  quoteNumber?: string;
  quoteDate: string;
  customerId?: string;
  customerName?: string;
  customerAddress?: string;
  customerPhone?: string;
  items: SalesQuoteLineItem[];
  notes?: string;
}

export type ReturnSlipType = 'retour' | 'retour_credit' | 'avoir';

export interface ReturnSlipLineItem {
  productId: string;
  productCode: string;
  productName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface ReturnSlip {
  id: string;
  returnNumber: string;
  returnType: ReturnSlipType;
  returnDate: string;
  sourceDocumentId: string;
  sourceDocumentNumber: string;
  customerId: string;
  customerName: string;
  customerAddress: string;
  customerPhone: string;
  items: ReturnSlipLineItem[];
  totalAmount: number;
  notes: string;
  createdAt: string;
  createdByUserId?: string;
  createdByUserName?: string;
  branchId?: string;
  branchName?: string;
}

export interface ReturnSlipPayload {
  returnType: ReturnSlipType;
  returnDate: string;
  sourceDocumentId: string;
  items: Array<{
    productId: string;
    unit?: string;
    quantity: number;
    unitPrice: number;
  }>;
  notes?: string;
}

export interface AppFullBackupManifest {
  format: 'gestion-antiquites-full-backup';
  version: number;
  exportedAt: string;
  appName: string;
  counts: {
    products: number;
    productHistory: number;
    warehouses: number;
    suppliers: number;
    supplierPurchases: number;
    customers: number;
    customerPurchases: number;
    customerCreditTransactions: number;
    salesInvoices: number;
    paymentInstruments: number;
    inventoryAdjustments: number;
    purchaseOrders?: number;
    entrySlips?: number;
    exitSlips?: number;
    cashVouchers?: number;
    creditSlips?: number;
    salesQuotes?: number;
    returnSlips?: number;
    branches?: number;
    users?: number;
    pcgmAccounts?: number;
    accountingEntries?: number;
    taxDeclarations?: number;
  };
}

export interface BackupMetaConnectionRecord {
  id: string;
  userId: string;
  userName: string;
  userPicture: string;
  userAccessToken: string;
  pagesJson: string;
  selectedPageId: string;
  selectedIgId: string;
  updatedAt: string;
}

export type UserGender = 'male' | 'female';

export type AppSectionKey =
  | 'inventory'
  | 'addProduct'
  | 'caisse'
  | 'invoices'
  | 'portfolio'
  | 'qrScanner'
  | 'customers'
  | 'suppliers'
  | 'purchases'
  | 'adjustments'
  | 'warehouses'
  | 'accounting'
  | 'reports'
  | 'calculator'
  | 'settings';

export interface UserPermissions {
  visibleSections: Record<AppSectionKey, boolean>;
  canCreateSales: boolean;
  canConvertBl: boolean;
  canManageReturns: boolean;
  canManageCreditSlips: boolean;
  canManageQuotes: boolean;
  canManageCashVouchers: boolean;
  canManagePurchases: boolean;
  canManageExitSlips: boolean;
  canManageProducts: boolean;
  canDeleteRecords: boolean;
  canViewPurchasePrices: boolean;
  canSwitchBranch: boolean;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  address: string;
  phone: string;
  managerName: string;
  warehouseId: string;
  warehouseName: string;
  notes: string;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BranchPayload {
  code?: string;
  name: string;
  address: string;
  phone: string;
  managerName: string;
  warehouseId?: string;
  notes: string;
  isDefault?: boolean;
  isActive?: boolean;
}

export interface AppUser {
  id: string;
  username: string;
  fullName: string;
  gender: UserGender;
  isAdmin: boolean;
  isActive: boolean;
  defaultBranchId: string;
  permissions: UserPermissions;
  createdAt: string;
  updatedAt: string;
}

export interface AppUserBackupRecord extends AppUser {
  passwordHash?: string;
  passwordSalt?: string;
}

export interface AppUserPayload {
  username?: string;
  fullName: string;
  gender: UserGender;
  password?: string;
  isAdmin?: boolean;
  isActive?: boolean;
  defaultBranchId?: string;
  permissions: UserPermissions;
}

export interface PublicUserSummary {
  id: string;
  username: string;
  fullName: string;
  gender: UserGender;
  defaultBranchId: string;
  isAdmin: boolean;
}

export interface AuthSessionInfo {
  adminConfigured: boolean;
  adminRecoveryQuestion: string;
  multiUserActive: boolean;
  authenticated: boolean;
  adminUnlocked: boolean;
  activeUser: AppUser | null;
  activeBranchId: string;
  activeBranchName: string;
  branches: Branch[];
  usersSummary: PublicUserSummary[];
}

export interface AppFullBackupPayload {
  manifest: AppFullBackupManifest;
  products: Product[];
  productHistory: ProductHistoryEvent[];
  warehouses: Warehouse[];
  suppliers: Supplier[];
  customers: Customer[];
  salesInvoices: PosInvoice[];
  paymentInstruments: PaymentInstrument[];
  inventoryAdjustments: InventoryAdjustment[];
  purchaseOrders?: PurchaseOrder[];
  entrySlips?: EntrySlip[];
  exitSlips?: ExitSlip[];
  cashVouchers?: CashVoucher[];
  creditSlips?: CreditSlip[];
  salesQuotes?: SalesQuote[];
  returnSlips?: ReturnSlip[];
  branches?: Branch[];
  users?: AppUserBackupRecord[];
  pcgmAccounts?: PcgmAccount[];
  accountingEntries?: AccountingEntry[];
  taxDeclarations?: TaxDeclarationRecord[];
  taxSettings?: MoroccanTaxSettings;
  settings: ShopSettings;
  rawShopSettings: Array<{ key: string; value: string }>;
  metaConnections?: BackupMetaConnectionRecord[];
  uiPreferences?: {
    lang?: Language;
    theme?: 'light' | 'dark';
  };
}

export type SecuritySeverity = 'low' | 'medium' | 'high' | 'critical';

export interface SecurityEvent {
  id: string;
  eventType: string;
  severity: SecuritySeverity;
  ipAddress: string;
  userAgent: string;
  routePath: string;
  username: string;
  message: string;
  blocked: boolean;
  createdAt: string;
}

export interface SecurityPolicy {
  maxFailedAttempts: number;
  lockoutMinutes: number;
  sessionIdleMinutes: number;
  blockSuspiciousProbes: boolean;
  requireStrongPasswords: boolean;
}

export interface SecurityActiveSession {
  sessionIdPrefix: string;
  sessionType: 'admin' | 'user';
  userName: string;
  branchName: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface SecurityLockoutEntry {
  key: string;
  reason: string;
  failedCount: number;
  lockedUntil: string;
  lastIp: string;
}

export interface SecurityOverview {
  policy: SecurityPolicy;
  lockedCount: number;
  blockedCount24h: number;
  activeSessionsCount: number;
  lockouts: SecurityLockoutEntry[];
  activeSessions: SecurityActiveSession[];
  recentEvents: SecurityEvent[];
}

// ============================================================================
// Comptabilité & Fiscalité Marocaine (PCGM / CGNC & DGI)
// ============================================================================

export type AccountingJournalCode = 'VT' | 'AC' | 'CA' | 'BQ' | 'OD';

export type PcgmNormalBalance = 'debit' | 'credit';

export interface PcgmAccount {
  code: string;
  labelFr: string;
  labelAr: string;
  classNumber: number; // 1 to 8
  normalBalance: PcgmNormalBalance;
  isSystem: boolean;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PcgmAccountPayload {
  code: string;
  labelFr: string;
  labelAr?: string;
  classNumber?: number;
  normalBalance?: PcgmNormalBalance;
  isActive?: boolean;
}

export interface AccountingEntryLine {
  id: string;
  entryId: string;
  accountCode: string;
  accountLabel: string;
  thirdPartyType: '' | 'customer' | 'supplier';
  thirdPartyId: string;
  thirdPartyName: string;
  thirdPartyIce: string;
  thirdPartyIf: string;
  debit: number;
  credit: number;
  tvaRate: number;
  tvaAmount: number;
  letterCode: string;
  lineOrder: number;
}

export interface AccountingEntryLineInput {
  accountCode: string;
  accountLabel?: string;
  thirdPartyType?: '' | 'customer' | 'supplier';
  thirdPartyId?: string;
  thirdPartyName?: string;
  thirdPartyIce?: string;
  thirdPartyIf?: string;
  debit: number;
  credit: number;
  tvaRate?: number;
  tvaAmount?: number;
  letterCode?: string;
}

export interface AccountingEntry {
  id: string;
  entryNumber: string;
  journalCode: AccountingJournalCode;
  entryDate: string;
  pieceNumber: string;
  label: string;
  sourceType: string;
  sourceId: string;
  paymentMethod: string;
  isManual: boolean;
  isValidated: boolean;
  fiscalYear: number;
  branchId?: string;
  branchName?: string;
  createdByUserId?: string;
  createdByUserName?: string;
  createdAt: string;
  updatedAt: string;
  lines: AccountingEntryLine[];
}

export interface AccountingEntryPayload {
  journalCode: AccountingJournalCode;
  entryDate: string;
  pieceNumber?: string;
  label: string;
  paymentMethod?: string;
  isValidated?: boolean;
  lines: AccountingEntryLineInput[];
}

export type MoroccanLegalForm =
  | 'SARL'
  | 'SARL_AU'
  | 'SA'
  | 'SNC'
  | 'PP'
  | 'AUTO_ENTREPRENEUR';

export type MoroccanVatRegime = 'encaissement' | 'debit';
export type MoroccanVatPeriodicity = 'monthly' | 'quarterly';
export type MoroccanCorporateTaxMode = 'is' | 'ir' | 'auto_entrepreneur';

export interface MoroccanTaxSettings {
  companyLegalForm: MoroccanLegalForm;
  companyPatente: string;
  vatRegime: MoroccanVatRegime;
  vatPeriodicity: MoroccanVatPeriodicity;
  defaultSalesVatRate: number; // 20, 14, 10, 7, 0
  vatOnMargin: boolean;
  includeBlInJournal: boolean;
  vatProrata: number; // 0-100
  carriedVatCredit: number;
  corporateTaxMode: MoroccanCorporateTaxMode;
  minContributionRate: number; // default 0.25%
  acomptesPaid: number;
  rasAmount: number;
  fiscalYear: number;
}

export interface VatDeductionRow {
  pieceNumber: string;
  invoiceDate: string;
  paymentDate: string;
  paymentMethod: string;
  supplierId: string;
  supplierName: string;
  supplierIf: string;
  supplierIce: string;
  designation: string;
  category: 'charges' | 'immob';
  amountHt: number;
  vatRate: number;
  vatAmount: number;
  deductibleVatAmount: number;
  amountTtc: number;
  sourceType: string;
  sourceId: string;
}

export interface VatRateBreakdown {
  rate: number;
  baseHt: number;
  vatAmount: number;
  totalTtc: number;
}

export interface VatDeclarationReport {
  periodKey: string;
  year: number;
  periodicity: MoroccanVatPeriodicity;
  periodIndex: number;
  startDate: string;
  endDate: string;
  vatRegime: MoroccanVatRegime;
  vatProrata: number;
  collectedByRate: VatRateBreakdown[];
  totalCollectedHt: number;
  totalCollectedVat: number;
  deductibleChargesVat: number;
  deductibleImmobVat: number;
  totalDeductibleVat: number;
  previousCredit: number;
  vatNetDue: number;
  creditToCarryForward: number;
  deductionSchedule: VatDeductionRow[];
  savedDeclaration?: TaxDeclarationRecord | null;
}

export interface TaxDeclarationRecord {
  id: string;
  periodKey: string;
  year: number;
  periodicity: MoroccanVatPeriodicity;
  periodIndex: number;
  startDate: string;
  endDate: string;
  collectedVat: number;
  deductibleVat: number;
  previousCredit: number;
  vatDue: number;
  creditReport: number;
  status: 'draft' | 'filed' | 'paid';
  filedAt: string;
  odEntryId: string;
  payloadJson: string;
  createdAt: string;
  updatedAt: string;
}

export interface BalanceRow {
  accountCode: string;
  accountLabel: string;
  accountLabelAr: string;
  classNumber: number;
  movementDebit: number;
  movementCredit: number;
  closingDebit: number;
  closingCredit: number;
}

export interface LedgerEntryView {
  entryId: string;
  entryNumber: string;
  entryDate: string;
  journalCode: AccountingJournalCode;
  pieceNumber: string;
  entryLabel: string;
  lineId: string;
  thirdPartyName: string;
  debit: number;
  credit: number;
  runningBalance: number;
  letterCode: string;
  isManual: boolean;
}

export interface LedgerAccountGroup {
  accountCode: string;
  accountLabel: string;
  accountLabelAr: string;
  classNumber: number;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  entries: LedgerEntryView[];
}

export interface CpcSectionLine {
  code: string;
  labelFr: string;
  labelAr: string;
  amount: number;
}

export interface CpcSummary {
  operatingProducts: CpcSectionLine[];
  totalOperatingProducts: number;
  operatingCharges: CpcSectionLine[];
  totalOperatingCharges: number;
  operatingResult: number;
  financialProducts: number;
  financialCharges: number;
  financialResult: number;
  currentResult: number;
  nonCurrentProducts: number;
  nonCurrentCharges: number;
  nonCurrentResult: number;
  resultBeforeTax: number;
  incomeTaxExpense: number;
  netResult: number;
}

export interface BilanLine {
  code: string;
  labelFr: string;
  labelAr: string;
  amount: number;
}

export interface BilanSummary {
  actifImmobilise: BilanLine[];
  totalActifImmobilise: number;
  actifCirculant: BilanLine[];
  totalActifCirculant: number;
  tresorerieActif: BilanLine[];
  totalTresorerieActif: number;
  totalActif: number;
  financementPermanent: BilanLine[];
  totalFinancementPermanent: number;
  passifCirculant: BilanLine[];
  totalPassifCirculant: number;
  tresoreriePassif: BilanLine[];
  totalTresoreriePassif: number;
  totalPassif: number;
  isBalanced: boolean;
}

export interface CorporateTaxSummary {
  mode: MoroccanCorporateTaxMode;
  fiscalYear: number;
  turnoverHt: number;
  accountingProfit: number;
  estimatedIsOrIr: number;
  effectiveRateLabel: string;
  minContributionBase: number;
  minContributionAmount: number;
  taxDueBeforeCredits: number;
  acomptesPaid: number;
  rasAmount: number;
  netBalanceDue: number;
  excessCredit: number;
  quarterlyInstallment: number;
}

export interface LegalMentionsCheck {
  complete: boolean;
  missingFields: Array<'storeName' | 'companyIce' | 'companyIf' | 'companyRc' | 'companyPatente' | 'companyCnss' | 'companyAddress'>;
}

export interface AccountingWorkspacePayload {
  accounts: PcgmAccount[];
  entries: AccountingEntry[];
  taxSettings: MoroccanTaxSettings;
  declarations: TaxDeclarationRecord[];
  legalMentions: LegalMentionsCheck;
  lastSyncedAt: string;
  unbilledBlCount: number;
  suppliersCountMissingTaxId: number;
}

