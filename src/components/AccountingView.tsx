import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Landmark,
  Layers,
  Link2,
  Plus,
  Printer,
  RefreshCw,
  Scale,
  Settings2,
  ShieldCheck,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import type {
  AccountingEntryLineInput,
  AccountingJournalCode,
  AccountingWorkspacePayload,
  Customer,
  Language,
  MoroccanCorporateTaxMode,
  MoroccanLegalForm,
  MoroccanTaxSettings,
  MoroccanVatPeriodicity,
  MoroccanVatRegime,
  PcgmAccount,
  PcgmNormalBalance,
  ShopSettings,
  Supplier,
} from '../types';
import { formatCurrency, formatNumber } from '../i18n';
import {
  createAccountingEntryApi,
  createPcgmAccountApi,
  declareVatPeriodApi,
  deleteAccountingEntryApi,
  deletePcgmAccountApi,
  deleteVatDeclarationApi,
  fetchAccountingWorkspaceApi,
  lettrageLinesApi,
  saveTaxSettingsApi,
  syncAccountingApi,
} from '../utils/api';
import {
  computeBalanceGenerale,
  computeBilanSummary,
  computeCorporateTaxSummary,
  computeCpcSummary,
  computeGrandLivre,
  computeVatDeclarationReport,
  filterAccountingEntries,
  getDefaultTaxSettings,
  getJournalDisplayName,
  roundMad,
} from '../utils/moroccanAccounting';
import {
  buildAccountantExcelBlob,
  buildSageCielCsvBlob,
  buildSimplTvaXmlBlob,
  printAccountingStatementPdf,
} from '../utils/accountingExport';
import { saveOrShareBlob } from '../utils/download';

interface AccountingViewProps {
  lang: Language;
  currency: string;
  settings: ShopSettings;
  customers: Customer[];
  suppliers: Supplier[];
  canDeleteRecords?: boolean;
  onSettingsUpdated?: (next: ShopSettings) => void;
  onOpenSuppliers?: () => void;
  onNotify?: (message: string, tone?: 'success' | 'warning') => void;
}

type AccountingTab =
  | 'dashboard'
  | 'journals'
  | 'ledger'
  | 'vat'
  | 'statements'
  | 'exports_settings';

type LedgerSubTab = 'balance' | 'grand_livre' | 'lettrage' | 'pcgm';

const JOURNAL_CODES: AccountingJournalCode[] = ['VT', 'AC', 'CA', 'BQ', 'OD'];
const VAT_RATES = [20, 14, 10, 7, 0];

