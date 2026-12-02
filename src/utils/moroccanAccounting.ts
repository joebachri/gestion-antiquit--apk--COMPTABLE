import type {
  AccountingEntry,
  AccountingJournalCode,
  BalanceRow,
  BilanLine,
  BilanSummary,
  CorporateTaxSummary,
  CpcSectionLine,
  CpcSummary,
  LedgerAccountGroup,
  LedgerEntryView,
  LegalMentionsCheck,
  MoroccanTaxSettings,
  MoroccanVatPeriodicity,
  PcgmAccount,
  ShopSettings,
  TaxDeclarationRecord,
  VatDeclarationReport,
  VatDeductionRow,
  VatRateBreakdown,
} from '../types';

export function roundMad(value: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export const DEFAULT_PCGM_ACCOUNTS: PcgmAccount[] = [
  // Classe 1 — Financement permanent
  { code: '1111', labelFr: 'Capital social ou personnel', labelAr: 'رأس المال الاجتماعي أو الشخصي', classNumber: 1, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '1140', labelFr: 'Réserve légale', labelAr: 'الاحتياطي القانوني', classNumber: 1, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '1161', labelFr: 'Report à nouveau (solde créditeur)', labelAr: 'الترحيل من جديد (رصيد دائن)', classNumber: 1, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '1191', labelFr: "Résultat net de l'exercice (SC)", labelAr: 'النتيجة الصافية للدورة (رصيد دائن)', classNumber: 1, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '1481', labelFr: 'Emprunts auprès des établissements de crédit', labelAr: 'قروض لدى مؤسسات الائتمان', classNumber: 1, normalBalance: 'credit', isSystem: true, isActive: true },

  // Classe 2 — Actif immobilisé
  { code: '2321', labelFr: 'Bâtiments', labelAr: 'المباني', classNumber: 2, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '2332', labelFr: 'Matériel et outillage', labelAr: 'المعدات والأدوات', classNumber: 2, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '2340', labelFr: 'Matériel de transport', labelAr: 'معدات النقل', classNumber: 2, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '2351', labelFr: 'Mobilier de bureau & agencements', labelAr: 'أثاث المكتب والتهيئة', classNumber: 2, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '2355', labelFr: 'Matériel informatique', labelAr: 'المعدات المعلوماتية', classNumber: 2, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '2833', labelFr: 'Amortissements des installations et matériel', labelAr: 'اهتلاكات المنشآت والمعدات', classNumber: 2, normalBalance: 'credit', isSystem: true, isActive: true },

  // Classe 3 — Actif circulant (hors trésorerie)
  { code: '3111', labelFr: 'Stocks de marchandises (Antiquités)', labelAr: 'مخزون البضائع (التحف)', classNumber: 3, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '3421', labelFr: 'Clients', labelAr: 'الزبناء', classNumber: 3, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '3424', labelFr: 'Clients douteux ou litigieux', labelAr: 'الزبناء المشكوك فيهم', classNumber: 3, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '3425', labelFr: 'Clients - effets à recevoir', labelAr: 'الزبناء - أوراق تجارية للتحصيل', classNumber: 3, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '34551', labelFr: 'État - TVA récupérable sur immobilisations', labelAr: 'الدولة - الضريبة على القيمة المضافة القابلة للاسترجاع على الأصول الثابتة', classNumber: 3, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '34552', labelFr: 'État - TVA récupérable sur charges', labelAr: 'الدولة - الضريبة على القيمة المضافة القابلة للاسترجاع على التكاليف', classNumber: 3, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '3456', labelFr: 'État - Crédit de TVA (suivant déclarations)', labelAr: 'الدولة - رصيد الضريبة على القيمة المضافة', classNumber: 3, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '3458', labelFr: 'État - Autres comptes débiteurs (Acomptes IS)', labelAr: 'الدولة - حسابات مدينة أخرى (أقساط الضريبة)', classNumber: 3, normalBalance: 'debit', isSystem: true, isActive: true },

  // Classe 4 — Passif circulant (hors trésorerie)
  { code: '4411', labelFr: 'Fournisseurs', labelAr: 'الموردون', classNumber: 4, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '4415', labelFr: 'Fournisseurs - effets à payer', labelAr: 'الموردون - أوراق تجارية للأداء', classNumber: 4, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '4421', labelFr: 'Clients - avances et acomptes reçus', labelAr: 'الزبناء - تسبيقات مستلمة', classNumber: 4, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '4441', labelFr: 'Caisse Nationale de Sécurité Sociale (CNSS)', labelAr: 'الصندوق الوطني للضمان الاجتماعي', classNumber: 4, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '4452', labelFr: 'État - Impôts, taxes et assimilés', labelAr: 'الدولة - الضرائب والرسوم المماثلة', classNumber: 4, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '4455', labelFr: 'État - TVA facturée', labelAr: 'الدولة - الضريبة على القيمة المضافة المفوترة', classNumber: 4, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '4456', labelFr: 'État - TVA due (suivant déclarations)', labelAr: 'الدولة - الضريبة على القيمة المضافة المستحقة', classNumber: 4, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '4457', labelFr: 'État - Impôts et taxes à payer', labelAr: 'الدولة - ضرائب ورسوم للأداء', classNumber: 4, normalBalance: 'credit', isSystem: true, isActive: true },

  // Classe 5 — Trésorerie
  { code: '5111', labelFr: "Chèques à encaisser ou à l'encaissement", labelAr: 'شيكات برسم التحصيل', classNumber: 5, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '5113', labelFr: "Effets à encaisser ou à l'encaissement", labelAr: 'أوراق تجارية برسم التحصيل', classNumber: 5, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '5141', labelFr: 'Banques (soldes débiteurs)', labelAr: 'الأبناك (أرصدة مدينة)', classNumber: 5, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '5161', labelFr: 'Caisse', labelAr: 'الصندوق', classNumber: 5, normalBalance: 'debit', isSystem: true, isActive: true },

  // Classe 6 — Charges
  { code: '6111', labelFr: 'Achats de marchandises', labelAr: 'مشتريات البضائع', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '6114', labelFr: 'Variation des stocks de marchandises', labelAr: 'تغير مخزون البضائع', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '6119', labelFr: 'R.R.R. obtenus sur achats de marchandises', labelAr: 'تخفيضات محصل عليها على المشتريات', classNumber: 6, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '6122', labelFr: 'Achats de matières et fournitures consommables', labelAr: 'مشتريات المواد واللوازم المستهلكة', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '6125', labelFr: 'Achats non stockés de matières et fournitures', labelAr: 'مشتريات غير مخزنة من المواد واللوازم', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '61251', labelFr: 'Achats non stockés (Eau & Électricité)', labelAr: 'الماء والكهرباء', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '6131', labelFr: 'Locations et charges locatives', labelAr: 'الأكرية وتكاليف الكراء', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '6133', labelFr: 'Entretien et réparations (Restauration)', labelAr: 'الصيانة والإصلاحات', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '6142', labelFr: 'Transports', labelAr: 'النقل', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '6145', labelFr: 'Frais postaux et frais de télécommunications', labelAr: 'مصاريف البريد والاتصالات', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '6147', labelFr: 'Services bancaires', labelAr: 'الخدمات البنكية', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '6167', labelFr: 'Impôts, taxes et droits assimilés (Patente)', labelAr: 'الضرائب والرسوم (البتانتا)', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '6171', labelFr: 'Rémunérations du personnel', labelAr: 'أجور المستخدمين', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '6174', labelFr: 'Charges sociales (CNSS / AMO)', labelAr: 'التكاليف الاجتماعية', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '6193', labelFr: "Dotations d'exploitation aux amortissements", labelAr: 'مخصصات الاستغلال للاهتلاكات', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '6311', labelFr: 'Intérêts des emprunts et dettes', labelAr: 'فوائد القروض والديون', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '6585', labelFr: 'Créances devenues irrécouvrables / Pertes diverses', labelAr: 'ديون غير قابلة للاستخلاص / خسائر متنوعة', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '6701', labelFr: 'Impôts sur les bénéfices (IS)', labelAr: 'الضريبة على الشركات', classNumber: 6, normalBalance: 'debit', isSystem: true, isActive: true },

  // Classe 7 — Produits
  { code: '7111', labelFr: 'Ventes de marchandises au Maroc', labelAr: 'مبيعات البضائع بالمغرب', classNumber: 7, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '7113', labelFr: "Ventes de marchandises à l'étranger (Export)", labelAr: 'مبيعات البضائع للتصدير', classNumber: 7, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '7119', labelFr: "R.R.R. accordés par l'entreprise (Avoirs)", labelAr: 'تخفيضات ممنوحة من طرف المقاولة', classNumber: 7, normalBalance: 'debit', isSystem: true, isActive: true },
  { code: '7127', labelFr: 'Ventes de produits accessoires', labelAr: 'مبيعات المنتجات الملحقة', classNumber: 7, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '7381', labelFr: 'Intérêts et produits assimilés', labelAr: 'فوائد وعائدات مالية مماثلة', classNumber: 7, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '7585', labelFr: 'Rentrées sur créances soldées / Produits divers', labelAr: 'مداخيل متنوعة غير جارية', classNumber: 7, normalBalance: 'credit', isSystem: true, isActive: true },

  // Classe 8 — Comptes de résultats
  { code: '8100', labelFr: "Résultat d'exploitation", labelAr: 'نتيجة الاستغلال', classNumber: 8, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '8600', labelFr: 'Résultat avant impôts', labelAr: 'النتيجة قبل الضريبة', classNumber: 8, normalBalance: 'credit', isSystem: true, isActive: true },
  { code: '8800', labelFr: "Résultat net de l'exercice", labelAr: 'النتيجة الصافية للدورة', classNumber: 8, normalBalance: 'credit', isSystem: true, isActive: true },
];

export function getDefaultTaxSettings(): MoroccanTaxSettings {
  return {
    companyLegalForm: 'SARL',
    companyPatente: '',
    vatRegime: 'encaissement',
    vatPeriodicity: 'monthly',
    defaultSalesVatRate: 20,
    vatOnMargin: false,
    includeBlInJournal: false,
    vatProrata: 100,
    carriedVatCredit: 0,
    corporateTaxMode: 'is',
    minContributionRate: 0.25,
    acomptesPaid: 0,
    rasAmount: 0,
    fiscalYear: new Date().getFullYear(),
  };
}

export function normalizeTaxSettings(raw: unknown): MoroccanTaxSettings {
  const base = getDefaultTaxSettings();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const legalForms = ['SARL', 'SARL_AU', 'SA', 'SNC', 'PP', 'AUTO_ENTREPRENEUR'];
  const vatRates = [0, 7, 10, 14, 20];
  return {
    companyLegalForm: legalForms.includes(String(obj.companyLegalForm))
      ? (obj.companyLegalForm as MoroccanTaxSettings['companyLegalForm'])
      : base.companyLegalForm,
    companyPatente: typeof obj.companyPatente === 'string' ? obj.companyPatente.trim().slice(0, 60) : '',
    vatRegime: obj.vatRegime === 'debit' ? 'debit' : 'encaissement',
    vatPeriodicity: obj.vatPeriodicity === 'quarterly' ? 'quarterly' : 'monthly',
    defaultSalesVatRate: vatRates.includes(Number(obj.defaultSalesVatRate))
      ? Number(obj.defaultSalesVatRate)
      : base.defaultSalesVatRate,
    vatOnMargin: Boolean(obj.vatOnMargin),
    includeBlInJournal: Boolean(obj.includeBlInJournal),
    vatProrata: Math.min(100, Math.max(0, Number(obj.vatProrata) || (obj.vatProrata === 0 ? 0 : 100))),
    carriedVatCredit: Math.max(0, roundMad(Number(obj.carriedVatCredit) || 0)),
    corporateTaxMode: ['is', 'ir', 'auto_entrepreneur'].includes(String(obj.corporateTaxMode))
      ? (obj.corporateTaxMode as MoroccanTaxSettings['corporateTaxMode'])
      : base.corporateTaxMode,
    minContributionRate: Math.max(0, Math.min(5, Number(obj.minContributionRate) || 0.25)),
    acomptesPaid: Math.max(0, roundMad(Number(obj.acomptesPaid) || 0)),
    rasAmount: Math.max(0, roundMad(Number(obj.rasAmount) || 0)),
    fiscalYear:
      Number.isInteger(Number(obj.fiscalYear)) && Number(obj.fiscalYear) >= 2000 && Number(obj.fiscalYear) <= 2100
        ? Number(obj.fiscalYear)
        : base.fiscalYear,
  };
}

export function checkMoroccanLegalMentions(
  settings: Partial<ShopSettings>,
  taxSettings: MoroccanTaxSettings
): LegalMentionsCheck {
  const missing: LegalMentionsCheck['missingFields'] = [];
  if (!(settings.storeName || '').trim()) missing.push('storeName');
  if (!(settings.companyIce || '').trim()) missing.push('companyIce');
  if (!(settings.companyIf || '').trim()) missing.push('companyIf');
  if (!(settings.companyRc || '').trim()) missing.push('companyRc');
  if (!(taxSettings.companyPatente || settings.companyPatente || '').trim()) {
    missing.push('companyPatente');
  }
  if (!(settings.companyCnss || '').trim()) missing.push('companyCnss');
  if (!(settings.companyAddress || '').trim()) missing.push('companyAddress');
  return {
    complete: missing.length === 0,
    missingFields: missing,
  };
}

export function getJournalDisplayName(code: AccountingJournalCode, lang: 'fr' | 'ar'): string {
  const map: Record<AccountingJournalCode, { fr: string; ar: string }> = {
    VT: { fr: 'VT — Journal des Ventes', ar: 'VT — يومية المبيعات' },
    AC: { fr: 'AC — Journal des Achats', ar: 'AC — يومية المشتريات' },
    CA: { fr: 'CA — Journal de Caisse', ar: 'CA — يومية الصندوق' },
    BQ: { fr: 'BQ — Journal de Banque', ar: 'BQ — يومية البنك' },
    OD: { fr: 'OD — Opérations Diverses', ar: 'OD — العمليات المتنوعة' },
  };
  return map[code]?.[lang] || code;
}

export function filterAccountingEntries(
  entries: AccountingEntry[],
  options: {
    journalCode?: AccountingJournalCode | 'ALL';
    startDate?: string;
    endDate?: string;
    query?: string;
  } = {}
): AccountingEntry[] {
  const q = (options.query || '').trim().toLowerCase();
  return entries.filter((entry) => {
    if (options.journalCode && options.journalCode !== 'ALL' && entry.journalCode !== options.journalCode) {
      return false;
    }
    if (options.startDate && entry.entryDate < options.startDate) return false;
    if (options.endDate && entry.entryDate > options.endDate) return false;
    if (q) {
      const hitHeader =
        entry.entryNumber.toLowerCase().includes(q) ||
        entry.pieceNumber.toLowerCase().includes(q) ||
        entry.label.toLowerCase().includes(q);
      const hitLine = entry.lines.some(
        (line) =>
          line.accountCode.toLowerCase().includes(q) ||
          line.accountLabel.toLowerCase().includes(q) ||
          line.thirdPartyName.toLowerCase().includes(q) ||
          line.letterCode.toLowerCase().includes(q)
      );
      if (!hitHeader && !hitLine) return false;
    }
    return true;
  });
}

export function computeBalanceGenerale(
  entries: AccountingEntry[],
  accounts: PcgmAccount[],
  options: { startDate?: string; endDate?: string; classFilter?: number | 'ALL' } = {}
): BalanceRow[] {
  const accountMap = new Map(accounts.map((a) => [a.code, a]));
  const totals = new Map<
    string,
    { accountCode: string; labelFr: string; labelAr: string; classNumber: number; debit: number; credit: number }
  >();

  for (const entry of entries) {
    if (options.startDate && entry.entryDate < options.startDate) continue;
    if (options.endDate && entry.entryDate > options.endDate) continue;
    for (const line of entry.lines) {
      const code = line.accountCode.trim();
      if (!code) continue;
      const cls = Number(code.charAt(0)) || 0;
      if (options.classFilter && options.classFilter !== 'ALL' && cls !== options.classFilter) {
        continue;
      }
      const acc = accountMap.get(code);
      const existing = totals.get(code) || {
        accountCode: code,
        labelFr: acc?.labelFr || line.accountLabel || code,
        labelAr: acc?.labelAr || acc?.labelFr || line.accountLabel || code,
        classNumber: acc?.classNumber || cls,
        debit: 0,
        credit: 0,
      };
      existing.debit = roundMad(existing.debit + (Number(line.debit) || 0));
      existing.credit = roundMad(existing.credit + (Number(line.credit) || 0));
      totals.set(code, existing);
    }
  }

  return Array.from(totals.values())
    .sort((a, b) => a.accountCode.localeCompare(b.accountCode))
    .map((item) => {
      const diff = roundMad(item.debit - item.credit);
      return {
        accountCode: item.accountCode,
        accountLabel: item.labelFr,
        accountLabelAr: item.labelAr,
        classNumber: item.classNumber,
        movementDebit: item.debit,
        movementCredit: item.credit,
        closingDebit: diff > 0 ? diff : 0,
        closingCredit: diff < 0 ? Math.abs(diff) : 0,
      };
    });
}

export function computeGrandLivre(
  entries: AccountingEntry[],
  accounts: PcgmAccount[],
  options: { accountCode?: string; startDate?: string; endDate?: string; thirdPartyId?: string } = {}
): LedgerAccountGroup[] {
  const accountMap = new Map(accounts.map((a) => [a.code, a]));
  const grouped = new Map<string, LedgerEntryView[]>();

  const chronological = [...entries].sort((a, b) => {
    if (a.entryDate !== b.entryDate) return a.entryDate.localeCompare(b.entryDate);
    return a.entryNumber.localeCompare(b.entryNumber);
  });

  for (const entry of chronological) {
    if (options.startDate && entry.entryDate < options.startDate) continue;
    if (options.endDate && entry.entryDate > options.endDate) continue;
    for (const line of entry.lines) {
      if (options.accountCode && !line.accountCode.startsWith(options.accountCode)) continue;
      if (options.thirdPartyId && line.thirdPartyId !== options.thirdPartyId) continue;

      const list = grouped.get(line.accountCode) || [];
      list.push({
        entryId: entry.id,
        entryNumber: entry.entryNumber,
        entryDate: entry.entryDate,
        journalCode: entry.journalCode,
        pieceNumber: entry.pieceNumber,
        entryLabel: entry.label,
        lineId: line.id,
        thirdPartyName: line.thirdPartyName,
        debit: roundMad(line.debit),
        credit: roundMad(line.credit),
        runningBalance: 0,
        letterCode: line.letterCode,
        isManual: entry.isManual,
      });
      grouped.set(line.accountCode, list);
    }
  }

  return Array.from(grouped.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, items]) => {
      const acc = accountMap.get(code);
      let running = 0;
      let totalDebit = 0;
      let totalCredit = 0;
      const computed = items.map((item) => {
        totalDebit = roundMad(totalDebit + item.debit);
        totalCredit = roundMad(totalCredit + item.credit);
        running = roundMad(running + item.debit - item.credit);
        return { ...item, runningBalance: running };
      });
      return {
        accountCode: code,
        accountLabel: acc?.labelFr || code,
        accountLabelAr: acc?.labelAr || acc?.labelFr || code,
        classNumber: acc?.classNumber || (Number(code.charAt(0)) || 0),
        totalDebit,
        totalCredit,
        closingBalance: running,
        entries: computed,
      };
    });
}

export function computeCpcSummary(
  entries: AccountingEntry[],
  accounts: PcgmAccount[],
  options: { startDate?: string; endDate?: string } = {}
): CpcSummary {
  const balance = computeBalanceGenerale(entries, accounts, options);
  const netCreditByPrefix = (prefix: string) =>
    roundMad(
      balance
        .filter((r) => r.accountCode.startsWith(prefix))
        .reduce((s, r) => s + r.movementCredit - r.movementDebit, 0)
    );
  const netDebitByPrefix = (prefix: string) =>
    roundMad(
      balance
        .filter((r) => r.accountCode.startsWith(prefix))
        .reduce((s, r) => s + r.movementDebit - r.movementCredit, 0)
    );

  const operatingProducts: CpcSectionLine[] = [
    {
      code: '711',
      labelFr: 'Ventes de marchandises (en l’état)',
      labelAr: 'مبيعات البضائع على حالتها',
      amount: netCreditByPrefix('711'),
    },
    {
      code: '712',
      labelFr: 'Ventes de biens et services produits / accessoires',
      labelAr: 'مبيعات السلع والخدمات الملحقة',
      amount: netCreditByPrefix('712'),
    },
    {
      code: '713-719',
      labelFr: 'Variations de stocks produits & autres produits d’exploitation',
      labelAr: 'تغير المخزون ومنتجات الاستغلال الأخرى',
      amount: roundMad(
        balance
          .filter((r) => r.classNumber === 7 && !r.accountCode.startsWith('711') && !r.accountCode.startsWith('712') && !r.accountCode.startsWith('73') && !r.accountCode.startsWith('75'))
          .reduce((s, r) => s + r.movementCredit - r.movementDebit, 0)
      ),
    },
  ];
  const totalOperatingProducts = roundMad(operatingProducts.reduce((s, l) => s + l.amount, 0));

  const operatingCharges: CpcSectionLine[] = [
    {
      code: '611',
      labelFr: 'Achats revendus de marchandises',
      labelAr: 'المشتريات المعاد بيعها من البضائع',
      amount: netDebitByPrefix('611'),
    },
    {
      code: '612',
      labelFr: 'Achats consommés de matières et fournitures',
      labelAr: 'المشتريات المستهلكة من المواد واللوازم',
      amount: netDebitByPrefix('612'),
    },
    {
      code: '613/614',
      labelFr: 'Autres charges externes (loyers, transport, télécoms, entretien)',
      labelAr: 'التكاليف الخارجية الأخرى',
      amount: roundMad(netDebitByPrefix('613') + netDebitByPrefix('614')),
    },
    {
      code: '616',
      labelFr: 'Impôts et taxes',
      labelAr: 'الضرائب والرسوم',
      amount: netDebitByPrefix('616'),
    },
    {
      code: '617',
      labelFr: 'Charges de personnel & CNSS',
      labelAr: 'تكاليف المستخدمين والضمان الاجتماعي',
      amount: netDebitByPrefix('617'),
    },
    {
      code: '618/619',
      labelFr: 'Autres charges d’exploitation & dotations',
      labelAr: 'تكاليف الاستغلال الأخرى والمخصصات',
      amount: roundMad(netDebitByPrefix('618') + netDebitByPrefix('619')),
    },
  ];
  const totalOperatingCharges = roundMad(operatingCharges.reduce((s, l) => s + l.amount, 0));
  const operatingResult = roundMad(totalOperatingProducts - totalOperatingCharges);

  const financialProducts = netCreditByPrefix('73');
  const financialCharges = netDebitByPrefix('63');
  const financialResult = roundMad(financialProducts - financialCharges);
  const currentResult = roundMad(operatingResult + financialResult);

  const nonCurrentProducts = netCreditByPrefix('75');
  const nonCurrentCharges = netDebitByPrefix('65');
  const nonCurrentResult = roundMad(nonCurrentProducts - nonCurrentCharges);

  const resultBeforeTax = roundMad(currentResult + nonCurrentResult);
  const incomeTaxExpense = netDebitByPrefix('67');
  const netResult = roundMad(resultBeforeTax - incomeTaxExpense);

  return {
    operatingProducts,
    totalOperatingProducts,
    operatingCharges,
    totalOperatingCharges,
    operatingResult,
    financialProducts,
    financialCharges,
    financialResult,
    currentResult,
    nonCurrentProducts,
    nonCurrentCharges,
    nonCurrentResult,
    resultBeforeTax,
    incomeTaxExpense,
    netResult,
  };
}