export function AccountingView({
  lang,
  currency,
  settings,
  customers,
  suppliers,
  canDeleteRecords = true,
  onSettingsUpdated,
  onOpenSuppliers,
  onNotify,
}: AccountingViewProps) {
  const isAr = lang === 'ar';
  const [workspace, setWorkspace] = useState<AccountingWorkspacePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<AccountingTab>('dashboard');

  // Journals filters
  const [journalFilter, setJournalFilter] = useState<AccountingJournalCode | 'ALL'>('ALL');
  const [journalSearch, setJournalSearch] = useState('');
  const [journalStartDate, setJournalStartDate] = useState('');
  const [journalEndDate, setJournalEndDate] = useState('');
  const [pendingDeleteEntryId, setPendingDeleteEntryId] = useState<string | null>(null);

  // Manual Entry Modal
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entryJournal, setEntryJournal] = useState<AccountingJournalCode>('OD');
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [entryPiece, setEntryPiece] = useState('');
  const [entryLabel, setEntryLabel] = useState('');
  const [entryPaymentMethod, setEntryPaymentMethod] = useState('transfer');
  const [entryLines, setEntryLines] = useState<AccountingEntryLineInput[]>([
    { accountCode: '6131', debit: 0, credit: 0, tvaRate: 0 },
    { accountCode: '5141', debit: 0, credit: 0, tvaRate: 0 },
  ]);
  const [savingEntry, setSavingEntry] = useState(false);

  // Ledger / Balance / Lettrage / PCGM
  const [ledgerSubTab, setLedgerSubTab] = useState<LedgerSubTab>('balance');
  const [balanceClassFilter, setBalanceClassFilter] = useState<number | 'ALL'>('ALL');
  const [ledgerStartDate, setLedgerStartDate] = useState('');
  const [ledgerEndDate, setLedgerEndDate] = useState('');
  const [selectedLedgerAccount, setSelectedLedgerAccount] = useState<string>('ALL');

  // Lettrage state
  const [lettrageAccountPrefix, setLettrageAccountPrefix] = useState<'3421' | '4411'>('3421');
  const [lettrageThirdPartyId, setLettrageThirdPartyId] = useState<string>('ALL');
  const [lettrageStatusFilter, setLettrageStatusFilter] = useState<'unlettered' | 'lettered' | 'all'>('unlettered');
  const [selectedLineIds, setSelectedLineIds] = useState<string[]>([]);
  const [lettrageBusy, setLettrageBusy] = useState(false);

  // PCGM management
  const [pcgmSearch, setPcgmSearch] = useState('');
  const [newAccCode, setNewAccCode] = useState('');
  const [newAccLabelFr, setNewAccLabelFr] = useState('');
  const [newAccLabelAr, setNewAccLabelAr] = useState('');
  const [newAccNormal, setNewAccNormal] = useState<PcgmNormalBalance>('debit');
  const [savingAccount, setSavingAccount] = useState(false);

  // VAT Declaration period
  const now = useMemo(() => new Date(), []);
  const [vatYear, setVatYear] = useState<number>(() => now.getFullYear());
  const [vatPeriodIndex, setVatPeriodIndex] = useState<number>(() => now.getMonth() + 1);
  const [declaringVat, setDeclaringVat] = useState(false);

  // Statements period
  const [statementYear, setStatementYear] = useState<number>(() => now.getFullYear());

  // Settings form state
  const [taxForm, setTaxForm] = useState<MoroccanTaxSettings>(() => getDefaultTaxSettings());
  const [legalFormFields, setLegalFormFields] = useState({
    storeName: settings.storeName || '',
    companyIce: settings.companyIce || '',
    companyIf: settings.companyIf || '',
    companyRc: settings.companyRc || '',
    companyCnss: settings.companyCnss || '',
    companyAddress: settings.companyAddress || '',
  });
  const [savingTaxSettings, setSavingTaxSettings] = useState(false);

  const loadWorkspace = useCallback(async (sync = true) => {
    try {
      setError('');
      const data = await fetchAccountingWorkspaceApi(sync);
      setWorkspace(data);
      setTaxForm(data.taxSettings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur chargement comptabilité');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace(true);
  }, [loadWorkspace]);

  useEffect(() => {
    setLegalFormFields({
      storeName: settings.storeName || '',
      companyIce: settings.companyIce || '',
      companyIf: settings.companyIf || '',
      companyRc: settings.companyRc || '',
      companyCnss: settings.companyCnss || '',
      companyAddress: settings.companyAddress || '',
    });
  }, [
    settings.storeName,
    settings.companyIce,
    settings.companyIf,
    settings.companyRc,
    settings.companyCnss,
    settings.companyAddress,
  ]);

  // Adjust vatPeriodIndex if periodicity changes
  useEffect(() => {
    const periodicity = workspace?.taxSettings.vatPeriodicity || 'monthly';
    if (periodicity === 'quarterly' && vatPeriodIndex > 4) {
      setVatPeriodIndex(Math.ceil(vatPeriodIndex / 3));
    }
  }, [workspace?.taxSettings.vatPeriodicity, vatPeriodIndex]);

  const handleSync = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const data = await syncAccountingApi();
      setWorkspace(data);
      onNotify?.(
        isAr
          ? 'تمت مزامنة القيود المحاسبية بنجاح.'
          : 'Écritures comptables synchronisées avec vos ventes, achats et caisse.'
      );
    } catch {
      onNotify?.(
        isAr ? 'تعذر تحديث القيود المحاسبية.' : 'Erreur lors de la synchronisation comptable.',
        'warning'
      );
    } finally {
      setSyncing(false);
    }
  };

  const accounts = useMemo(() => workspace?.accounts || [], [workspace?.accounts]);
  const entries = useMemo(() => workspace?.entries || [], [workspace?.entries]);
  const taxSettings = useMemo(
    () => workspace?.taxSettings || getDefaultTaxSettings(),
    [workspace?.taxSettings]
  );
  const declarations = useMemo(() => workspace?.declarations || [], [workspace?.declarations]);

  const filteredEntries = useMemo(
    () =>
      filterAccountingEntries(entries, {
        journalCode: journalFilter,
        startDate: journalStartDate || undefined,
        endDate: journalEndDate || undefined,
        query: journalSearch,
      }),
    [entries, journalFilter, journalStartDate, journalEndDate, journalSearch]
  );

  const balanceRows = useMemo(
    () =>
      computeBalanceGenerale(entries, accounts, {
        startDate: ledgerStartDate || undefined,
        endDate: ledgerEndDate || undefined,
        classFilter: balanceClassFilter,
      }),
    [entries, accounts, ledgerStartDate, ledgerEndDate, balanceClassFilter]
  );

  const balanceTotals = useMemo(
    () =>
      balanceRows.reduce(
        (acc, r) => ({
          mvtDebit: roundMad(acc.mvtDebit + r.movementDebit),
          mvtCredit: roundMad(acc.mvtCredit + r.movementCredit),
          closeDebit: roundMad(acc.closeDebit + r.closingDebit),
          closeCredit: roundMad(acc.closeCredit + r.closingCredit),
        }),
        { mvtDebit: 0, mvtCredit: 0, closeDebit: 0, closeCredit: 0 }
      ),
    [balanceRows]
  );

  const grandLivreGroups = useMemo(
    () =>
      computeGrandLivre(entries, accounts, {
        startDate: ledgerStartDate || undefined,
        endDate: ledgerEndDate || undefined,
        accountCode: selectedLedgerAccount !== 'ALL' ? selectedLedgerAccount : undefined,
      }),
    [entries, accounts, ledgerStartDate, ledgerEndDate, selectedLedgerAccount]
  );

  const vatReport = useMemo(
    () =>
      computeVatDeclarationReport(
        entries,
        taxSettings,
        declarations,
        vatYear,
        taxSettings.vatPeriodicity,
        vatPeriodIndex
      ),
    [entries, taxSettings, declarations, vatYear, vatPeriodIndex]
  );

  const statementStart = `${statementYear}-01-01`;
  const statementEnd = `${statementYear}-12-31`;

  const cpcSummary = useMemo(
    () =>
      computeCpcSummary(entries, accounts, {
        startDate: statementStart,
        endDate: statementEnd,
      }),
    [entries, accounts, statementStart, statementEnd]
  );

  const bilanSummary = useMemo(
    () =>
      computeBilanSummary(entries, accounts, {
        endDate: statementEnd,
      }),
    [entries, accounts, statementEnd]
  );

  const corporateTaxSummary = useMemo(
    () => computeCorporateTaxSummary(cpcSummary, taxSettings),
    [cpcSummary, taxSettings]
  );

  // Dashboard KPI aggregates
  const dashboardMetrics = useMemo(() => {
    const yearStart = `${taxSettings.fiscalYear}-01-01`;
    const yearEnd = `${taxSettings.fiscalYear}-12-31`;
    const ytdCpc = computeCpcSummary(entries, accounts, { startDate: yearStart, endDate: yearEnd });
    const fullBalance = computeBalanceGenerale(entries, accounts, { endDate: yearEnd });
    const getNetDebit = (prefix: string) =>
      roundMad(
        fullBalance
          .filter((r) => r.accountCode.startsWith(prefix))
          .reduce((s, r) => s + r.closingDebit - r.closingCredit, 0)
      );
    const getNetCredit = (prefix: string) =>
      roundMad(
        fullBalance
          .filter((r) => r.accountCode.startsWith(prefix))
          .reduce((s, r) => s + r.closingCredit - r.closingDebit, 0)
      );

    return {
      caHt: ytdCpc.totalOperatingProducts,
      operatingResult: ytdCpc.operatingResult,
      treasury: roundMad(getNetDebit('514') + getNetDebit('516')),
      receivables: Math.max(0, getNetDebit('3421')),
      payables: Math.max(0, getNetCredit('4411')),
      collectedVat: vatReport.totalCollectedVat,
      deductibleVat: vatReport.totalDeductibleVat,
      vatNetDue: vatReport.vatNetDue,
      vatCredit: vatReport.creditToCarryForward,
    };
  }, [entries, accounts, taxSettings.fiscalYear, vatReport]);

  // Lettrage lines list
  const lettrageRows = useMemo(() => {
    const list: Array<{
      lineId: string;
      entryDate: string;
      journalCode: AccountingJournalCode;
      pieceNumber: string;
      entryLabel: string;
      accountCode: string;
      thirdPartyId: string;
      thirdPartyName: string;
      debit: number;
      credit: number;
      letterCode: string;
    }> = [];

    for (const entry of entries) {
      for (const line of entry.lines) {
        if (!line.accountCode.startsWith(lettrageAccountPrefix)) continue;
        if (lettrageThirdPartyId !== 'ALL' && line.thirdPartyId !== lettrageThirdPartyId) continue;
        if (lettrageStatusFilter === 'unlettered' && line.letterCode) continue;
        if (lettrageStatusFilter === 'lettered' && !line.letterCode) continue;
        list.push({
          lineId: line.id,
          entryDate: entry.entryDate,
          journalCode: entry.journalCode,
          pieceNumber: entry.pieceNumber || entry.entryNumber,
          entryLabel: entry.label,
          accountCode: line.accountCode,
          thirdPartyId: line.thirdPartyId,
          thirdPartyName: line.thirdPartyName || (lettrageAccountPrefix === '3421' ? 'Client divers' : 'Fournisseur divers'),
          debit: roundMad(line.debit),
          credit: roundMad(line.credit),
          letterCode: line.letterCode,
        });
      }
    }
    return list.sort((a, b) => b.entryDate.localeCompare(a.entryDate));
  }, [entries, lettrageAccountPrefix, lettrageThirdPartyId, lettrageStatusFilter]);

  const lettrageSelectionStats = useMemo(() => {
    const selectedSet = new Set(selectedLineIds);
    const selected = lettrageRows.filter((r) => selectedSet.has(r.lineId));
    const debit = roundMad(selected.reduce((s, r) => s + r.debit, 0));
    const credit = roundMad(selected.reduce((s, r) => s + r.credit, 0));
    const diff = roundMad(Math.abs(debit - credit));
    const hasLettered = selected.some((r) => Boolean(r.letterCode));
    return {
      count: selected.length,
      debit,
      credit,
      diff,
      balanced: selected.length >= 2 && diff < 0.01 && debit > 0,
      hasLettered,
    };
  }, [lettrageRows, selectedLineIds]);

  const handlePerformLettrage = async (action: 'letter' | 'unletter') => {
    if (selectedLineIds.length === 0 || lettrageBusy) return;
    setLettrageBusy(true);
    try {
      const res = await lettrageLinesApi(selectedLineIds, action);
      setWorkspace(res.workspace);
      setSelectedLineIds([]);
      onNotify?.(
        action === 'letter'
          ? `${isAr ? 'تم التطابق بالرمز' : 'Lettrage validé'} (${res.letterCode || ''})`
          : isAr
            ? 'تم إلغاء التطابق بنجاح'
            : 'Délettrage effectué'
      );
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Erreur lettrage',
        'warning'
      );
    } finally {
      setLettrageBusy(false);
    }
  };

  // Manual Entry balance math
  const entryFormTotals = useMemo(() => {
    const totalDebit = roundMad(entryLines.reduce((s, l) => s + (Number(l.debit) || 0), 0));
    const totalCredit = roundMad(entryLines.reduce((s, l) => s + (Number(l.credit) || 0), 0));
    const diff = roundMad(Math.abs(totalDebit - totalCredit));
    return {
      totalDebit,
      totalCredit,
      diff,
      isBalanced: totalDebit > 0 && diff < 0.01 && entryLines.length >= 2,
    };
  }, [entryLines]);

  const handleSaveManualEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryFormTotals.isBalanced || !entryLabel.trim() || savingEntry) return;
    setSavingEntry(true);
    try {
      const cleanedLines = entryLines
        .filter((l) => l.accountCode.trim() && ((Number(l.debit) || 0) > 0 || (Number(l.credit) || 0) > 0))
        .map((l) => {
          const acc = accounts.find((a) => a.code === l.accountCode);
          return {
            ...l,
            accountLabel: acc ? (isAr ? acc.labelAr || acc.labelFr : acc.labelFr) : l.accountLabel,
            debit: roundMad(Number(l.debit) || 0),
            credit: roundMad(Number(l.credit) || 0),
            tvaRate: Number(l.tvaRate) || 0,
          };
        });
      const updated = await createAccountingEntryApi({
        journalCode: entryJournal,
        entryDate,
        pieceNumber: entryPiece.trim(),
        label: entryLabel.trim(),
        paymentMethod: entryPaymentMethod,
        isValidated: true,
        lines: cleanedLines,
      });
      setWorkspace(updated);
      setEntryModalOpen(false);
      setEntryPiece('');
      setEntryLabel('');
      setEntryLines([
        { accountCode: '6131', debit: 0, credit: 0, tvaRate: 0 },
        { accountCode: '5141', debit: 0, credit: 0, tvaRate: 0 },
      ]);
      onNotify?.(isAr ? 'تم تسجيل القيد المحاسبي بنجاح.' : 'Écriture comptable enregistrée.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Erreur saisie écriture', 'warning');
    } finally {
      setSavingEntry(false);
    }
  };

  const handleDeleteEntry = async (id: string) => {
    try {
      const updated = await deleteAccountingEntryApi(id);
      setWorkspace(updated);
      setPendingDeleteEntryId(null);
      onNotify?.(isAr ? 'تم حذف القيد اليدوي.' : 'Écriture manuelle supprimée.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Erreur suppression', 'warning');
    }
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccCode.trim() || !newAccLabelFr.trim() || savingAccount) return;
    setSavingAccount(true);
    try {
      const updatedAccounts = await createPcgmAccountApi({
        code: newAccCode.trim(),
        labelFr: newAccLabelFr.trim(),
        labelAr: newAccLabelAr.trim() || newAccLabelFr.trim(),
        classNumber: Number(newAccCode.trim().charAt(0)) || 6,
        normalBalance: newAccNormal,
      });
      setWorkspace((prev) => (prev ? { ...prev, accounts: updatedAccounts } : prev));
      setNewAccCode('');
      setNewAccLabelFr('');
      setNewAccLabelAr('');
      onNotify?.(isAr ? 'تمت إضافة الحساب بنجاح.' : 'Compte PCGM ajouté.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Erreur création compte', 'warning');
    } finally {
      setSavingAccount(false);
    }
  };

  const handleDeleteAccount = async (code: string) => {
    try {
      const updatedAccounts = await deletePcgmAccountApi(code);
      setWorkspace((prev) => (prev ? { ...prev, accounts: updatedAccounts } : prev));
      onNotify?.(isAr ? 'تم حذف الحساب.' : 'Compte supprimé.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Impossible de supprimer ce compte', 'warning');
    }
  };

  const handleDeclareVat = async (postLiquidationOd: boolean) => {
    if (declaringVat) return;
    setDeclaringVat(true);
    try {
      const updated = await declareVatPeriodApi({
        year: vatYear,
        periodicity: taxSettings.vatPeriodicity,
        periodIndex: vatPeriodIndex,
        status: 'filed',
        postLiquidationOd,
      });
      setWorkspace(updated);
      onNotify?.(
        postLiquidationOd
          ? isAr
            ? 'تم تسجيل التصريح الضريبي وإدراج قيد التصفية (OD).'
            : `Déclaration ${vatReport.periodKey} enregistrée et OD de liquidation comptabilisée.`
          : `${isAr ? 'تم حفظ التصريح' : 'Déclaration enregistrée'} (${vatReport.periodKey}).`
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Erreur déclaration TVA', 'warning');
    } finally {
      setDeclaringVat(false);
    }
  };

  const handleDeleteVatDeclaration = async (id: string) => {
    try {
      const updated = await deleteVatDeclarationApi(id);
      setWorkspace(updated);
      onNotify?.(isAr ? 'تم حذف التصريح الضريبي.' : 'Déclaration TVA supprimée.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Erreur suppression TVA', 'warning');
    }
  };

  const handleSaveTaxSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingTaxSettings) return;
    setSavingTaxSettings(true);
    try {
      const res = await saveTaxSettingsApi({
        ...taxForm,
        ...legalFormFields,
      });
      setWorkspace(res.workspace);
      onSettingsUpdated?.(res.settings);
      onNotify?.(
        isAr
          ? 'تم حفظ الإعدادات الضريبية والقانونية بنجاح.'
          : 'Paramètres fiscaux et mentions légales DGI enregistrés.'
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Erreur enregistrement paramètres', 'warning');
    } finally {
      setSavingTaxSettings(false);
    }
  };

  // Export handlers
  const handleExportExcel = async () => {
    const allBalance = computeBalanceGenerale(entries, accounts);
    const allLedger = computeGrandLivre(entries, accounts);
    const blob = buildAccountantExcelBlob({
      entries,
      balance: allBalance,
      ledger: allLedger,
      vatReport,
      cpc: cpcSummary,
      bilan: bilanSummary,
      settings,
      taxSettings,
    });
    const stamp = new Date().toISOString().slice(0, 10);
    await saveOrShareBlob(blob, `comptabilite-pcgm-maroc-${stamp}.xlsx`, lang);
    onNotify?.(isAr ? 'تم تصدير ملف Excel المحاسبي.' : 'Classeur Excel comptable exporté.');
  };

  const handleExportSageCsv = async () => {
    const blob = buildSageCielCsvBlob(entries, currency || 'MAD');
    const stamp = new Date().toISOString().slice(0, 10);
    await saveOrShareBlob(blob, `import-sage-ciel-jbs-${stamp}.csv`, lang);
    onNotify?.(isAr ? 'تم تصدير ملف Sage/Ciel/JBS.' : 'Export CSV Sage / Ciel / JBS généré.');
  };

  const handleExportSimplTvaXml = async () => {
    const blob = buildSimplTvaXmlBlob(vatReport, settings);
    await saveOrShareBlob(blob, `simpl-tva-${vatReport.periodKey.toLowerCase()}.xml`, lang);
    onNotify?.(isAr ? 'تم تصدير XML Simpl-TVA.' : `Fichier XML Simpl-TVA (${vatReport.periodKey}) généré.`);
  };

  const handlePrintVatPdf = async () => {
    await printAccountingStatementPdf({
      title: `Declaration TVA - ${vatReport.periodKey}`,
      subtitle: `Regime: ${vatReport.vatRegime === 'encaissement' ? 'Encaissement' : 'Debit'} | Du ${vatReport.startDate} au ${vatReport.endDate}`,
      settings,
      taxSettings,
      summaryPairs: [
        { label: 'Chiffre d affaires HT declare', value: `${vatReport.totalCollectedHt.toFixed(2)} MAD` },
        { label: 'Total TVA Facturee (Collectee)', value: `${vatReport.totalCollectedVat.toFixed(2)} MAD` },
        { label: 'TVA Recuperable sur Immobilisations (34551)', value: `${vatReport.deductibleImmobVat.toFixed(2)} MAD` },
        { label: 'TVA Recuperable sur Charges (34552)', value: `${vatReport.deductibleChargesVat.toFixed(2)} MAD` },
        { label: 'Credit TVA anterieur reporte', value: `${vatReport.previousCredit.toFixed(2)} MAD` },
        { label: 'TVA NETTE A PAYER', value: `${vatReport.vatNetDue.toFixed(2)} MAD` },
        { label: 'CREDIT DE TVA A REPORTER', value: `${vatReport.creditToCarryForward.toFixed(2)} MAD` },
      ],
      columns: [
        { label: 'Piece' },
        { label: 'Date' },
        { label: 'Fournisseur' },
        { label: 'IF / ICE' },
        { label: 'HT', align: 'right' },
        { label: 'TVA Ded.', align: 'right' },
      ],
      rows:
        vatReport.deductionSchedule.length > 0
          ? vatReport.deductionSchedule.map((r) => [
              r.pieceNumber,
              r.invoiceDate,
              r.supplierName,
              r.supplierIce || r.supplierIf || '-',
              r.amountHt.toFixed(2),
              r.deductibleVatAmount.toFixed(2),
            ])
          : [['-', '-', 'Aucune deduction sur la periode', '-', '0.00', '0.00']],
      filename: `declaration-tva-${vatReport.periodKey.toLowerCase()}.pdf`,
      lang,
    });
  };

  const handlePrintBalancePdf = async () => {
    await printAccountingStatementPdf({
      title: 'Balance Generale des Comptes (PCGM)',
      subtitle: `${ledgerStartDate || 'Debut'} au ${ledgerEndDate || 'Ce jour'}`,
      settings,
      taxSettings,
      columns: [
        { label: 'Compte' },
        { label: 'Intitule' },
        { label: 'Mvt Debit', align: 'right' },
        { label: 'Mvt Credit', align: 'right' },
        { label: 'Solde Deb.', align: 'right' },
        { label: 'Solde Cred.', align: 'right' },
      ],
      rows: [
        ...balanceRows.map((r) => [
          r.accountCode,
          r.accountLabel,
          r.movementDebit.toFixed(2),
          r.movementCredit.toFixed(2),
          r.closingDebit.toFixed(2),
          r.closingCredit.toFixed(2),
        ]),
        [
          'TOTAL',
          'Totaux Balance',
          balanceTotals.mvtDebit.toFixed(2),
          balanceTotals.mvtCredit.toFixed(2),
          balanceTotals.closeDebit.toFixed(2),
          balanceTotals.closeCredit.toFixed(2),
        ],
      ],
      filename: `balance-generale-${new Date().toISOString().slice(0, 10)}.pdf`,
      lang,
    });
  };

  const handlePrintCpcPdf = async () => {
    await printAccountingStatementPdf({
      title: `Compte de Produits et Charges (CPC) - ${statementYear}`,
      subtitle: 'Modele Normal CGNC Maroc (en MAD)',
      settings,
      taxSettings,
      columns: [
        { label: 'Code' },
        { label: 'Poste CGNC' },
        { label: 'Montant (MAD)', align: 'right' },
      ],
      rows: [
        ['I', "PRODUITS D'EXPLOITATION", cpcSummary.totalOperatingProducts.toFixed(2)],
        ...cpcSummary.operatingProducts.map((l) => [l.code, `  ${l.labelFr}`, l.amount.toFixed(2)]),
        ['II', "CHARGES D'EXPLOITATION", cpcSummary.totalOperatingCharges.toFixed(2)],
        ...cpcSummary.operatingCharges.map((l) => [l.code, `  ${l.labelFr}`, l.amount.toFixed(2)]),
        ['III', "RESULTAT D'EXPLOITATION", cpcSummary.operatingResult.toFixed(2)],
        ['VI', 'RESULTAT FINANCIER', cpcSummary.financialResult.toFixed(2)],
        ['VII', 'RESULTAT COURANT', cpcSummary.currentResult.toFixed(2)],
        ['X', 'RESULTAT NON COURANT', cpcSummary.nonCurrentResult.toFixed(2)],
        ['XI', 'RESULTAT AVANT IMPOTS', cpcSummary.resultBeforeTax.toFixed(2)],
        ['XII', 'IMPOTS SUR LES RESULTATS', cpcSummary.incomeTaxExpense.toFixed(2)],
        ['XIII', "RESULTAT NET DE L'EXERCICE", cpcSummary.netResult.toFixed(2)],
      ],
      filename: `cpc-cgnc-${statementYear}.pdf`,
      lang,
    });
  };

  const handlePrintBilanPdf = async () => {
    await printAccountingStatementPdf({
      title: `Bilan Comptable (CGNC) - ${statementYear}`,
      subtitle: `Cloture au ${statementEnd} (en MAD)`,
      settings,
      taxSettings,
      columns: [
        { label: 'Masse' },
        { label: 'Rubrique' },
        { label: 'Montant (MAD)', align: 'right' },
      ],
      rows: [
        ['ACTIF', 'Actif Immobilise', bilanSummary.totalActifImmobilise.toFixed(2)],
        ...bilanSummary.actifImmobilise.map((l) => [l.code, l.labelFr, l.amount.toFixed(2)]),
        ['ACTIF', 'Actif Circulant', bilanSummary.totalActifCirculant.toFixed(2)],
        ...bilanSummary.actifCirculant.map((l) => [l.code, l.labelFr, l.amount.toFixed(2)]),
        ['ACTIF', 'Tresorerie - Actif', bilanSummary.totalTresorerieActif.toFixed(2)],
        ...bilanSummary.tresorerieActif.map((l) => [l.code, l.labelFr, l.amount.toFixed(2)]),
        ['TOTAL', 'TOTAL ACTIF', bilanSummary.totalActif.toFixed(2)],
        ['PASSIF', 'Financement Permanent', bilanSummary.totalFinancementPermanent.toFixed(2)],
        ...bilanSummary.financementPermanent.map((l) => [l.code, l.labelFr, l.amount.toFixed(2)]),
        ['PASSIF', 'Passif Circulant', bilanSummary.totalPassifCirculant.toFixed(2)],
        ...bilanSummary.passifCirculant.map((l) => [l.code, l.labelFr, l.amount.toFixed(2)]),
        ['PASSIF', 'Tresorerie - Passif', bilanSummary.totalTresoreriePassif.toFixed(2)],
        ['TOTAL', 'TOTAL PASSIF', bilanSummary.totalPassif.toFixed(2)],
      ],
      filename: `bilan-cgnc-${statementYear}.pdf`,
      lang,
    });
  };

  const formatMissingLegalField = (field: string) => {
    const labels: Record<string, { fr: string; ar: string }> = {
      storeName: { fr: 'Raison sociale / Enseigne', ar: 'الاسم التجاري' },
      companyIce: { fr: 'ICE (15 chiffres)', ar: 'ICE' },
      companyIf: { fr: 'Identifiant Fiscal (IF)', ar: 'المعرف الضريبي IF' },
      companyRc: { fr: 'Registre du Commerce (RC)', ar: 'السجل التجاري RC' },
      companyPatente: { fr: 'Taxe Professionnelle (Patente)', ar: 'الرسم المهني' },
      companyCnss: { fr: 'N° Affiliation CNSS', ar: 'رقم الضمان الاجتماعي CNSS' },
      companyAddress: { fr: 'Adresse du siège', ar: 'عنوان المقر' },
    };
    return labels[field]?.[lang] || field;
  };

  const accountLabel = (acc: Pick<PcgmAccount, 'labelFr' | 'labelAr'>) =>
    isAr ? acc.labelAr || acc.labelFr : acc.labelFr;

  const tabs: Array<{ id: AccountingTab; labelFr: string; labelAr: string; icon: typeof Landmark }> = [
    { id: 'dashboard', labelFr: 'Tableau de bord', labelAr: 'لوحة القيادة', icon: Landmark },
    { id: 'journals', labelFr: 'Journaux & OD', labelAr: 'اليوميات والقيود', icon: BookOpen },
    { id: 'ledger', labelFr: 'Balance & Lettrage', labelAr: 'الميزان والمطابقة', icon: Scale },
    { id: 'vat', labelFr: 'Déclaration TVA', labelAr: 'التصريح بـ TVA', icon: ShieldCheck },
    { id: 'statements', labelFr: 'CPC, Bilan & IS', labelAr: 'الحصيلة و IS/IR', icon: Layers },
    { id: 'exports_settings', labelFr: 'Exports & Fisc', labelAr: 'التصدير والإعدادات', icon: Settings2 },
  ];

  const monthNamesFr = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
  ];
  const monthNamesAr = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'يونيو',
    'يوليوز', 'غشت', 'شتنبر', 'أكتوبر', 'نونبر', 'دجنبر',
  ];

  const filteredPcgmAccounts = useMemo(() => {
    const q = pcgmSearch.trim().toLowerCase();
    return accounts.filter((a) => {
      if (!q) return true;
      return (
        a.code.toLowerCase().includes(q) ||
        a.labelFr.toLowerCase().includes(q) ||
        a.labelAr.toLowerCase().includes(q)
      );
    });
  }, [accounts, pcgmSearch]);

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-3xl border border-[#DCE7E0] bg-white p-8 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#115E3B] dark:text-[#34D399]">
          <RefreshCw className="h-5 w-5 animate-spin" />
          <span>{isAr ? 'جاري تحميل الوحدة المحاسبية...' : 'Chargement de la comptabilité marocaine...'}</span>
        </div>
      </div>
    );
  }

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-5">
      {/* Top Action Header */}
      <section className="rounded-3xl border border-[#DCE7E0] bg-white p-4 sm:p-6 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-xl font-bold text-[#0B1F16] sm:text-2xl dark:text-[#F2F9F5]">
              {isAr ? 'المحاسبة والضرائب المغربية (PCGM / DGI)' : 'Comptabilité & Fiscalité Marocaine (PCGM / DGI)'}
            </h1>
            <p className="mt-1 text-xs text-[#335947] sm:text-sm dark:text-[#9EC0AE]">
              {isAr
                ? 'المخطط المحاسبي العام المغربي، اليوميات المساعدة، التصريح بـ TVA، الميزان والمطابقة، وتصدير Sage / Ciel / Simpl-TVA.'
                : 'Plan Comptable Général Marocain (Classes 1–8), Journaux VT/AC/CA/BQ/OD, TVA DGI, Balance, Lettrage, CPC, Bilan & Exports.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSync()}
              disabled={syncing}
              className="flex min-h-[42px] items-center gap-2 rounded-xl bg-[#115E3B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'مزامنة القيود' : 'Synchroniser'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportExcel()}
              className="flex min-h-[42px] items-center gap-2 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3.5 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#34D399] dark:hover:bg-[#162E23]"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{isAr ? 'تصدير Excel الكامل' : 'Excel Comptable'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportSageCsv()}
              className="flex min-h-[42px] items-center gap-2 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3.5 text-xs font-semibold text-[#0B1F16] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:hover:bg-[#162E23]"
            >
              <Download className="h-4 w-4 text-[#115E3B] dark:text-[#34D399]" />
              <span>Sage / Ciel / JBS</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Primary Sub-Navigation */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-[#DCE7E0] pt-4 dark:border-[#1E3A2D]">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                    : 'border border-[#DCE7E0] bg-[#F7FAF8] text-[#335947] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#9EC0AE] dark:hover:bg-[#162E23]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{isAr ? tab.labelAr : tab.labelFr}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: DASHBOARD & COMPLIANCE */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {/* KPI Grid */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            <div className="rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <p className="text-xs font-medium text-[#335947] dark:text-[#9EC0AE]">
                {isAr ? `رقم المعاملات HT (${taxSettings.fiscalYear})` : `Chiffre d'affaires HT (${taxSettings.fiscalYear})`}
              </p>
              <p className="tabular-nums mt-1.5 font-display text-xl font-bold text-[#0B1F16] sm:text-2xl dark:text-[#F2F9F5]">
                {formatCurrency(dashboardMetrics.caHt, currency, lang)}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                {isAr ? 'النتيجة التشغيلية:' : 'Résultat expl.:'}{' '}
                {formatCurrency(dashboardMetrics.operatingResult, currency, lang)}
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <p className="text-xs font-medium text-[#335947] dark:text-[#9EC0AE]">
                {isAr ? `الضريبة TVA (${vatReport.periodKey})` : `TVA Nette (${vatReport.periodKey})`}
              </p>
              <p className="tabular-nums mt-1.5 font-display text-xl font-bold text-[#115E3B] sm:text-2xl dark:text-[#34D399]">
                {dashboardMetrics.vatNetDue > 0
                  ? formatCurrency(dashboardMetrics.vatNetDue, currency, lang)
                  : `${isAr ? 'رصيد' : 'Crédit'} ${formatCurrency(dashboardMetrics.vatCredit, currency, lang)}`}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                {isAr ? 'محصلة:' : 'Collectée:'} {formatNumber(dashboardMetrics.collectedVat, lang)} ·{' '}
                {isAr ? 'مسترجعة:' : 'Déduct.:'} {formatNumber(dashboardMetrics.deductibleVat, lang)}
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <p className="text-xs font-medium text-[#335947] dark:text-[#9EC0AE]">
                {isAr ? 'الخزينة (البنك + الصندوق)' : 'Trésorerie (5141 + 5161)'}
              </p>
              <p className="tabular-nums mt-1.5 font-display text-xl font-bold text-[#0B1F16] sm:text-2xl dark:text-[#F2F9F5]">
                {formatCurrency(dashboardMetrics.treasury, currency, lang)}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                {formatNumber(entries.length, lang)} {isAr ? 'قيود مسجلة' : 'écritures au journal'}
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <p className="text-xs font-medium text-[#335947] dark:text-[#9EC0AE]">
                {isAr ? 'الزبناء (3421) / الموردون (4411)' : 'Clients (3421) / Fournisseurs (4411)'}
              </p>
              <p className="tabular-nums mt-1.5 font-display text-xl font-bold text-[#0B1F16] sm:text-2xl dark:text-[#F2F9F5]">
                {formatCurrency(dashboardMetrics.receivables, currency, lang)}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                {isAr ? 'ديون الموردين:' : 'Dettes fourn.:'}{' '}
                {formatCurrency(dashboardMetrics.payables, currency, lang)}
              </p>
            </div>
          </section>

          {/* DGI Legal Mentions & Operational Alerts */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#DCE7E0] bg-white p-5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {workspace?.legalMentions.complete ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                      {isAr ? 'البيانات القانونية الإلزامية (DGI)' : 'Conformité Mentions Légales DGI'}
                    </h2>
                    <p className="text-xs text-[#335947] dark:text-[#9EC0AE]">
                      {workspace?.legalMentions.complete
                        ? isAr
                          ? 'جميع البيانات القانونية المغربية مكتملة على الفواتير والتصريحات.'
                          : 'Toutes les mentions obligatoires (ICE, IF, RC, Patente, CNSS) sont renseignées.'
                        : isAr
                          ? 'يرجى إكمال الحقول الناقصة للامتثال الضريبي:'
                          : 'Champs manquants requis sur les factures marocaines et déclarations Simpl-TVA :'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('exports_settings')}
                  className="shrink-0 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 py-2 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#34D399]"
                >
                  {isAr ? 'تعديل' : 'Compléter'}
                </button>
              </div>

              {!workspace?.legalMentions.complete && workspace?.legalMentions.missingFields.length ? (
                <ul className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {workspace.legalMentions.missingFields.map((f) => (
                    <li
                      key={f}
                      className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300"
                    >
                      {formatMissingLegalField(f)}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <div className="rounded-2xl border border-[#DCE7E0] bg-white p-5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <h2 className="font-display text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                {isAr ? 'تنبيهات المراجعة المحاسبية' : 'Contrôles & Alertes Comptables'}
              </h2>
              <div className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3.5 py-2.5 dark:border-[#1E3A2D] dark:bg-[#091611]">
                  <span className="text-[#0B1F16] dark:text-[#F2F9F5]">
                    {isAr
                      ? 'سندات التسليم (BL) غير المحولة إلى فواتير'
                      : 'Bons de livraison (BL) non convertis en factures'}
                  </span>
                  <span className="tabular-nums font-bold text-[#115E3B] dark:text-[#34D399]">
                    {formatNumber(workspace?.unbilledBlCount || 0, lang)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3.5 py-2.5 dark:border-[#1E3A2D] dark:bg-[#091611]">
                  <span className="text-[#0B1F16] dark:text-[#F2F9F5]">
                    {isAr
                      ? 'موردون بدون ICE أو IF (لكشف خصم TVA)'
                      : 'Fournisseurs sans ICE ni IF (Relevé déductions TVA)'}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums font-bold text-amber-700 dark:text-amber-400">
                      {formatNumber(workspace?.suppliersCountMissingTaxId || 0, lang)}
                    </span>
                    {onOpenSuppliers && (workspace?.suppliersCountMissingTaxId || 0) > 0 && (
                      <button
                        type="button"
                        onClick={onOpenSuppliers}
                        className="rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-[#115E3B] shadow-2xs dark:bg-[#0F2119] dark:text-[#34D399]"
                      >
                        {isAr ? 'الموردون' : 'Voir'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3.5 py-2.5 dark:border-[#1E3A2D] dark:bg-[#091611]">
                  <span className="text-[#0B1F16] dark:text-[#F2F9F5]">
                    {isAr ? 'النظام الضريبي للضريبة TVA' : 'Régime TVA & Périodicité'}
                  </span>
                  <span className="font-semibold text-[#115E3B] dark:text-[#34D399]">
                    {taxSettings.vatRegime === 'encaissement'
                      ? isAr
                        ? 'التحصيل'
                        : 'Encaissement'
                      : isAr
                        ? 'الاستحقاق'
                        : 'Débit'}{' '}
                    ·{' '}
                    {taxSettings.vatPeriodicity === 'quarterly'
                      ? isAr
                        ? 'ربع سنوي'
                        : 'Trimestriel'
                      : isAr
                        ? 'شهري'
                        : 'Mensuel'}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Latest Journal Entries Preview */}
          <section className="rounded-2xl border border-[#DCE7E0] bg-white p-5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                {isAr ? 'أحدث القيود المحاسبية' : 'Dernières écritures comptables'}
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('journals')}
                className="text-xs font-semibold text-[#115E3B] hover:underline dark:text-[#34D399]"
              >
                {isAr ? 'عرض جميع اليوميات ←' : 'Voir tous les journaux →'}
              </button>
            </div>
            {entries.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#335947] dark:text-[#9EC0AE]">
                {isAr
                  ? 'لا توجد قيود مسجلة بعد. أنشئ فاتورة أو اضغط على مزامنة القيود.'
                  : 'Aucune écriture comptable. Créez une vente, un achat ou une OD manuelle.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-start text-xs">
                  <thead>
                    <tr className="border-b border-[#DCE7E0] text-[#335947] dark:border-[#1E3A2D] dark:text-[#9EC0AE]">
                      <th className="py-2 pe-3 font-semibold">{isAr ? 'اليومية' : 'Journal'}</th>
                      <th className="py-2 pe-3 font-semibold">{isAr ? 'التاريخ' : 'Date'}</th>
                      <th className="py-2 pe-3 font-semibold">{isAr ? 'الوثيقة' : 'Pièce'}</th>
                      <th className="py-2 pe-3 font-semibold">{isAr ? 'البيان' : 'Libellé'}</th>
                      <th className="py-2 text-end font-semibold">{isAr ? 'المبلغ' : 'Montant'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.slice(0, 6).map((entry) => {
                      const total = roundMad(entry.lines.reduce((s, l) => s + l.debit, 0));
                      return (
                        <tr
                          key={entry.id}
                          className="border-b border-[#DCE7E0]/60 last:border-0 dark:border-[#1E3A2D]/60"
                        >
                          <td className="py-2.5 pe-3 font-mono-code font-bold text-[#115E3B] dark:text-[#34D399]">
                            {entry.journalCode}
                          </td>
                          <td className="py-2.5 pe-3 tabular-nums text-[#335947] dark:text-[#9EC0AE]">
                            {entry.entryDate}
                          </td>
                          <td className="py-2.5 pe-3 font-mono-code text-[#0B1F16] dark:text-[#F2F9F5]">
                            {entry.pieceNumber || entry.entryNumber}
                          </td>
                          <td className="py-2.5 pe-3 text-[#0B1F16] dark:text-[#F2F9F5]">{entry.label}</td>
                          <td className="py-2.5 text-end tabular-nums font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                            {formatCurrency(total, currency, lang)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: JOURNAUX AUXILIAIRES & SAISIE OD */}
      {activeTab === 'journals' && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setJournalFilter('ALL')}
                  className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold ${
                    journalFilter === 'ALL'
                      ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                      : 'border border-[#DCE7E0] bg-[#F7FAF8] text-[#335947] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#9EC0AE]'
                  }`}
                >
                  {isAr ? 'الكل' : 'Tous'} ({entries.length})
                </button>
                {JOURNAL_CODES.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setJournalFilter(code)}
                    className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold ${
                      journalFilter === code
                        ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                        : 'border border-[#DCE7E0] bg-[#F7FAF8] text-[#335947] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#9EC0AE]'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setEntryModalOpen(true)}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#115E3B] px-4 text-xs font-semibold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
              >
                <Plus className="h-4 w-4" />
                <span>{isAr ? 'إضافة قيد يدوي (OD)' : 'Nouvelle écriture (OD / Manuelle)'}</span>
              </button>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="search"
                value={journalSearch}
                onChange={(e) => setJournalSearch(e.target.value)}
                placeholder={isAr ? 'بحث برقم الوثيقة، الحساب، الطرف...' : 'Rechercher pièce, compte, tiers, libellé...'}
                className="min-h-[40px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]"
              />
              <input
                type="date"
                value={journalStartDate}
                onChange={(e) => setJournalStartDate(e.target.value)}
                aria-label="Date début"
                className="min-h-[40px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]"
              />
              <input
                type="date"
                value={journalEndDate}
                onChange={(e) => setJournalEndDate(e.target.value)}
                aria-label="Date fin"
                className="min-h-[40px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]"
              />
            </div>
          </section>

          {filteredEntries.length === 0 ? (
            <div className="rounded-2xl border border-[#DCE7E0] bg-white p-8 text-center text-xs text-[#335947] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]">
              {isAr ? 'لا توجد قيود مطابقة للبحث.' : 'Aucune écriture comptable sur cette sélection.'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredEntries.map((entry) => {
                const totalDebit = roundMad(entry.lines.reduce((s, l) => s + l.debit, 0));
                const totalCredit = roundMad(entry.lines.reduce((s, l) => s + l.credit, 0));
                const isDeleting = pendingDeleteEntryId === entry.id;
                return (
                  <article
                    key={entry.id}
                    className="rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE7E0] pb-2.5 dark:border-[#1E3A2D]">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono-code rounded-lg bg-[#ECF7F1] px-2 py-0.5 font-bold text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
                          {entry.journalCode}
                        </span>
                        <span className="font-mono-code font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                          {entry.pieceNumber || entry.entryNumber}
                        </span>
                        <span className="tabular-nums text-[#335947] dark:text-[#9EC0AE]">
                          {entry.entryDate}
                        </span>
                        <span className="font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                          — {entry.label}
                        </span>
                        <span className="text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                          ({entry.isManual ? (isAr ? 'يدوي' : 'Manuel') : entry.sourceType || 'Auto'})
                        </span>
                      </div>

                      {entry.isManual && canDeleteRecords && (
                        isDeleting ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPendingDeleteEntryId(null)}
                              className="rounded-lg border border-[#DCE7E0] px-2.5 py-1 text-[11px] font-semibold dark:border-[#1E3A2D]"
                            >
                              {isAr ? 'إلغاء' : 'Annuler'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteEntry(entry.id)}
                              className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              {isAr ? 'تأكيد الحذف' : 'Supprimer'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingDeleteEntryId(entry.id)}
                            className="flex items-center gap-1 rounded-lg border border-[#DCE7E0] px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 dark:border-[#1E3A2D] dark:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>{isAr ? 'حذف' : 'Supprimer'}</span>
                          </button>
                        )
                      )}
                    </div>

                    <div className="mt-2.5 overflow-x-auto">
                      <table className="w-full min-w-[540px] text-start text-xs">
                        <thead>
                          <tr className="text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                            <th className="py-1 pe-2 font-medium">{isAr ? 'الحساب' : 'Compte'}</th>
                            <th className="py-1 pe-2 font-medium">{isAr ? 'التسمية' : 'Intitulé'}</th>
                            <th className="py-1 pe-2 font-medium">{isAr ? 'الطرف' : 'Tiers'}</th>
                            <th className="py-1 pe-2 font-medium">{isAr ? 'التطابق' : 'Lettr.'}</th>
                            <th className="py-1 pe-2 text-end font-medium">{isAr ? 'مدين' : 'Débit'}</th>
                            <th className="py-1 text-end font-medium">{isAr ? 'دائن' : 'Crédit'}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {entry.lines.map((line) => (
                            <tr
                              key={line.id}
                              className="border-t border-[#DCE7E0]/45 dark:border-[#1E3A2D]/45"
                            >
                              <td className="py-1.5 pe-2 font-mono-code font-bold text-[#115E3B] dark:text-[#34D399]">
                                {line.accountCode}
                              </td>
                              <td className="py-1.5 pe-2 text-[#0B1F16] dark:text-[#F2F9F5]">
                                {line.accountLabel}
                              </td>
                              <td className="py-1.5 pe-2 text-[#335947] dark:text-[#9EC0AE]">
                                {line.thirdPartyName || '—'}
                              </td>
                              <td className="py-1.5 pe-2 font-mono-code font-semibold text-[#115E3B] dark:text-[#34D399]">
                                {line.letterCode || '—'}
                              </td>
                              <td className="py-1.5 pe-2 text-end tabular-nums font-medium">
                                {line.debit > 0 ? formatNumber(line.debit, lang) : '—'}
                              </td>
                              <td className="py-1.5 text-end tabular-nums font-medium">
                                {line.credit > 0 ? formatNumber(line.credit, lang) : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t border-[#DCE7E0] font-bold dark:border-[#1E3A2D]">
                            <td colSpan={4} className="pt-1.5 text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                              {getJournalDisplayName(entry.journalCode, lang)}
                            </td>
                            <td className="pt-1.5 pe-2 text-end tabular-nums text-[#0B1F16] dark:text-[#F2F9F5]">
                              {formatNumber(totalDebit, lang)}
                            </td>
                            <td className="pt-1.5 text-end tabular-nums text-[#0B1F16] dark:text-[#F2F9F5]">
                              {formatNumber(totalCredit, lang)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BALANCE, GRAND-LIVRE, LETTRAGE & PCGM */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'balance', fr: 'Balance Générale', ar: 'الميزان العام' },
                  { id: 'grand_livre', fr: 'Grand-Livre', ar: 'دفتر الأستاذ' },
                  { id: 'lettrage', fr: 'Lettrage Tiers', ar: 'مطابقة الزبناء والموردين' },
                  { id: 'pcgm', fr: 'Plan Comptable (PCGM)', ar: 'المخطط المحاسبي' },
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setLedgerSubTab(sub.id as LedgerSubTab)}
                    className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold ${
                      ledgerSubTab === sub.id
                        ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                        : 'border border-[#DCE7E0] bg-[#F7FAF8] text-[#335947] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#9EC0AE]'
                    }`}
                  >
                    {isAr ? sub.ar : sub.fr}
                  </button>
                ))}
              </div>

              {ledgerSubTab === 'balance' && (
                <button
                  type="button"
                  onClick={() => void handlePrintBalancePdf()}
                  className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-semibold text-[#115E3B] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#34D399]"
                >
                  <Printer className="h-4 w-4" />
                  <span>{isAr ? 'طباعة PDF' : 'Imprimer PDF'}</span>
                </button>
              )}
            </div>

            {(ledgerSubTab === 'balance' || ledgerSubTab === 'grand_livre') && (
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {ledgerSubTab === 'balance' ? (
                  <select
                    value={balanceClassFilter}
                    onChange={(e) =>
                      setBalanceClassFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
                    }
                    className="min-h-[40px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-medium dark:border-[#1E3A2D] dark:bg-[#091611]"
                  >
                    <option value="ALL">{isAr ? 'جميع الفئات (1–8)' : 'Toutes les classes (1–8)'}</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((c) => (
                      <option key={c} value={c}>
                        {isAr ? `الفئة ${c}` : `Classe ${c}`}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={selectedLedgerAccount}
                    onChange={(e) => setSelectedLedgerAccount(e.target.value)}
                    className="min-h-[40px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-medium dark:border-[#1E3A2D] dark:bg-[#091611]"
                  >
                    <option value="ALL">{isAr ? 'جميع الحسابات' : 'Tous les comptes mouvementés'}</option>
                    {accounts.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} — {accountLabel(a)}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="date"
                  value={ledgerStartDate}
                  onChange={(e) => setLedgerStartDate(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
                <input
                  type="date"
                  value={ledgerEndDate}
                  onChange={(e) => setLedgerEndDate(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
              </div>
            )}
          </section>

          {/* BALANCE GENERALE */}
          {ledgerSubTab === 'balance' && (
            <section className="overflow-x-auto rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <table className="w-full min-w-[680px] text-start text-xs">
                <thead>
                  <tr className="border-b border-[#DCE7E0] text-[#335947] dark:border-[#1E3A2D] dark:text-[#9EC0AE]">
                    <th className="py-2 pe-3 font-semibold">{isAr ? 'الحساب' : 'Compte'}</th>
                    <th className="py-2 pe-3 font-semibold">{isAr ? 'التسمية' : 'Intitulé'}</th>
                    <th className="py-2 pe-3 text-end font-semibold">{isAr ? 'حركة مدين' : 'Mvt Débit'}</th>
                    <th className="py-2 pe-3 text-end font-semibold">{isAr ? 'حركة دائن' : 'Mvt Crédit'}</th>
                    <th className="py-2 pe-3 text-end font-semibold">{isAr ? 'رصيد مدين' : 'Solde Débiteur'}</th>
                    <th className="py-2 text-end font-semibold">{isAr ? 'رصيد دائن' : 'Solde Créditeur'}</th>
                  </tr>
                </thead>
                <tbody>
                  {balanceRows.map((row) => (
                    <tr
                      key={row.accountCode}
                      className="border-b border-[#DCE7E0]/50 last:border-0 dark:border-[#1E3A2D]/50"
                    >
                      <td className="py-2 pe-3 font-mono-code font-bold text-[#115E3B] dark:text-[#34D399]">
                        {row.accountCode}
                      </td>
                      <td className="py-2 pe-3 text-[#0B1F16] dark:text-[#F2F9F5]">
                        {isAr ? row.accountLabelAr : row.accountLabel}
                      </td>
                      <td className="py-2 pe-3 text-end tabular-nums">{formatNumber(row.movementDebit, lang)}</td>
                      <td className="py-2 pe-3 text-end tabular-nums">{formatNumber(row.movementCredit, lang)}</td>
                      <td className="py-2 pe-3 text-end tabular-nums font-semibold">
                        {row.closingDebit > 0 ? formatNumber(row.closingDebit, lang) : '—'}
                      </td>
                      <td className="py-2 text-end tabular-nums font-semibold">
                        {row.closingCredit > 0 ? formatNumber(row.closingCredit, lang) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#115E3B]/30 font-bold dark:border-[#10B981]/30">
                    <td colSpan={2} className="py-2.5 text-[#115E3B] dark:text-[#34D399]">
                      {isAr ? 'المجموع العام للميزان' : 'TOTAUX BALANCE GÉNÉRALE'}
                    </td>
                    <td className="py-2.5 pe-3 text-end tabular-nums">{formatNumber(balanceTotals.mvtDebit, lang)}</td>
                    <td className="py-2.5 pe-3 text-end tabular-nums">{formatNumber(balanceTotals.mvtCredit, lang)}</td>
                    <td className="py-2.5 pe-3 text-end tabular-nums">{formatNumber(balanceTotals.closeDebit, lang)}</td>
                    <td className="py-2.5 text-end tabular-nums">{formatNumber(balanceTotals.closeCredit, lang)}</td>
                  </tr>
                </tfoot>
              </table>
            </section>
          )}

          {/* GRAND-LIVRE */}
          {ledgerSubTab === 'grand_livre' && (
            <div className="space-y-3">
              {grandLivreGroups.length === 0 ? (
                <div className="rounded-2xl border border-[#DCE7E0] bg-white p-8 text-center text-xs text-[#335947] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]">
                  {isAr ? 'لا توجد حركات محاسبية.' : 'Aucun mouvement sur la sélection.'}
                </div>
              ) : (
                grandLivreGroups.map((group) => (
                  <section
                    key={group.accountCode}
                    className="rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE7E0] pb-2 dark:border-[#1E3A2D]">
                      <div className="flex items-center gap-2 text-sm font-bold">
                        <span className="font-mono-code text-[#115E3B] dark:text-[#34D399]">
                          {group.accountCode}
                        </span>
                        <span className="text-[#0B1F16] dark:text-[#F2F9F5]">
                          {isAr ? group.accountLabelAr : group.accountLabel}
                        </span>
                      </div>
                      <span className="tabular-nums text-xs font-bold text-[#115E3B] dark:text-[#34D399]">
                        {isAr ? 'الرصيد:' : 'Solde:'} {formatCurrency(group.closingBalance, currency, lang)}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[600px] text-start text-xs">
                        <thead>
                          <tr className="text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                            <th className="py-1 pe-2">{isAr ? 'التاريخ' : 'Date'}</th>
                            <th className="py-1 pe-2">{isAr ? 'اليومية' : 'Jrn'}</th>
                            <th className="py-1 pe-2">{isAr ? 'الوثيقة' : 'Pièce'}</th>
                            <th className="py-1 pe-2">{isAr ? 'البيان' : 'Libellé'}</th>
                            <th className="py-1 pe-2">{isAr ? 'التطابق' : 'Lettr.'}</th>
                            <th className="py-1 pe-2 text-end">{isAr ? 'مدين' : 'Débit'}</th>
                            <th className="py-1 pe-2 text-end">{isAr ? 'دائن' : 'Crédit'}</th>
                            <th className="py-1 text-end">{isAr ? 'الرصيد التراكمي' : 'Solde cumulé'}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {group.entries.map((item) => (
                            <tr
                              key={item.lineId}
                              className="border-t border-[#DCE7E0]/45 dark:border-[#1E3A2D]/45"
                            >
                              <td className="py-1.5 pe-2 tabular-nums">{item.entryDate}</td>
                              <td className="py-1.5 pe-2 font-mono-code font-semibold">{item.journalCode}</td>
                              <td className="py-1.5 pe-2 font-mono-code">{item.pieceNumber}</td>
                              <td className="py-1.5 pe-2">{item.entryLabel}</td>
                              <td className="py-1.5 pe-2 font-mono-code font-bold text-[#115E3B] dark:text-[#34D399]">
                                {item.letterCode || '—'}
                              </td>
                              <td className="py-1.5 pe-2 text-end tabular-nums">
                                {item.debit > 0 ? formatNumber(item.debit, lang) : '—'}
                              </td>
                              <td className="py-1.5 pe-2 text-end tabular-nums">
                                {item.credit > 0 ? formatNumber(item.credit, lang) : '—'}
                              </td>
                              <td className="py-1.5 text-end tabular-nums font-semibold">
                                {formatNumber(item.runningBalance, lang)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                ))
              )}
            </div>
          )}

          {/* LETTRAGE TIERS */}
          {ledgerSubTab === 'lettrage' && (
            <section className="space-y-4 rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLettrageAccountPrefix('3421');
                      setLettrageThirdPartyId('ALL');
                      setSelectedLineIds([]);
                    }}
                    className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold ${
                      lettrageAccountPrefix === '3421'
                        ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                        : 'border border-[#DCE7E0] bg-[#F7FAF8] dark:border-[#1E3A2D] dark:bg-[#091611]'
                    }`}
                  >
                    {isAr ? '3421 — الزبناء' : '3421 — Clients'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLettrageAccountPrefix('4411');
                      setLettrageThirdPartyId('ALL');
                      setSelectedLineIds([]);
                    }}
                    className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold ${
                      lettrageAccountPrefix === '4411'
                        ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                        : 'border border-[#DCE7E0] bg-[#F7FAF8] dark:border-[#1E3A2D] dark:bg-[#091611]'
                    }`}
                  >
                    {isAr ? '4411 — الموردون' : '4411 — Fournisseurs'}
                  </button>

                  <select
                    value={lettrageThirdPartyId}
                    onChange={(e) => setLettrageThirdPartyId(e.target.value)}
                    className="min-h-[38px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                  >
                    <option value="ALL">
                      {lettrageAccountPrefix === '3421'
                        ? isAr
                          ? 'جميع الزبناء'
                          : 'Tous les clients'
                        : isAr
                          ? 'جميع الموردين'
                          : 'Tous les fournisseurs'}
                    </option>
                    {(lettrageAccountPrefix === '3421' ? customers : suppliers).map((tItem) => (
                      <option key={tItem.id} value={tItem.id}>
                        {tItem.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={lettrageStatusFilter}
                    onChange={(e) =>
                      setLettrageStatusFilter(e.target.value as 'unlettered' | 'lettered' | 'all')
                    }
                    className="min-h-[38px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                  >
                    <option value="unlettered">{isAr ? 'غير متطابقة' : 'Non lettrés'}</option>
                    <option value="lettered">{isAr ? 'متطابقة' : 'Lettrés'}</option>
                    <option value="all">{isAr ? 'الكل' : 'Tous'}</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="tabular-nums font-medium text-[#335947] dark:text-[#9EC0AE]">
                    D: {formatNumber(lettrageSelectionStats.debit, lang)} · C:{' '}
                    {formatNumber(lettrageSelectionStats.credit, lang)} ·{' '}
                    {isAr ? 'الفرق:' : 'Écart:'} {formatNumber(lettrageSelectionStats.diff, lang)}
                  </span>

                  <button
                    type="button"
                    disabled={!lettrageSelectionStats.balanced || lettrageBusy}
                    onClick={() => void handlePerformLettrage('letter')}
                    className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#115E3B] px-3 text-xs font-semibold text-white disabled:opacity-45 dark:bg-[#10B981] dark:text-[#052E1C]"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    <span>{isAr ? 'مطابقة' : 'Lettrer'}</span>
                  </button>

                  {lettrageSelectionStats.hasLettered && (
                    <button
                      type="button"
                      disabled={lettrageBusy}
                      onClick={() => void handlePerformLettrage('unletter')}
                      className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-red-300 px-3 text-xs font-semibold text-red-600 dark:border-red-900/50 dark:text-red-400"
                    >
                      <Unlink className="h-3.5 w-3.5" />
                      <span>{isAr ? 'إلغاء المطابقة' : 'Délettrer'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-start text-xs">
                  <thead>
                    <tr className="border-b border-[#DCE7E0] text-[#335947] dark:border-[#1E3A2D] dark:text-[#9EC0AE]">
                      <th className="py-2 pe-2 w-8" />
                      <th className="py-2 pe-2">{isAr ? 'التاريخ' : 'Date'}</th>
                      <th className="py-2 pe-2">{isAr ? 'الوثيقة' : 'Pièce'}</th>
                      <th className="py-2 pe-2">{isAr ? 'الطرف' : 'Tiers'}</th>
                      <th className="py-2 pe-2">{isAr ? 'البيان' : 'Libellé'}</th>
                      <th className="py-2 pe-2">{isAr ? 'الرمز' : 'Code'}</th>
                      <th className="py-2 pe-2 text-end">{isAr ? 'مدين' : 'Débit'}</th>
                      <th className="py-2 text-end">{isAr ? 'دائن' : 'Crédit'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lettrageRows.map((row) => {
                      const checked = selectedLineIds.includes(row.lineId);
                      return (
                        <tr
                          key={row.lineId}
                          className="border-b border-[#DCE7E0]/50 last:border-0 dark:border-[#1E3A2D]/50"
                        >
                          <td className="py-2 pe-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setSelectedLineIds((prev) =>
                                  e.target.checked
                                    ? [...prev, row.lineId]
                                    : prev.filter((id) => id !== row.lineId)
                                );
                              }}
                              className="h-4 w-4 rounded border-[#DCE7E0] text-[#115E3B]"
                            />
                          </td>
                          <td className="py-2 pe-2 tabular-nums">{row.entryDate}</td>
                          <td className="py-2 pe-2 font-mono-code">{row.pieceNumber}</td>
                          <td className="py-2 pe-2 font-medium">{row.thirdPartyName}</td>
                          <td className="py-2 pe-2">{row.entryLabel}</td>
                          <td className="py-2 pe-2 font-mono-code font-bold text-[#115E3B] dark:text-[#34D399]">
                            {row.letterCode || '—'}
                          </td>
                          <td className="py-2 pe-2 text-end tabular-nums">
                            {row.debit > 0 ? formatNumber(row.debit, lang) : '—'}
                          </td>
                          <td className="py-2 text-end tabular-nums">
                            {row.credit > 0 ? formatNumber(row.credit, lang) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                    {lettrageRows.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-6 text-center text-[#335947] dark:text-[#9EC0AE]">
                          {isAr ? 'لا توجد أسطر متاحة للمطابقة.' : 'Aucune écriture tiers à afficher.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* PLAN COMPTABLE (PCGM) */}
          {ledgerSubTab === 'pcgm' && (
            <div className="space-y-4">
              <form
                onSubmit={(e) => void handleAddAccount(e)}
                className="rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]"
              >
                <p className="mb-3 text-xs font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {isAr ? 'إضافة حساب فرعي (PCGM)' : 'Ajouter un sous-compte PCGM (Classes 1–8)'}
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
                  <input
                    type="text"
                    required
                    value={newAccCode}
                    onChange={(e) => setNewAccCode(e.target.value)}
                    placeholder="Ex: 61311"
                    className="font-mono-code min-h-[40px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                  />
                  <input
                    type="text"
                    required
                    value={newAccLabelFr}
                    onChange={(e) => setNewAccLabelFr(e.target.value)}
                    placeholder="Intitulé (FR)"
                    className="min-h-[40px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs sm:col-span-2 dark:border-[#1E3A2D] dark:bg-[#091611]"
                  />
                  <input
                    type="text"
                    value={newAccLabelAr}
                    onChange={(e) => setNewAccLabelAr(e.target.value)}
                    placeholder="التسمية بالعربية"
                    className="min-h-[40px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                  />
                  <div className="flex gap-2">
                    <select
                      value={newAccNormal}
                      onChange={(e) => setNewAccNormal(e.target.value as PcgmNormalBalance)}
                      className="min-h-[40px] flex-1 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-2 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                    >
                      <option value="debit">{isAr ? 'مدين' : 'Débit'}</option>
                      <option value="credit">{isAr ? 'دائن' : 'Crédit'}</option>
                    </select>
                    <button
                      type="submit"
                      disabled={savingAccount}
                      className="min-h-[40px] rounded-xl bg-[#115E3B] px-3 text-xs font-semibold text-white dark:bg-[#10B981] dark:text-[#052E1C]"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </form>

              <section className="rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
                <input
                  type="search"
                  value={pcgmSearch}
                  onChange={(e) => setPcgmSearch(e.target.value)}
                  placeholder={isAr ? 'بحث في المخطط المحاسبي...' : 'Filtrer par code ou intitulé...'}
                  className="mb-3 min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
                <div className="max-h-[420px] overflow-y-auto">
                  <table className="w-full text-start text-xs">
                    <thead>
                      <tr className="border-b border-[#DCE7E0] text-[#335947] dark:border-[#1E3A2D] dark:text-[#9EC0AE]">
                        <th className="py-2 pe-3">{isAr ? 'الفئة' : 'Cl.'}</th>
                        <th className="py-2 pe-3">{isAr ? 'الرمز' : 'Code'}</th>
                        <th className="py-2 pe-3">{isAr ? 'الحساب' : 'Intitulé'}</th>
                        <th className="py-2 pe-3">{isAr ? 'الطبيعة' : 'Sens'}</th>
                        <th className="py-2 text-end" />
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPcgmAccounts.map((acc) => (
                        <tr
                          key={acc.code}
                          className="border-b border-[#DCE7E0]/45 last:border-0 dark:border-[#1E3A2D]/45"
                        >
                          <td className="py-2 pe-3 tabular-nums">{acc.classNumber}</td>
                          <td className="py-2 pe-3 font-mono-code font-bold text-[#115E3B] dark:text-[#34D399]">
                            {acc.code}
                          </td>
                          <td className="py-2 pe-3">{accountLabel(acc)}</td>
                          <td className="py-2 pe-3 text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                            {acc.normalBalance === 'debit'
                              ? isAr
                                ? 'مدين'
                                : 'Débiteur'
                              : isAr
                                ? 'دائن'
                                : 'Créditeur'}
                          </td>
                          <td className="py-2 text-end">
                            {!acc.isSystem && canDeleteRecords && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteAccount(acc.code)}
                                className="text-red-600 hover:underline dark:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DÉCLARATION TVA (DGI) */}
      {activeTab === 'vat' && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-[#DCE7E0] bg-white p-4 sm:p-5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="number"
                  min={2020}
                  max={2100}
                  value={vatYear}
                  onChange={(e) => setVatYear(Number(e.target.value) || now.getFullYear())}
                  className="tabular-nums min-h-[40px] w-24 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-bold dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
                {taxSettings.vatPeriodicity === 'quarterly' ? (
                  <select
                    value={Math.min(4, Math.max(1, vatPeriodIndex))}
                    onChange={(e) => setVatPeriodIndex(Number(e.target.value))}
                    className="min-h-[40px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-semibold dark:border-[#1E3A2D] dark:bg-[#091611]"
                  >
                    {[1, 2, 3, 4].map((q) => (
                      <option key={q} value={q}>
                        {isAr ? `الربع ${q}` : `Trimestre ${q} (T${q})`}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={Math.min(12, Math.max(1, vatPeriodIndex))}
                    onChange={(e) => setVatPeriodIndex(Number(e.target.value))}
                    className="min-h-[40px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-semibold dark:border-[#1E3A2D] dark:bg-[#091611]"
                  >
                    {monthNamesFr.map((mName, idx) => (
                      <option key={idx + 1} value={idx + 1}>
                        {String(idx + 1).padStart(2, '0')} — {isAr ? monthNamesAr[idx] : mName}
                      </option>
                    ))}
                  </select>
                )}
                <span className="text-xs text-[#335947] dark:text-[#9EC0AE]">
                  {vatReport.startDate} → {vatReport.endDate} ·{' '}
                  {vatReport.vatRegime === 'encaissement' ? 'Encaissement' : 'Débit'} · Prorata{' '}
                  {vatReport.vatProrata}%
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={declaringVat}
                  onClick={() => void handleDeclareVat(true)}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#115E3B] px-3.5 text-xs font-semibold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
                >
                  <Check className="h-4 w-4" />
                  <span>{isAr ? 'تسجيل وتصفية TVA (OD)' : 'Enregistrer & Liquider TVA (OD)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportSimplTvaXml()}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-semibold text-[#115E3B] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#34D399]"
                >
                  <FileText className="h-4 w-4" />
                  <span>XML Simpl-TVA</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handlePrintVatPdf()}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-semibold text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]"
                >
                  <Printer className="h-4 w-4" />
                  <span>PDF</span>
                </button>
              </div>
            </div>

            {/* Summary KPIs */}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] p-3 dark:border-[#1E3A2D] dark:bg-[#091611]">
                <p className="text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                  {isAr ? 'الضريبة المفوترة' : 'TVA Collectée'}
                </p>
                <p className="tabular-nums mt-1 text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {formatCurrency(vatReport.totalCollectedVat, currency, lang)}
                </p>
              </div>
              <div className="rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] p-3 dark:border-[#1E3A2D] dark:bg-[#091611]">
                <p className="text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                  {isAr ? 'القابلة للاسترجاع (تكاليف + أصول)' : 'TVA Récupérable'}
                </p>
                <p className="tabular-nums mt-1 text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {formatCurrency(vatReport.totalDeductibleVat, currency, lang)}
                </p>
              </div>
              <div className="rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] p-3 dark:border-[#1E3A2D] dark:bg-[#091611]">
                <p className="text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                  {isAr ? 'رصيد سابق مرحّل' : 'Crédit antérieur'}
                </p>
                <p className="tabular-nums mt-1 text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {formatCurrency(vatReport.previousCredit, currency, lang)}
                </p>
              </div>
              <div className="rounded-xl border border-[#115E3B]/25 bg-[#ECF7F1] p-3 dark:border-[#10B981]/30 dark:bg-[#132B20]">
                <p className="text-[11px] font-semibold text-[#115E3B] dark:text-[#34D399]">
                  {isAr ? 'TVA المستحقة للأداء' : 'TVA Nette à payer'}
                </p>
                <p className="tabular-nums mt-1 text-base font-bold text-[#115E3B] dark:text-[#34D399]">
                  {formatCurrency(vatReport.vatNetDue, currency, lang)}
                </p>
              </div>
              <div className="rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] p-3 dark:border-[#1E3A2D] dark:bg-[#091611]">
                <p className="text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                  {isAr ? 'رصيد TVA للترحيل' : 'Crédit à reporter'}
                </p>
                <p className="tabular-nums mt-1 text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {formatCurrency(vatReport.creditToCarryForward, currency, lang)}
                </p>
              </div>
            </div>
          </section>

          {/* Breakdown by Rate */}
          <section className="rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
            <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-[#335947] dark:text-[#9EC0AE]">
              {isAr ? 'تفصيل الضريبة المفوترة حسب النسبة' : 'Ventilation du Chiffre d’Affaires & TVA Collectée par taux'}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] text-start text-xs">
                <thead>
                  <tr className="border-b border-[#DCE7E0] text-[#335947] dark:border-[#1E3A2D] dark:text-[#9EC0AE]">
                    <th className="py-2 pe-3">{isAr ? 'نسبة TVA' : 'Taux TVA'}</th>
                    <th className="py-2 pe-3 text-end">{isAr ? 'الأساس HT' : 'Base HT'}</th>
                    <th className="py-2 pe-3 text-end">{isAr ? 'مبلغ TVA' : 'Montant TVA'}</th>
                    <th className="py-2 text-end">{isAr ? 'المجموع TTC' : 'Total TTC'}</th>
                  </tr>
                </thead>
                <tbody>
                  {vatReport.collectedByRate.map((r) => (
                    <tr
                      key={r.rate}
                      className="border-b border-[#DCE7E0]/45 last:border-0 dark:border-[#1E3A2D]/45"
                    >
                      <td className="py-2 pe-3 font-semibold">{r.rate}%</td>
                      <td className="py-2 pe-3 text-end tabular-nums">{formatCurrency(r.baseHt, currency, lang)}</td>
                      <td className="py-2 pe-3 text-end tabular-nums font-semibold">
                        {formatCurrency(r.vatAmount, currency, lang)}
                      </td>
                      <td className="py-2 text-end tabular-nums">{formatCurrency(r.totalTtc, currency, lang)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Relevé de Déductions DGI */}
          <section className="rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
            <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-[#335947] dark:text-[#9EC0AE]">
              {isAr
                ? 'كشف خصومات الضريبة على القيمة المضافة (Relevé de Déductions DGI)'
                : 'Relevé des Déductions TVA (Annexe DGI / Simpl-TVA)'}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-start text-xs">
                <thead>
                  <tr className="border-b border-[#DCE7E0] text-[#335947] dark:border-[#1E3A2D] dark:text-[#9EC0AE]">
                    <th className="py-2 pe-2">#</th>
                    <th className="py-2 pe-2">{isAr ? 'رقم الفاتورة' : 'N° Pièce'}</th>
                    <th className="py-2 pe-2">{isAr ? 'تاريخ الفاتورة' : 'Date fac.'}</th>
                    <th className="py-2 pe-2">{isAr ? 'المورد' : 'Fournisseur'}</th>
                    <th className="py-2 pe-2">IF / ICE</th>
                    <th className="py-2 pe-2">{isAr ? 'الأداء' : 'Mode'}</th>
                    <th className="py-2 pe-2 text-end">HT</th>
                    <th className="py-2 pe-2 text-end">{isAr ? 'النسبة' : 'Taux'}</th>
                    <th className="py-2 pe-2 text-end">{isAr ? 'TVA المسترجعة' : 'TVA Déduct.'}</th>
                    <th className="py-2 text-end">TTC</th>
                  </tr>
                </thead>
                <tbody>
                  {vatReport.deductionSchedule.map((row, idx) => (
                    <tr
                      key={`${row.pieceNumber}-${idx}`}
                      className="border-b border-[#DCE7E0]/45 last:border-0 dark:border-[#1E3A2D]/45"
                    >
                      <td className="py-2 pe-2 tabular-nums">{idx + 1}</td>
                      <td className="py-2 pe-2 font-mono-code">{row.pieceNumber}</td>
                      <td className="py-2 pe-2 tabular-nums">{row.invoiceDate}</td>
                      <td className="py-2 pe-2 font-medium">{row.supplierName}</td>
                      <td className="py-2 pe-2 font-mono-code text-[11px]">
                        {row.supplierIf || row.supplierIce ? (
                          <span>
                            {row.supplierIf ? `IF:${row.supplierIf}` : ''}{' '}
                            {row.supplierIce ? `ICE:${row.supplierIce}` : ''}
                          </span>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400">
                            {isAr ? 'ناقص IF/ICE' : 'IF/ICE manquant'}
                          </span>
                        )}
                      </td>
                      <td className="py-2 pe-2">{row.paymentMethod}</td>
                      <td className="py-2 pe-2 text-end tabular-nums">{formatNumber(row.amountHt, lang)}</td>
                      <td className="py-2 pe-2 text-end tabular-nums">{row.vatRate}%</td>
                      <td className="py-2 pe-2 text-end tabular-nums font-semibold text-[#115E3B] dark:text-[#34D399]">
                        {formatNumber(row.deductibleVatAmount, lang)}
                      </td>
                      <td className="py-2 text-end tabular-nums">{formatNumber(row.amountTtc, lang)}</td>
                    </tr>
                  ))}
                  {vatReport.deductionSchedule.length === 0 && (
                    <tr>
                      <td colSpan={10} className="py-6 text-center text-[#335947] dark:text-[#9EC0AE]">
                        {isAr ? 'لا توجد ضريبة قابلة للاسترجاع في هذه الفترة.' : 'Aucune déduction TVA enregistrée sur cette période.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Saved Declarations History */}
          {declarations.length > 0 && (
            <section className="rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-[#335947] dark:text-[#9EC0AE]">
                {isAr ? 'سجل التصريحات المحفوظة' : 'Historique des déclarations TVA enregistrées'}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-start text-xs">
                  <thead>
                    <tr className="border-b border-[#DCE7E0] text-[#335947] dark:border-[#1E3A2D] dark:text-[#9EC0AE]">
                      <th className="py-2 pe-3">{isAr ? 'الفترة' : 'Période'}</th>
                      <th className="py-2 pe-3 text-end">{isAr ? 'محصلة' : 'Collectée'}</th>
                      <th className="py-2 pe-3 text-end">{isAr ? 'مسترجعة' : 'Déductible'}</th>
                      <th className="py-2 pe-3 text-end">{isAr ? 'مستحقة' : 'TVA Due'}</th>
                      <th className="py-2 pe-3 text-end">{isAr ? 'رصيد مرحّل' : 'Crédit Report'}</th>
                      <th className="py-2 text-end" />
                    </tr>
                  </thead>
                  <tbody>
                    {declarations.map((dec) => (
                      <tr
                        key={dec.id}
                        className="border-b border-[#DCE7E0]/45 last:border-0 dark:border-[#1E3A2D]/45"
                      >
                        <td className="py-2 pe-3 font-mono-code font-bold text-[#115E3B] dark:text-[#34D399]">
                          {dec.periodKey}
                        </td>
                        <td className="py-2 pe-3 text-end tabular-nums">{formatNumber(dec.collectedVat, lang)}</td>
                        <td className="py-2 pe-3 text-end tabular-nums">{formatNumber(dec.deductibleVat, lang)}</td>
                        <td className="py-2 pe-3 text-end tabular-nums font-bold">{formatNumber(dec.vatDue, lang)}</td>
                        <td className="py-2 pe-3 text-end tabular-nums">{formatNumber(dec.creditReport, lang)}</td>
                        <td className="py-2 text-end">
                          {canDeleteRecords && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteVatDeclaration(dec.id)}
                              className="text-red-600 hover:underline dark:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 5: ÉTATS DE SYNTHÈSE (CPC, BILAN, IS/IR) */}
      {activeTab === 'statements' && (
        <div className="space-y-5">
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE7E0] bg-white p-4 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
            <div className="flex items-center gap-2.5">
              <label className="text-xs font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                {isAr ? 'السنة المالية:' : 'Exercice fiscal :'}
              </label>
              <input
                type="number"
                min={2020}
                max={2100}
                value={statementYear}
                onChange={(e) => setStatementYear(Number(e.target.value) || now.getFullYear())}
                className="tabular-nums min-h-[38px] w-24 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-bold dark:border-[#1E3A2D] dark:bg-[#091611]"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handlePrintCpcPdf()}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-semibold text-[#115E3B] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#34D399]"
              >
                <Printer className="h-4 w-4" />
                <span>{isAr ? 'PDF جدول الحسابات CPC' : 'PDF CPC'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handlePrintBilanPdf()}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-semibold text-[#115E3B] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#34D399]"
              >
                <Printer className="h-4 w-4" />
                <span>{isAr ? 'PDF الميزانية Bilan' : 'PDF Bilan'}</span>
              </button>
            </div>
          </section>

          {/* CPC & IS/IR Simulation */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#DCE7E0] bg-white p-5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <h2 className="mb-3 font-display text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                {isAr ? `حساب العائدات والتكاليف CPC (${statementYear})` : `Compte de Produits et Charges — CPC (${statementYear})`}
              </h2>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between font-bold text-[#115E3B] dark:text-[#34D399]">
                  <span>I. {isAr ? 'عائدات الاستغلال' : "Produits d'exploitation"}</span>
                  <span className="tabular-nums">{formatCurrency(cpcSummary.totalOperatingProducts, currency, lang)}</span>
                </div>
                {cpcSummary.operatingProducts.map((l) => (
                  <div key={l.code} className="flex justify-between ps-3 text-[#335947] dark:text-[#9EC0AE]">
                    <span>{l.code} — {isAr ? l.labelAr : l.labelFr}</span>
                    <span className="tabular-nums">{formatNumber(l.amount, lang)}</span>
                  </div>
                ))}

                <div className="mt-2 flex justify-between border-t border-[#DCE7E0] pt-2 font-bold text-[#0B1F16] dark:border-[#1E3A2D] dark:text-[#F2F9F5]">
                  <span>II. {isAr ? 'تكاليف الاستغلال' : "Charges d'exploitation"}</span>
                  <span className="tabular-nums">{formatCurrency(cpcSummary.totalOperatingCharges, currency, lang)}</span>
                </div>
                {cpcSummary.operatingCharges.map((l) => (
                  <div key={l.code} className="flex justify-between ps-3 text-[#335947] dark:text-[#9EC0AE]">
                    <span>{l.code} — {isAr ? l.labelAr : l.labelFr}</span>
                    <span className="tabular-nums">{formatNumber(l.amount, lang)}</span>
                  </div>
                ))}

                <div className="flex justify-between border-t border-[#DCE7E0] pt-2 font-bold dark:border-[#1E3A2D]">
                  <span>III. {isAr ? 'نتيجة الاستغلال' : "Résultat d'exploitation"}</span>
                  <span className="tabular-nums">{formatCurrency(cpcSummary.operatingResult, currency, lang)}</span>
                </div>
                <div className="flex justify-between text-[#335947] dark:text-[#9EC0AE]">
                  <span>VI. {isAr ? 'النتيجة المالية' : 'Résultat financier'}</span>
                  <span className="tabular-nums">{formatNumber(cpcSummary.financialResult, lang)}</span>
                </div>
                <div className="flex justify-between text-[#335947] dark:text-[#9EC0AE]">
                  <span>X. {isAr ? 'النتيجة غير الجارية' : 'Résultat non courant'}</span>
                  <span className="tabular-nums">{formatNumber(cpcSummary.nonCurrentResult, lang)}</span>
                </div>
                <div className="flex justify-between border-t border-[#DCE7E0] pt-2 font-semibold dark:border-[#1E3A2D]">
                  <span>XI. {isAr ? 'النتيجة قبل الضريبة' : 'Résultat avant impôts'}</span>
                  <span className="tabular-nums">{formatCurrency(cpcSummary.resultBeforeTax, currency, lang)}</span>
                </div>
                <div className="flex justify-between rounded-xl bg-[#ECF7F1] px-3 py-2 font-bold text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
                  <span>XIII. {isAr ? 'النتيجة الصافية للدورة' : "Résultat net de l'exercice"}</span>
                  <span className="tabular-nums">{formatCurrency(cpcSummary.netResult, currency, lang)}</span>
                </div>
              </div>
            </section>

            {/* Simulation IS / IR / CM */}
            <section className="rounded-2xl border border-[#DCE7E0] bg-white p-5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <h2 className="mb-3 font-display text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                {isAr
                  ? 'محاكاة الضريبة (IS / IR) والحد الأدنى للضريبة'
                  : 'Simulation IS / IR & Cotisation Minimale (DGI)'}
              </h2>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#335947] dark:text-[#9EC0AE]">{isAr ? 'النظام المختار' : 'Régime appliqué'}</span>
                  <span className="font-bold text-[#115E3B] dark:text-[#34D399]">{corporateTaxSummary.effectiveRateLabel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#335947] dark:text-[#9EC0AE]">{isAr ? 'رقم المعاملات HT' : 'Chiffre d’affaires HT'}</span>
                  <span className="tabular-nums font-semibold">{formatCurrency(corporateTaxSummary.turnoverHt, currency, lang)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#335947] dark:text-[#9EC0AE]">{isAr ? 'الربح الخاضع للضريبة' : 'Bénéfice comptable avant impôt'}</span>
                  <span className="tabular-nums font-semibold">{formatCurrency(corporateTaxSummary.accountingProfit, currency, lang)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#335947] dark:text-[#9EC0AE]">{isAr ? 'الضريبة النظرية' : 'Impôt théorique (IS / IR)'}</span>
                  <span className="tabular-nums">{formatCurrency(corporateTaxSummary.estimatedIsOrIr, currency, lang)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#335947] dark:text-[#9EC0AE]">
                    {isAr ? `الحد الأدنى للضريبة (${taxSettings.minContributionRate}%)` : `Cotisation Minimale (${taxSettings.minContributionRate}%)`}
                  </span>
                  <span className="tabular-nums">{formatCurrency(corporateTaxSummary.minContributionAmount, currency, lang)}</span>
                </div>
                <div className="flex justify-between border-t border-[#DCE7E0] pt-2 dark:border-[#1E3A2D]">
                  <span className="text-[#335947] dark:text-[#9EC0AE]">{isAr ? 'الأقساط المؤداة + RAS' : 'Acomptes versés + RAS'}</span>
                  <span className="tabular-nums">
                    {formatCurrency(corporateTaxSummary.acomptesPaid + corporateTaxSummary.rasAmount, currency, lang)}
                  </span>
                </div>
                <div className="flex justify-between rounded-xl bg-[#ECF7F1] px-3 py-2 font-bold text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
                  <span>
                    {corporateTaxSummary.netBalanceDue > 0
                      ? isAr
                        ? 'الرصيد المستحق للأداء'
                        : 'Reliquat IS/IR à payer'
                      : isAr
                        ? 'فائض الدفع للترحيل'
                        : 'Excédent de versement'}
                  </span>
                  <span className="tabular-nums">
                    {formatCurrency(
                      corporateTaxSummary.netBalanceDue > 0
                        ? corporateTaxSummary.netBalanceDue
                        : corporateTaxSummary.excessCredit,
                      currency,
                      lang
                    )}
                  </span>
                </div>
                <div className="rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] p-3 text-[11px] text-[#335947] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#9EC0AE]">
                  {isAr ? 'الأقساط ربع السنوية التقديرية (31/03 · 30/06 · 30/09 · 31/12):' : '4 Acomptes provisionnels estimés (31/03 · 30/06 · 30/09 · 31/12) :'}{' '}
                  <strong className="tabular-nums text-[#0B1F16] dark:text-[#F2F9F5]">
                    {formatCurrency(corporateTaxSummary.quarterlyInstallment, currency, lang)} / trim.
                  </strong>
                </div>
              </div>
            </section>
          </div>

          {/* BILAN CGNC (Actif / Passif) */}
          <section className="rounded-2xl border border-[#DCE7E0] bg-white p-5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                {isAr ? `الميزانية الختامية CGNC (${statementEnd})` : `Bilan Comptable CGNC au ${statementEnd}`}
              </h2>
              <span
                className={`text-xs font-bold ${
                  bilanSummary.isBalanced
                    ? 'text-[#115E3B] dark:text-[#34D399]'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {bilanSummary.isBalanced
                  ? isAr
                    ? 'متوازن: الأصول = الخصوم'
                    : 'Équilibre vérifié : Actif = Passif'
                  : isAr
                    ? 'فارق في التوازن'
                    : `Écart Actif/Passif : ${formatNumber(bilanSummary.totalActif - bilanSummary.totalPassif, lang)}`}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="space-y-2 text-xs">
                <p className="font-bold uppercase tracking-wide text-[#115E3B] dark:text-[#34D399]">
                  {isAr ? 'الأصول (ACTIF)' : 'ACTIF'}
                </p>
                {[...bilanSummary.actifImmobilise, ...bilanSummary.actifCirculant, ...bilanSummary.tresorerieActif].map((l) => (
                  <div
                    key={l.code}
                    className="flex justify-between border-b border-[#DCE7E0]/45 py-1.5 dark:border-[#1E3A2D]/45"
                  >
                    <span>
                      <span className="font-mono-code me-1.5 text-[#335947] dark:text-[#9EC0AE]">{l.code}</span>
                      {isAr ? l.labelAr : l.labelFr}
                    </span>
                    <span className="tabular-nums font-medium">{formatNumber(l.amount, lang)}</span>
                  </div>
                ))}
                <div className="flex justify-between rounded-xl bg-[#ECF7F1] px-3 py-2 font-bold text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
                  <span>{isAr ? 'مجموع الأصول' : 'TOTAL ACTIF'}</span>
                  <span className="tabular-nums">{formatCurrency(bilanSummary.totalActif, currency, lang)}</span>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <p className="font-bold uppercase tracking-wide text-[#115E3B] dark:text-[#34D399]">
                  {isAr ? 'الخصوم (PASSIF)' : 'PASSIF'}
                </p>
                {[...bilanSummary.financementPermanent, ...bilanSummary.passifCirculant, ...bilanSummary.tresoreriePassif].map((l) => (
                  <div
                    key={l.code}
                    className="flex justify-between border-b border-[#DCE7E0]/45 py-1.5 dark:border-[#1E3A2D]/45"
                  >
                    <span>
                      <span className="font-mono-code me-1.5 text-[#335947] dark:text-[#9EC0AE]">{l.code}</span>
                      {isAr ? l.labelAr : l.labelFr}
                    </span>
                    <span className="tabular-nums font-medium">{formatNumber(l.amount, lang)}</span>
                  </div>
                ))}
                <div className="flex justify-between rounded-xl bg-[#ECF7F1] px-3 py-2 font-bold text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
                  <span>{isAr ? 'مجموع الخصوم' : 'TOTAL PASSIF'}</span>
                  <span className="tabular-nums">{formatCurrency(bilanSummary.totalPassif, currency, lang)}</span>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 6: EXPORTS COMPTABLE & PARAMÈTRES FISCAUX */}
      {activeTab === 'exports_settings' && (
        <div className="space-y-5">
          {/* Export Cards */}
          <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="flex flex-col justify-between rounded-2xl border border-[#DCE7E0] bg-white p-5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <div>
                <FileSpreadsheet className="h-7 w-7 text-[#115E3B] dark:text-[#34D399]" />
                <h3 className="mt-3 font-display text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {isAr ? 'ملف Excel المحاسبي الكامل' : 'Classeur Excel Comptable (.xlsx)'}
                </h3>
                <p className="mt-1 text-xs text-[#335947] dark:text-[#9EC0AE]">
                  {isAr
                    ? '7 أوراق عمل جاهزة للخبير المحاسبي: اليومية، الميزان، الأستاذ، TVA، الخصومات، CPC، الميزانية.'
                    : '7 onglets prêts pour votre expert-comptable : Journal Général, Balance, Grand-Livre, TVA, Relevé déductions, CPC et Bilan.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleExportExcel()}
                className="mt-4 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#115E3B] text-xs font-semibold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
              >
                <Download className="h-4 w-4" />
                <span>{isAr ? 'تحميل .xlsx' : 'Télécharger .xlsx'}</span>
              </button>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-[#DCE7E0] bg-white p-5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <div>
                <FileText className="h-7 w-7 text-[#115E3B] dark:text-[#34D399]" />
                <h3 className="mt-3 font-display text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {isAr ? 'استيراد Sage 100 / Ciel / JBS' : 'Export Sage 100 / Ciel / JBS (.csv)'}
                </h3>
                <p className="mt-1 text-xs text-[#335947] dark:text-[#9EC0AE]">
                  {isAr
                    ? 'ملف CSV بفاصل منقوطة (;) وتاريخ JJ/MM/AAAA متوافق مع برامج المحاسبة المغربية.'
                    : 'Format d’import comptable marocain (séparateur « ; », UTF-8 BOM, dates JJ/MM/AAAA, comptes tiers et lettrage).'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleExportSageCsv()}
                className="mt-4 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#115E3B] text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#10B981] dark:text-[#34D399] dark:hover:bg-[#132B20]"
              >
                <Download className="h-4 w-4" />
                <span>{isAr ? 'تحميل CSV المحاسبة' : 'Télécharger CSV Sage/Ciel'}</span>
              </button>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-[#DCE7E0] bg-white p-5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <div>
                <ShieldCheck className="h-7 w-7 text-[#115E3B] dark:text-[#34D399]" />
                <h3 className="mt-3 font-display text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {isAr ? 'ملف Simpl-TVA (المديرية العامة للضرائب)' : 'Télé-déclaration DGI Simpl-TVA (.xml)'}
                </h3>
                <p className="mt-1 text-xs text-[#335947] dark:text-[#9EC0AE]">
                  {isAr
                    ? `ملف XML الرسمي لجدول خصم الضريبة للفترة ${vatReport.periodKey}.`
                    : `XML structuré du Relevé de Déductions DGI pour la période active (${vatReport.periodKey}).`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleExportSimplTvaXml()}
                className="mt-4 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#115E3B] text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#10B981] dark:text-[#34D399] dark:hover:bg-[#132B20]"
              >
                <Download className="h-4 w-4" />
                <span>{isAr ? 'تحميل XML DGI' : 'Télécharger XML Simpl-TVA'}</span>
              </button>
            </div>
          </section>

          {/* Moroccan Fiscal & Legal Settings Form */}
          <form
            onSubmit={(e) => void handleSaveTaxSettings(e)}
            className="space-y-5 rounded-2xl border border-[#DCE7E0] bg-white p-5 dark:border-[#1E3A2D] dark:bg-[#0F2119]"
          >
            <div>
              <h2 className="font-display text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                {isAr
                  ? 'الإعدادات الضريبية والبيانات القانونية للشركة'
                  : 'Paramètres Fiscaux Marocains & Mentions Légales DGI'}
              </h2>
              <p className="mt-0.5 text-xs text-[#335947] dark:text-[#9EC0AE]">
                {isAr
                  ? 'تُستخدم هذه المعطيات في الفواتير، الميزان، وحساب TVA و IS/IR.'
                  : 'Ces paramètres pilotent la génération des journaux, le calcul TVA/IS et les mentions légales de vos factures.'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {isAr ? 'الاسم التجاري / الشركة' : 'Raison sociale / Enseigne'}
                </label>
                <input
                  type="text"
                  value={legalFormFields.storeName}
                  onChange={(e) => setLegalFormFields((p) => ({ ...p, storeName: e.target.value }))}
                  className="min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {isAr ? 'الشكل القانوني' : 'Forme juridique'}
                </label>
                <select
                  value={taxForm.companyLegalForm}
                  onChange={(e) =>
                    setTaxForm((p) => ({
                      ...p,
                      companyLegalForm: e.target.value as MoroccanLegalForm,
                    }))
                  }
                  className="min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                >
                  <option value="SARL">SARL</option>
                  <option value="SARL_AU">SARL AU</option>
                  <option value="SA">SA</option>
                  <option value="SNC">SNC</option>
                  <option value="PP">Personne Physique (PP)</option>
                  <option value="AUTO_ENTREPRENEUR">Auto-entrepreneur</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">ICE (15 chiffres)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={legalFormFields.companyIce}
                  onChange={(e) => setLegalFormFields((p) => ({ ...p, companyIce: e.target.value }))}
                  className="font-mono-code min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Identifiant Fiscal (IF)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={legalFormFields.companyIf}
                  onChange={(e) => setLegalFormFields((p) => ({ ...p, companyIf: e.target.value }))}
                  className="font-mono-code min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Registre du Commerce (RC)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={legalFormFields.companyRc}
                  onChange={(e) => setLegalFormFields((p) => ({ ...p, companyRc: e.target.value }))}
                  className="font-mono-code min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Taxe Professionnelle (Patente)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={taxForm.companyPatente}
                  onChange={(e) => setTaxForm((p) => ({ ...p, companyPatente: e.target.value }))}
                  className="font-mono-code min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">N° CNSS</label>
                <input
                  type="text"
                  dir="ltr"
                  value={legalFormFields.companyCnss}
                  onChange={(e) => setLegalFormFields((p) => ({ ...p, companyCnss: e.target.value }))}
                  className="font-mono-code min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">
                  {isAr ? 'العنوان القانوني' : 'Adresse du siège social'}
                </label>
                <input
                  type="text"
                  value={legalFormFields.companyAddress}
                  onChange={(e) => setLegalFormFields((p) => ({ ...p, companyAddress: e.target.value }))}
                  className="min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-[#DCE7E0] pt-4 sm:grid-cols-4 dark:border-[#1E3A2D]">
              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? 'نظام TVA' : 'Régime TVA'}</label>
                <select
                  value={taxForm.vatRegime}
                  onChange={(e) =>
                    setTaxForm((p) => ({ ...p, vatRegime: e.target.value as MoroccanVatRegime }))
                  }
                  className="min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                >
                  <option value="encaissement">Encaissement (Droit commun)</option>
                  <option value="debit">Débit (Option facturation)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? 'دورية TVA' : 'Périodicité TVA'}</label>
                <select
                  value={taxForm.vatPeriodicity}
                  onChange={(e) =>
                    setTaxForm((p) => ({
                      ...p,
                      vatPeriodicity: e.target.value as MoroccanVatPeriodicity,
                    }))
                  }
                  className="min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                >
                  <option value="monthly">{isAr ? 'شهري (CA ≥ 1M DH)' : 'Mensuelle'}</option>
                  <option value="quarterly">{isAr ? 'ربع سنوي (CA < 1M DH)' : 'Trimestrielle'}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? 'نسبة TVA الافتراضية' : 'Taux TVA ventes (%)'}</label>
                <select
                  value={taxForm.defaultSalesVatRate}
                  onChange={(e) =>
                    setTaxForm((p) => ({ ...p, defaultSalesVatRate: Number(e.target.value) }))
                  }
                  className="min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                >
                  {VAT_RATES.map((r) => (
                    <option key={r} value={r}>
                      {r}% {r === 20 ? '(Normal)' : r === 0 ? '(Exonéré)' : '(Réduit)'}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Prorata déduction (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="1"
                  value={taxForm.vatProrata}
                  onChange={(e) => setTaxForm((p) => ({ ...p, vatProrata: Number(e.target.value) }))}
                  className="tabular-nums min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? 'ضريبة الدخل/الشركات' : 'Régime IS / IR'}</label>
                <select
                  value={taxForm.corporateTaxMode}
                  onChange={(e) =>
                    setTaxForm((p) => ({
                      ...p,
                      corporateTaxMode: e.target.value as MoroccanCorporateTaxMode,
                    }))
                  }
                  className="min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                >
                  <option value="is">IS (Impôt sur les Sociétés)</option>
                  <option value="ir">IR (Barème progressif LF 2025)</option>
                  <option value="auto_entrepreneur">Auto-entrepreneur (1% CA)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Crédit TVA reporté (MAD)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={taxForm.carriedVatCredit}
                  onChange={(e) =>
                    setTaxForm((p) => ({ ...p, carriedVatCredit: Number(e.target.value) || 0 }))
                  }
                  className="tabular-nums min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Acomptes IS/IR versés</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={taxForm.acomptesPaid}
                  onChange={(e) =>
                    setTaxForm((p) => ({ ...p, acomptesPaid: Number(e.target.value) || 0 }))
                  }
                  className="tabular-nums min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Retenues à la source (RAS)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={taxForm.rasAmount}
                  onChange={(e) =>
                    setTaxForm((p) => ({ ...p, rasAmount: Number(e.target.value) || 0 }))
                  }
                  className="tabular-nums min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-1 text-xs">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={taxForm.vatOnMargin}
                  onChange={(e) => setTaxForm((p) => ({ ...p, vatOnMargin: e.target.checked }))}
                  className="h-4 w-4 rounded border-[#DCE7E0] text-[#115E3B]"
                />
                <span>
                  {isAr
                    ? 'TVA على الهامش (تجارة التحف والأشياء المستعملة - المادة 125 مكرر)'
                    : 'Régime TVA sur la marge (Négociants d’antiquités & biens d’occasion — Art. 125 bis CGI)'}
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={taxForm.includeBlInJournal}
                  onChange={(e) => setTaxForm((p) => ({ ...p, includeBlInJournal: e.target.checked }))}
                  className="h-4 w-4 rounded border-[#DCE7E0] text-[#115E3B]"
                />
                <span>
                  {isAr
                    ? 'إدراج سندات التسليم (BL) غير المفوترة في يومية المبيعات'
                    : 'Inclure les Bons de Livraison (BL) non facturés dans le journal VT'}
                </span>
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingTaxSettings}
                className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#115E3B] px-6 text-xs font-semibold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
              >
                <Check className="h-4 w-4" />
                <span>{savingTaxSettings ? '...' : isAr ? 'حفظ الإعدادات الضريبية' : 'Enregistrer les paramètres fiscaux'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MANUAL DOUBLE-ENTRY MODAL */}
      {entryModalOpen && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setEntryModalOpen(false)}
        >
          <div
            className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-3xl border border-[#DCE7E0] bg-white p-5 shadow-xl sm:rounded-3xl dark:border-[#1E3A2D] dark:bg-[#0F2119]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                {isAr ? 'إضافة قيد محاسبي مزدوج (OD / يدوي)' : 'Nouvelle écriture comptable en partie double'}
              </h2>
              <button
                type="button"
                onClick={() => setEntryModalOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#335947] hover:bg-[#ECF7F1] dark:text-[#9EC0AE]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveManualEntry(e)} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold">{isAr ? 'اليومية' : 'Journal'}</label>
                  <select
                    value={entryJournal}
                    onChange={(e) => setEntryJournal(e.target.value as AccountingJournalCode)}
                    className="min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-bold dark:border-[#1E3A2D] dark:bg-[#091611]"
                  >
                    {JOURNAL_CODES.map((c) => (
                      <option key={c} value={c}>
                        {getJournalDisplayName(c, lang)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">{isAr ? 'التاريخ' : 'Date'}</label>
                  <input
                    type="date"
                    required
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">{isAr ? 'رقم الوثيقة' : 'N° Pièce'}</label>
                  <input
                    type="text"
                    value={entryPiece}
                    onChange={(e) => setEntryPiece(e.target.value)}
                    placeholder="OD-2026-001"
                    className="font-mono-code min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">{isAr ? 'وسيلة الأداء' : 'Mode règlement'}</label>
                  <select
                    value={entryPaymentMethod}
                    onChange={(e) => setEntryPaymentMethod(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                  >
                    <option value="transfer">Virement</option>
                    <option value="cash">Espèces</option>
                    <option value="check">Chèque</option>
                    <option value="bill_of_exchange">Effet / LCN</option>
                    <option value="card">Carte</option>
                    <option value="credit">À crédit</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">{isAr ? 'البيان' : 'Libellé de l’écriture'} *</label>
                <input
                  type="text"
                  required
                  value={entryLabel}
                  onChange={(e) => setEntryLabel(e.target.value)}
                  placeholder="Ex: Loyer showroom mois en cours / Dotation amortissement..."
                  className="min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                    {isAr ? 'أسطر القيد (مدين / دائن)' : 'Lignes comptables'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEntryLines((prev) => [
                        ...prev,
                        { accountCode: '6111', debit: 0, credit: 0, tvaRate: 0 },
                      ])
                    }
                    className="flex items-center gap-1 rounded-lg bg-[#ECF7F1] px-2.5 py-1 text-xs font-semibold text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{isAr ? 'إضافة سطر' : 'Ajouter ligne'}</span>
                  </button>
                </div>

                {entryLines.map((line, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] p-2.5 sm:grid-cols-12 dark:border-[#1E3A2D] dark:bg-[#091611]"
                  >
                    <div className="sm:col-span-5">
                      <select
                        value={line.accountCode}
                        onChange={(e) =>
                          setEntryLines((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, accountCode: e.target.value } : item
                            )
                          )
                        }
                        className="min-h-[38px] w-full rounded-lg border border-[#DCE7E0] bg-white px-2 text-xs dark:border-[#1E3A2D] dark:bg-[#0F2119]"
                      >
                        {accounts.map((a) => (
                          <option key={a.code} value={a.code}>
                            {a.code} — {accountLabel(a)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={line.debit || ''}
                        onChange={(e) =>
                          setEntryLines((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, debit: Number(e.target.value) || 0, credit: 0 } : item
                            )
                          )
                        }
                        placeholder="Débit"
                        className="tabular-nums min-h-[38px] w-full rounded-lg border border-[#DCE7E0] bg-white px-2 text-xs dark:border-[#1E3A2D] dark:bg-[#0F2119]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={line.credit || ''}
                        onChange={(e) =>
                          setEntryLines((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, credit: Number(e.target.value) || 0, debit: 0 } : item
                            )
                          )
                        }
                        placeholder="Crédit"
                        className="tabular-nums min-h-[38px] w-full rounded-lg border border-[#DCE7E0] bg-white px-2 text-xs dark:border-[#1E3A2D] dark:bg-[#0F2119]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <select
                        value={line.tvaRate || 0}
                        onChange={(e) =>
                          setEntryLines((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, tvaRate: Number(e.target.value) || 0 } : item
                            )
                          )
                        }
                        className="min-h-[38px] w-full rounded-lg border border-[#DCE7E0] bg-white px-2 text-xs dark:border-[#1E3A2D] dark:bg-[#0F2119]"
                      >
                        {VAT_RATES.map((r) => (
                          <option key={r} value={r}>
                            TVA {r}%
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center justify-end sm:col-span-1">
                      {entryLines.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setEntryLines((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-red-600 dark:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE7E0] bg-[#ECF7F1] px-3.5 py-2.5 text-xs dark:border-[#1E3A2D] dark:bg-[#132B20]">
                <span className="tabular-nums font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {isAr ? 'مجموع مدين:' : 'Total Débit:'} {formatNumber(entryFormTotals.totalDebit, lang)} ·{' '}
                  {isAr ? 'مجموع دائن:' : 'Total Crédit:'} {formatNumber(entryFormTotals.totalCredit, lang)}
                </span>
                <span
                  className={`tabular-nums font-bold ${
                    entryFormTotals.isBalanced
                      ? 'text-[#115E3B] dark:text-[#34D399]'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {entryFormTotals.isBalanced
                    ? isAr
                      ? 'القيد متوازن ✓'
                      : 'Écriture équilibrée ✓'
                    : `${isAr ? 'الفرق:' : 'Écart :'} ${formatNumber(entryFormTotals.diff, lang)}`}
                </span>
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setEntryModalOpen(false)}
                  className="min-h-[44px] flex-1 rounded-xl border border-[#DCE7E0] text-xs font-semibold dark:border-[#1E3A2D]"
                >
                  {isAr ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="submit"
                  disabled={!entryFormTotals.isBalanced || savingEntry}
                  className="min-h-[44px] flex-1 rounded-xl bg-[#115E3B] text-xs font-semibold text-white disabled:opacity-45 dark:bg-[#10B981] dark:text-[#052E1C]"
                >
                  {savingEntry ? '...' : isAr ? 'حفظ القيد' : 'Enregistrer l’écriture'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