export function computeBilanSummary(
  entries: AccountingEntry[],
  accounts: PcgmAccount[],
  options: { endDate?: string } = {}
): BilanSummary {
  const balance = computeBalanceGenerale(entries, accounts, { endDate: options.endDate });
  const cpc = computeCpcSummary(entries, accounts, { endDate: options.endDate });

  const sumDebitBalance = (filterFn: (r: BalanceRow) => boolean) =>
    roundMad(balance.filter(filterFn).reduce((s, r) => s + r.closingDebit - r.closingCredit, 0));
  const sumCreditBalance = (filterFn: (r: BalanceRow) => boolean) =>
    roundMad(balance.filter(filterFn).reduce((s, r) => s + r.closingCredit - r.closingDebit, 0));

  const actifImmobilise: BilanLine[] = [
    {
      code: '21-25',
      labelFr: 'Immobilisations incorporelles et corporelles',
      labelAr: 'الأصول المعنوية والمادية',
      amount: sumDebitBalance((r) => r.classNumber === 2 && !r.accountCode.startsWith('28') && !r.accountCode.startsWith('29')),
    },
    {
      code: '28-29',
      labelFr: 'Amortissements et provisions (en déduction)',
      labelAr: 'الاهتلاكات والمؤونات',
      amount: -sumCreditBalance((r) => r.accountCode.startsWith('28') || r.accountCode.startsWith('29')),
    },
  ];
  const totalActifImmobilise = roundMad(actifImmobilise.reduce((s, l) => s + l.amount, 0));

  const actifCirculant: BilanLine[] = [
    {
      code: '31',
      labelFr: 'Stocks de marchandises',
      labelAr: 'مخزون البضائع',
      amount: sumDebitBalance((r) => r.accountCode.startsWith('31')),
    },
    {
      code: '342',
      labelFr: 'Clients et comptes rattachés',
      labelAr: 'الزبناء والحسابات الملحقة',
      amount: sumDebitBalance((r) => r.accountCode.startsWith('342')),
    },
    {
      code: '345',
      labelFr: 'État débiteur (TVA récupérable, Crédit TVA, Acomptes)',
      labelAr: 'الدولة مدين (الضريبة القابلة للاسترجاع)',
      amount: sumDebitBalance((r) => r.accountCode.startsWith('345')),
    },
    {
      code: '34-39',
      labelFr: 'Autres créances de l’actif circulant',
      labelAr: 'ذمم مدينة أخرى للأصول المتداولة',
      amount: sumDebitBalance((r) => r.classNumber === 3 && !r.accountCode.startsWith('31') && !r.accountCode.startsWith('342') && !r.accountCode.startsWith('345')),
    },
  ];
  const totalActifCirculant = roundMad(actifCirculant.reduce((s, l) => s + l.amount, 0));

  const tresorerieActif: BilanLine[] = [
    {
      code: '511',
      labelFr: 'Chèques et valeurs à encaisser',
      labelAr: 'شيكات وأوراق برسم التحصيل',
      amount: Math.max(0, sumDebitBalance((r) => r.accountCode.startsWith('511'))),
    },
    {
      code: '514',
      labelFr: 'Banques, T.G. et C.C.P.',
      labelAr: 'الأبناك',
      amount: Math.max(0, sumDebitBalance((r) => r.accountCode.startsWith('514'))),
    },
    {
      code: '516',
      labelFr: 'Caisse, régies d’avances et accréditifs',
      labelAr: 'الصندوق',
      amount: Math.max(0, sumDebitBalance((r) => r.accountCode.startsWith('516'))),
    },
  ];
  const totalTresorerieActif = roundMad(tresorerieActif.reduce((s, l) => s + l.amount, 0));
  const totalActif = roundMad(totalActifImmobilise + totalActifCirculant + totalTresorerieActif);

  const financementPermanent: BilanLine[] = [
    {
      code: '111-118',
      labelFr: 'Capital social/personnel & réserves',
      labelAr: 'رأس المال والاحتياطيات',
      amount: sumCreditBalance((r) => r.classNumber === 1 && !r.accountCode.startsWith('119') && !r.accountCode.startsWith('14') && !r.accountCode.startsWith('15')),
    },
    {
      code: '119',
      labelFr: "Résultat net de l'exercice",
      labelAr: 'النتيجة الصافية للدورة',
      amount: roundMad(sumCreditBalance((r) => r.accountCode.startsWith('119')) + cpc.netResult),
    },
    {
      code: '14-15',
      labelFr: 'Dettes de financement & provisions',
      labelAr: 'ديون التمويل والمؤونات',
      amount: sumCreditBalance((r) => r.accountCode.startsWith('14') || r.accountCode.startsWith('15')),
    },
  ];
  const totalFinancementPermanent = roundMad(financementPermanent.reduce((s, l) => s + l.amount, 0));

  const passifCirculant: BilanLine[] = [
    {
      code: '441',
      labelFr: 'Fournisseurs et comptes rattachés',
      labelAr: 'الموردون والحسابات الملحقة',
      amount: sumCreditBalance((r) => r.accountCode.startsWith('441')),
    },
    {
      code: '444',
      labelFr: 'Organismes sociaux (CNSS)',
      labelAr: 'هيئات الضمان الاجتماعي',
      amount: sumCreditBalance((r) => r.accountCode.startsWith('444')),
    },
    {
      code: '445',
      labelFr: 'État créditeur (TVA facturée / due, Impôts)',
      labelAr: 'الدولة دائن (الضريبة المفوترة والمستحقة)',
      amount: sumCreditBalance((r) => r.accountCode.startsWith('445')),
    },
    {
      code: '44-49',
      labelFr: 'Autres créanciers & comptes de régularisation',
      labelAr: 'دائنون آخرون',
      amount: sumCreditBalance((r) => r.classNumber === 4 && !r.accountCode.startsWith('441') && !r.accountCode.startsWith('444') && !r.accountCode.startsWith('445')),
    },
  ];
  const totalPassifCirculant = roundMad(passifCirculant.reduce((s, l) => s + l.amount, 0));

  const bankNet = sumDebitBalance((r) => r.accountCode.startsWith('514'));
  const cashNet = sumDebitBalance((r) => r.accountCode.startsWith('516'));
  const tresoreriePassif: BilanLine[] = [
    {
      code: '55',
      labelFr: 'Banques (soldes créditeurs) & crédits de trésorerie',
      labelAr: 'أبناك (أرصدة دائنة) وقروض الخزينة',
      amount: roundMad((bankNet < 0 ? Math.abs(bankNet) : 0) + (cashNet < 0 ? Math.abs(cashNet) : 0) + sumCreditBalance((r) => r.accountCode.startsWith('55'))),
    },
  ];
  const totalTresoreriePassif = roundMad(tresoreriePassif.reduce((s, l) => s + l.amount, 0));
  const totalPassif = roundMad(totalFinancementPermanent + totalPassifCirculant + totalTresoreriePassif);

  return {
    actifImmobilise,
    totalActifImmobilise,
    actifCirculant,
    totalActifCirculant,
    tresorerieActif,
    totalTresorerieActif,
    totalActif,
    financementPermanent,
    totalFinancementPermanent,
    passifCirculant,
    totalPassifCirculant,
    tresoreriePassif,
    totalTresoreriePassif,
    totalPassif,
    isBalanced: Math.abs(roundMad(totalActif - totalPassif)) < 0.05,
  };
}

export function getVatPeriodRange(
  year: number,
  periodicity: MoroccanVatPeriodicity,
  periodIndex: number
): { periodKey: string; startDate: string; endDate: string } {
  const safeYear = Math.max(2000, Math.min(2100, Math.floor(year || new Date().getFullYear())));
  if (periodicity === 'quarterly') {
    const q = Math.max(1, Math.min(4, Math.floor(periodIndex || 1)));
    const startMonth = (q - 1) * 3 + 1;
    const endMonth = startMonth + 2;
    const lastDay = new Date(safeYear, endMonth, 0).getDate();
    return {
      periodKey: `${safeYear}-Q${q}`,
      startDate: `${safeYear}-${String(startMonth).padStart(2, '0')}-01`,
      endDate: `${safeYear}-${String(endMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
    };
  }
  const m = Math.max(1, Math.min(12, Math.floor(periodIndex || 1)));
  const lastDay = new Date(safeYear, m, 0).getDate();
  return {
    periodKey: `${safeYear}-M${String(m).padStart(2, '0')}`,
    startDate: `${safeYear}-${String(m).padStart(2, '0')}-01`,
    endDate: `${safeYear}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function computeVatDeclarationReport(
  entries: AccountingEntry[],
  taxSettings: MoroccanTaxSettings,
  declarations: TaxDeclarationRecord[],
  year: number,
  periodicity: MoroccanVatPeriodicity,
  periodIndex: number
): VatDeclarationReport {
  const { periodKey, startDate, endDate } = getVatPeriodRange(year, periodicity, periodIndex);
  const prorataFactor = Math.min(100, Math.max(0, taxSettings.vatProrata ?? 100)) / 100;
  const collectedMap = new Map<number, { baseHt: number; vatAmount: number }>();
  const deductionSchedule: VatDeductionRow[] = [];

  const addCollected = (rate: number, baseHt: number, vat: number) => {
    const safeRate = Number.isFinite(rate) ? rate : taxSettings.defaultSalesVatRate;
    const existing = collectedMap.get(safeRate) || { baseHt: 0, vatAmount: 0 };
    existing.baseHt = roundMad(existing.baseHt + baseHt);
    existing.vatAmount = roundMad(existing.vatAmount + vat);
    collectedMap.set(safeRate, existing);
  };

  for (const entry of entries) {
    const inPeriod = entry.entryDate >= startDate && entry.entryDate <= endDate;
    if (!inPeriod) continue;

    // 1) TVA Facturée (Collectée)
    if (taxSettings.vatRegime === 'debit') {
      // Régime Débit : fait générateur = facturation (comptes 4455 en VT/OD)
      const vatLines = entry.lines.filter((l) => l.accountCode === '4455');
      for (const l of vatLines) {
        const vatDelta = roundMad(l.credit - l.debit);
        if (Math.abs(vatDelta) < 0.001) continue;
        const rate = l.tvaRate || taxSettings.defaultSalesVatRate || 20;
        const baseHt = rate > 0 ? roundMad((vatDelta * 100) / rate) : 0;
        addCollected(rate, baseHt, vatDelta);
      }
    } else {
      // Régime Encaissement (Droit commun marocain)
      if (entry.journalCode === 'VT') {
        const vatLines = entry.lines.filter((l) => l.accountCode === '4455');
        const hasClientCreditReceivable = entry.lines.some(
          (l) => l.accountCode.startsWith('3421') && l.debit > 0
        );
        const totalEntryDebit = entry.lines.reduce((s, l) => s + l.debit, 0);
        const immediatePaidDebit = entry.lines
          .filter((l) => l.accountCode.startsWith('5141') || l.accountCode.startsWith('5161'))
          .reduce((s, l) => s + l.debit, 0);

        // If immediate cash/card/transfer or partial immediate payment, only count encashed ratio
        const ratio =
          !hasClientCreditReceivable
            ? 1
            : totalEntryDebit > 0 && immediatePaidDebit > 0
              ? Math.min(1, immediatePaidDebit / totalEntryDebit)
              : 0;

        if (ratio > 0) {
          for (const l of vatLines) {
            const vatDelta = roundMad((l.credit - l.debit) * ratio);
            if (Math.abs(vatDelta) < 0.001) continue;
            const rate = l.tvaRate || taxSettings.defaultSalesVatRate || 20;
            const baseHt = rate > 0 ? roundMad((vatDelta * 100) / rate) : 0;
            addCollected(rate, baseHt, vatDelta);
          }
        }
      } else if (entry.journalCode === 'CA' || entry.journalCode === 'BQ') {
        // Règlements clients (crédit 3421 ou encaissement chèques/effets 5111/5113/3425 vers 5141/5161)
        const settledLines = entry.lines.filter(
          (l) =>
            (l.accountCode.startsWith('3421') ||
              l.accountCode.startsWith('5111') ||
              l.accountCode.startsWith('5113') ||
              l.accountCode.startsWith('3425')) &&
            l.credit > 0
        );
        // Only count if entry actually hits treasury 5141 or 5161 on debit side
        const hitsRealTreasury = entry.lines.some(
          (l) => (l.accountCode.startsWith('5141') || l.accountCode.startsWith('5161')) && l.debit > 0
        );
        if (hitsRealTreasury) {
          for (const l of settledLines) {
            const rate = l.tvaRate || taxSettings.defaultSalesVatRate || 0;
            if (rate <= 0) continue;
            const ttc = roundMad(l.credit);
            const ht = roundMad(ttc / (1 + rate / 100));
            const vat = roundMad(ttc - ht);
            addCollected(rate, ht, vat);
          }
        }
      } else if (entry.journalCode === 'OD' && entry.sourceType !== 'vat_liquidation') {
        const vatLines = entry.lines.filter((l) => l.accountCode === '4455');
        for (const l of vatLines) {
          const vatDelta = roundMad(l.credit - l.debit);
          if (Math.abs(vatDelta) < 0.001) continue;
          const rate = l.tvaRate || taxSettings.defaultSalesVatRate || 20;
          const baseHt = rate > 0 ? roundMad((vatDelta * 100) / rate) : 0;
          addCollected(rate, baseHt, vatDelta);
        }
      }
    }

    // 2) TVA Récupérable (Relevé de déductions DGI)
    const vatDeductibleLines = entry.lines.filter(
      (l) => (l.accountCode === '34551' || l.accountCode === '34552') && l.debit > 0
    );
    if (vatDeductibleLines.length > 0 && entry.sourceType !== 'vat_liquidation') {
      const isCreditPurchase =
        taxSettings.vatRegime === 'encaissement' &&
        entry.paymentMethod === 'credit' &&
        entry.journalCode === 'AC';
      // In encaissement regime, only paid purchases are deductible immediately (credit purchases wait for supplier payment)
      if (!isCreditPurchase) {
        const chargeOrImmobHt = entry.lines
          .filter((l) => l.accountCode.startsWith('6') || l.accountCode.startsWith('2'))
          .reduce((s, l) => s + l.debit - l.credit, 0);
        const supplierLine = entry.lines.find((l) => l.thirdPartyName || l.accountCode.startsWith('4411'));

        for (const l of vatDeductibleLines) {
          const vatAmt = roundMad(l.debit - l.credit);
          if (vatAmt <= 0) continue;
          const rate = l.tvaRate || 20;
          const ht =
            chargeOrImmobHt > 0
              ? roundMad(chargeOrImmobHt)
              : rate > 0
                ? roundMad((vatAmt * 100) / rate)
                : 0;
          const deductibleAmt = roundMad(vatAmt * prorataFactor);
          deductionSchedule.push({
            pieceNumber: entry.pieceNumber || entry.entryNumber,
            invoiceDate: entry.entryDate,
            paymentDate: entry.entryDate,
            paymentMethod: entry.paymentMethod || 'cash',
            supplierId: supplierLine?.thirdPartyId || l.thirdPartyId || '',
            supplierName: supplierLine?.thirdPartyName || l.thirdPartyName || 'Fournisseur divers',
            supplierIf: supplierLine?.thirdPartyIf || l.thirdPartyIf || '',
            supplierIce: supplierLine?.thirdPartyIce || l.thirdPartyIce || '',
            designation: entry.label,
            category: l.accountCode === '34551' ? 'immob' : 'charges',
            amountHt: ht,
            vatRate: rate,
            vatAmount: vatAmt,
            deductibleVatAmount: deductibleAmt,
            amountTtc: roundMad(ht + vatAmt),
            sourceType: entry.sourceType || 'journal',
            sourceId: entry.sourceId || entry.id,
          });
        }
      }
    }
  }

  // Also include supplier payments on 4411 in encaissement mode when settled in CA/BQ with tvaRate
  if (taxSettings.vatRegime === 'encaissement') {
    for (const entry of entries) {
      if (entry.entryDate < startDate || entry.entryDate > endDate) continue;
      if (entry.journalCode !== 'CA' && entry.journalCode !== 'BQ') continue;
      const supplierSettledLines = entry.lines.filter(
        (l) => l.accountCode.startsWith('4411') && l.debit > 0 && (l.tvaAmount > 0 || l.tvaRate > 0)
      );
      for (const l of supplierSettledLines) {
        const rate = l.tvaRate || 20;
        const vatAmt = l.tvaAmount > 0 ? roundMad(l.tvaAmount) : roundMad((l.debit * rate) / (100 + rate));
        if (vatAmt <= 0) continue;
        const ht = roundMad(l.debit - vatAmt);
        const deductibleAmt = roundMad(vatAmt * prorataFactor);
        deductionSchedule.push({
          pieceNumber: entry.pieceNumber || entry.entryNumber,
          invoiceDate: entry.entryDate,
          paymentDate: entry.entryDate,
          paymentMethod: entry.paymentMethod || (entry.journalCode === 'CA' ? 'cash' : 'transfer'),
          supplierId: l.thirdPartyId || '',
          supplierName: l.thirdPartyName || 'Fournisseur',
          supplierIf: l.thirdPartyIf || '',
          supplierIce: l.thirdPartyIce || '',
          designation: entry.label,
          category: 'charges',
          amountHt: ht,
          vatRate: rate,
          vatAmount: vatAmt,
          deductibleVatAmount: deductibleAmt,
          amountTtc: roundMad(l.debit),
          sourceType: entry.sourceType || 'payment',
          sourceId: entry.sourceId || entry.id,
        });
      }
    }
  }

  const standardRates = [20, 14, 10, 7, 0];
  for (const r of standardRates) {
    if (!collectedMap.has(r) && r !== 0) {
      collectedMap.set(r, { baseHt: 0, vatAmount: 0 });
    }
  }

  const collectedByRate: VatRateBreakdown[] = Array.from(collectedMap.entries())
    .sort(([a], [b]) => b - a)
    .map(([rate, val]) => ({
      rate,
      baseHt: roundMad(val.baseHt),
      vatAmount: roundMad(val.vatAmount),
      totalTtc: roundMad(val.baseHt + val.vatAmount),
    }));

  const totalCollectedHt = roundMad(collectedByRate.reduce((s, r) => s + r.baseHt, 0));
  const totalCollectedVat = roundMad(collectedByRate.reduce((s, r) => s + r.vatAmount, 0));

  const deductibleImmobVat = roundMad(
    deductionSchedule
      .filter((d) => d.category === 'immob')
      .reduce((s, d) => s + d.deductibleVatAmount, 0)
  );
  const deductibleChargesVat = roundMad(
    deductionSchedule
      .filter((d) => d.category === 'charges')
      .reduce((s, d) => s + d.deductibleVatAmount, 0)
  );
  const totalDeductibleVat = roundMad(deductibleImmobVat + deductibleChargesVat);

  // Determine previous credit from prior filed/saved period if available
  const sortedPrior = [...declarations]
    .filter((d) => d.endDate < startDate)
    .sort((a, b) => b.endDate.localeCompare(a.endDate));
  const previousCredit =
    sortedPrior.length > 0
      ? roundMad(sortedPrior[0].creditReport)
      : roundMad(taxSettings.carriedVatCredit || 0);

  const rawDiff = roundMad(totalCollectedVat - totalDeductibleVat - previousCredit);
  const vatNetDue = rawDiff > 0 ? rawDiff : 0;
  const creditToCarryForward = rawDiff < 0 ? Math.abs(rawDiff) : 0;
  const savedDeclaration = declarations.find((d) => d.periodKey === periodKey) || null;

  return {
    periodKey,
    year,
    periodicity,
    periodIndex,
    startDate,
    endDate,
    vatRegime: taxSettings.vatRegime,
    vatProrata: taxSettings.vatProrata,
    collectedByRate,
    totalCollectedHt,
    totalCollectedVat,
    deductibleChargesVat,
    deductibleImmobVat,
    totalDeductibleVat,
    previousCredit,
    vatNetDue,
    creditToCarryForward,
    deductionSchedule,
    savedDeclaration,
  };
}

export function computeCorporateTaxSummary(
  cpc: CpcSummary,
  taxSettings: MoroccanTaxSettings
): CorporateTaxSummary {
  const turnoverHt = Math.max(0, roundMad(cpc.totalOperatingProducts));
  const accountingProfit = roundMad(cpc.resultBeforeTax);
  const minBase = roundMad(turnoverHt + Math.max(0, cpc.financialProducts));

  if (taxSettings.corporateTaxMode === 'auto_entrepreneur') {
    const tax = roundMad(turnoverHt * 0.01);
    const netBalance = Math.max(0, roundMad(tax - taxSettings.acomptesPaid - taxSettings.rasAmount));
    const excess = Math.max(0, roundMad(taxSettings.acomptesPaid + taxSettings.rasAmount - tax));
    return {
      mode: 'auto_entrepreneur',
      fiscalYear: taxSettings.fiscalYear,
      turnoverHt,
      accountingProfit,
      estimatedIsOrIr: tax,
      effectiveRateLabel: '1% CA (Commerce / Artisanat)',
      minContributionBase: turnoverHt,
      minContributionAmount: 0,
      taxDueBeforeCredits: tax,
      acomptesPaid: taxSettings.acomptesPaid,
      rasAmount: taxSettings.rasAmount,
      netBalanceDue: netBalance,
      excessCredit: excess,
      quarterlyInstallment: roundMad(tax / 4),
    };
  }

  if (taxSettings.corporateTaxMode === 'ir') {
    // Barème IR Maroc (LF 2025)
    const taxable = Math.max(0, accountingProfit);
    let ir = 0;
    let rateLabel = '0%';
    if (taxable <= 40000) {
      ir = 0;
      rateLabel = '0% (≤ 40 000 MAD)';
    } else if (taxable <= 60000) {
      ir = roundMad(taxable * 0.1 - 4000);
      rateLabel = '10% (Tranche 40k–60k)';
    } else if (taxable <= 80000) {
      ir = roundMad(taxable * 0.2 - 10000);
      rateLabel = '20% (Tranche 60k–80k)';
    } else if (taxable <= 100000) {
      ir = roundMad(taxable * 0.3 - 18000);
      rateLabel = '30% (Tranche 80k–100k)';
    } else if (taxable <= 180000) {
      ir = roundMad(taxable * 0.34 - 22000);
      rateLabel = '34% (Tranche 100k–180k)';
    } else {
      ir = roundMad(taxable * 0.37 - 27400);
      rateLabel = '37% (> 180 000 MAD)';
    }
    const minCm = roundMad(Math.max(1500, minBase * ((taxSettings.minContributionRate || 0.25) / 100)));
    const taxDue = Math.max(ir, minBase > 0 ? minCm : 0);
    const netBalance = Math.max(0, roundMad(taxDue - taxSettings.acomptesPaid - taxSettings.rasAmount));
    const excess = Math.max(0, roundMad(taxSettings.acomptesPaid + taxSettings.rasAmount - taxDue));
    return {
      mode: 'ir',
      fiscalYear: taxSettings.fiscalYear,
      turnoverHt,
      accountingProfit,
      estimatedIsOrIr: ir,
      effectiveRateLabel: rateLabel,
      minContributionBase: minBase,
      minContributionAmount: minBase > 0 ? minCm : 0,
      taxDueBeforeCredits: taxDue,
      acomptesPaid: taxSettings.acomptesPaid,
      rasAmount: taxSettings.rasAmount,
      netBalanceDue: netBalance,
      excessCredit: excess,
      quarterlyInstallment: roundMad(taxDue / 4),
    };
  }

  // IS Maroc (taux cible 20% jusqu'à 100M MAD de bénéfice net)
  const taxable = Math.max(0, accountingProfit);
  const isRate = taxable >= 100_000_000 ? 0.35 : 0.2;
  const estimatedIs = roundMad(taxable * isRate);
  const minCm = roundMad(Math.max(3000, minBase * ((taxSettings.minContributionRate || 0.25) / 100)));
  const taxDue = Math.max(estimatedIs, minBase > 0 || taxable > 0 ? minCm : 0);
  const netBalance = Math.max(0, roundMad(taxDue - taxSettings.acomptesPaid - taxSettings.rasAmount));
  const excess = Math.max(0, roundMad(taxSettings.acomptesPaid + taxSettings.rasAmount - taxDue));

  return {
    mode: 'is',
    fiscalYear: taxSettings.fiscalYear,
    turnoverHt,
    accountingProfit,
    estimatedIsOrIr: estimatedIs,
    effectiveRateLabel: `${Math.round(isRate * 100)}% (IS Maroc)`,
    minContributionBase: minBase,
    minContributionAmount: minBase > 0 || taxable > 0 ? minCm : 0,
    taxDueBeforeCredits: taxDue,
    acomptesPaid: taxSettings.acomptesPaid,
    rasAmount: taxSettings.rasAmount,
    netBalanceDue: netBalance,
    excessCredit: excess,
    quarterlyInstallment: roundMad(taxDue / 4),
  };
}
