import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import type {
  AccountingEntry,
  BalanceRow,
  BilanSummary,
  CpcSummary,
  Language,
  LedgerAccountGroup,
  MoroccanTaxSettings,
  ShopSettings,
  VatDeclarationReport,
} from '../types';
import { roundMad } from './moroccanAccounting';
import { saveOrShareBlob } from './download';

function formatDateFrDmy(isoDate: string): string {
  const trimmed = (isoDate || '').trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (!match) return trimmed;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function escapeCsvCell(value: string | number): string {
  const s = String(value ?? '');
  if (s.includes(';') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function escapeXml(value: string | number): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function mapPaymentMethodToDgiCode(method: string): number {
  switch (method) {
    case 'cash':
      return 1; // Espèces
    case 'check':
      return 2; // Chèque
    case 'transfer':
      return 4; // Virement
    case 'bill_of_exchange':
      return 5; // Effet
    case 'card':
      return 6; // Prélèvement / Carte
    default:
      return 7; // Autres
  }
}

export function buildSageCielCsvBlob(
  entries: AccountingEntry[],
  currency = 'MAD'
): Blob {
  const headers = [
    'Code Journal',
    'Date Pièce',
    'N° Pièce',
    'N° Écriture',
    'N° Compte Général',
    'N° Compte Tiers',
    'Nom Tiers',
    'Libellé Écriture',
    'Débit',
    'Crédit',
    'Taux TVA',
    'Mode Règlement',
    'Lettrage',
    'Devise',
  ];

  const rows: string[] = [headers.map(escapeCsvCell).join(';')];

  const sorted = [...entries].sort((a, b) => {
    if (a.entryDate !== b.entryDate) return a.entryDate.localeCompare(b.entryDate);
    return a.entryNumber.localeCompare(b.entryNumber);
  });

  for (const entry of sorted) {
    for (const line of entry.lines) {
      const thirdPartyAccount =
        line.thirdPartyType === 'customer'
          ? `3421-${line.thirdPartyName || line.thirdPartyId}`
          : line.thirdPartyType === 'supplier'
            ? `4411-${line.thirdPartyName || line.thirdPartyId}`
            : '';
      rows.push(
        [
          entry.journalCode,
          formatDateFrDmy(entry.entryDate),
          entry.pieceNumber || entry.entryNumber,
          entry.entryNumber,
          line.accountCode,
          thirdPartyAccount,
          line.thirdPartyName || '',
          entry.label,
          roundMad(line.debit).toFixed(2).replace('.', ','),
          roundMad(line.credit).toFixed(2).replace('.', ','),
          line.tvaRate ? `${line.tvaRate}%` : '',
          entry.paymentMethod || '',
          line.letterCode || '',
          currency || 'MAD',
        ]
          .map(escapeCsvCell)
          .join(';')
      );
    }
  }

  // UTF-8 BOM for direct opening in Excel / Sage / Ciel / JBS
  const csvContent = '\uFEFF' + rows.join('\r\n');
  return new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
}

export function buildSimplTvaXmlBlob(
  report: VatDeclarationReport,
  settings: Partial<ShopSettings>
): Blob {
  const regimeCode = report.vatRegime === 'debit' ? 2 : 1; // 1: Encaissement, 2: Débit
  const periodeCode = report.periodIndex;
  const ifNumber = (settings.companyIf || '00000000').trim();

  const linesXml = report.deductionSchedule
    .map((row, idx) => {
      return `    <rd>
      <ord>${idx + 1}</ord>
      <num>${escapeXml(row.pieceNumber)}</num>
      <des>${escapeXml(row.designation.slice(0, 120))}</des>
      <mht>${roundMad(row.amountHt).toFixed(2)}</mht>
      <tva>${roundMad(row.deductibleVatAmount).toFixed(2)}</tva>
      <ttc>${roundMad(row.amountTtc).toFixed(2)}</ttc>
      <refF>
        <if>${escapeXml(row.supplierIf || '')}</if>
        <nom>${escapeXml(row.supplierName)}</nom>
        <ice>${escapeXml(row.supplierIce || '')}</ice>
      </refF>
      <tx>${roundMad(row.vatRate).toFixed(2)}</tx>
      <mp>
        <id>${mapPaymentMethodToDgiCode(row.paymentMethod)}</id>
      </mp>
      <dpai>${escapeXml(row.paymentDate || row.invoiceDate)}</dpai>
      <dfac>${escapeXml(row.invoiceDate)}</dfac>
    </rd>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<DeclarationReleveDeduction>
  <identifiantFiscal>${escapeXml(ifNumber)}</identifiantFiscal>
  <annee>${report.year}</annee>
  <periode>${periodeCode}</periode>
  <regime>${regimeCode}</regime>
  <releveDeductions>
${linesXml}
  </releveDeductions>
</DeclarationReleveDeduction>
`;

  return new Blob([xml], { type: 'application/xml;charset=utf-8' });
}

export function buildAccountantExcelBlob(params: {
  entries: AccountingEntry[];
  balance: BalanceRow[];
  ledger: LedgerAccountGroup[];
  vatReport: VatDeclarationReport;
  cpc: CpcSummary;
  bilan: BilanSummary;
  settings: Partial<ShopSettings>;
  taxSettings: MoroccanTaxSettings;
}): Blob {
  const wb = XLSX.utils.book_new();
  const { entries, balance, ledger, vatReport, cpc, bilan, settings, taxSettings } = params;

  // 1. Journal Général
  const journalRows = entries.flatMap((entry) =>
    entry.lines.map((line) => ({
      'Journal': entry.journalCode,
      'N° Écriture': entry.entryNumber,
      'Date': formatDateFrDmy(entry.entryDate),
      'N° Pièce': entry.pieceNumber,
      'Compte PCGM': line.accountCode,
      'Intitulé Compte': line.accountLabel,
      'Tiers': line.thirdPartyName || '',
      'ICE Tiers': line.thirdPartyIce || '',
      'IF Tiers': line.thirdPartyIf || '',
      'Libellé': entry.label,
      'Débit (MAD)': roundMad(line.debit),
      'Crédit (MAD)': roundMad(line.credit),
      'Taux TVA (%)': line.tvaRate || 0,
      'Lettrage': line.letterCode || '',
      'Origine': entry.isManual ? 'Manuel' : entry.sourceType || 'Auto',
    }))
  );
  const wsJournal = XLSX.utils.json_to_sheet(
    journalRows.length > 0 ? journalRows : [{ 'Info': 'Aucune écriture' }]
  );
  XLSX.utils.book_append_sheet(wb, wsJournal, 'Journal_General');

  // 2. Balance Générale
  const balanceRows = balance.map((row) => ({
    'Classe': row.classNumber,
    'Compte': row.accountCode,
    'Intitulé': row.accountLabel,
    'Mouvement Débit': roundMad(row.movementDebit),
    'Mouvement Crédit': roundMad(row.movementCredit),
    'Solde Débiteur': roundMad(row.closingDebit),
    'Solde Créditeur': roundMad(row.closingCredit),
  }));
  const wsBalance = XLSX.utils.json_to_sheet(
    balanceRows.length > 0 ? balanceRows : [{ 'Info': 'Aucune balance' }]
  );
  XLSX.utils.book_append_sheet(wb, wsBalance, 'Balance_Generale');

  // 3. Grand-Livre
  const ledgerRows = ledger.flatMap((group) =>
    group.entries.map((item) => ({
      'Compte': group.accountCode,
      'Intitulé Compte': group.accountLabel,
      'Date': formatDateFrDmy(item.entryDate),
      'Journal': item.journalCode,
      'N° Pièce': item.pieceNumber || item.entryNumber,
      'Tiers': item.thirdPartyName,
      'Libellé': item.entryLabel,
      'Débit': item.debit,
      'Crédit': item.credit,
      'Solde Cumulé': item.runningBalance,
      'Lettrage': item.letterCode,
    }))
  );
  const wsLedger = XLSX.utils.json_to_sheet(
    ledgerRows.length > 0 ? ledgerRows : [{ 'Info': 'Aucun mouvement' }]
  );
  XLSX.utils.book_append_sheet(wb, wsLedger, 'Grand_Livre');

  // 4. Déclaration TVA
  const tvaRows: Array<Record<string, string | number>> = [
    { 'Rubrique DGI': 'Entreprise / Raison sociale', 'Valeur': settings.storeName || '' },
    { 'Rubrique DGI': 'ICE', 'Valeur': settings.companyIce || '' },
    { 'Rubrique DGI': 'Identifiant Fiscal (IF)', 'Valeur': settings.companyIf || '' },
    { 'Rubrique DGI': 'RC / Patente', 'Valeur': `${settings.companyRc || ''} / ${taxSettings.companyPatente || ''}` },
    { 'Rubrique DGI': 'Période TVA', 'Valeur': `${vatReport.periodKey} (${vatReport.startDate} au ${vatReport.endDate})` },
    { 'Rubrique DGI': 'Régime TVA', 'Valeur': vatReport.vatRegime === 'encaissement' ? 'Encaissement' : 'Débit' },
    { 'Rubrique DGI': 'Prorata de déduction', 'Valeur': `${vatReport.vatProrata}%` },
    { 'Rubrique DGI': '--- TVA FACTURÉE (COLLECTÉE) ---', 'Valeur': '' },
    ...vatReport.collectedByRate.map((r) => ({
      'Rubrique DGI': `TVA Collectée ${r.rate}% (Base HT: ${r.baseHt.toFixed(2)})`,
      'Valeur': r.vatAmount,
    })),
    { 'Rubrique DGI': 'Total TVA Facturée (Collectée)', 'Valeur': vatReport.totalCollectedVat },
    { 'Rubrique DGI': '--- TVA RÉCUPÉRABLE ---', 'Valeur': '' },
    { 'Rubrique DGI': 'TVA Récupérable sur Immobilisations (34551)', 'Valeur': vatReport.deductibleImmobVat },
    { 'Rubrique DGI': 'TVA Récupérable sur Charges (34552)', 'Valeur': vatReport.deductibleChargesVat },
    { 'Rubrique DGI': 'Total TVA Récupérable', 'Valeur': vatReport.totalDeductibleVat },
    { 'Rubrique DGI': 'Crédit de TVA antérieur reporté', 'Valeur': vatReport.previousCredit },
    { 'Rubrique DGI': 'TVA NETTE À PAYER (DGI)', 'Valeur': vatReport.vatNetDue },
    { 'Rubrique DGI': 'CRÉDIT DE TVA À REPORTER', 'Valeur': vatReport.creditToCarryForward },
  ];
  const wsTva = XLSX.utils.json_to_sheet(tvaRows);
  XLSX.utils.book_append_sheet(wb, wsTva, 'Declaration_TVA');

  // 5. Relevé de déductions DGI
  const relRows = vatReport.deductionSchedule.map((r, i) => ({
    'Ordre': i + 1,
    'N° Facture / Pièce': r.pieceNumber,
    'Date Facture': formatDateFrDmy(r.invoiceDate),
    'Date Paiement': formatDateFrDmy(r.paymentDate),
    'Mode Paiement': r.paymentMethod,
    'Fournisseur': r.supplierName,
    'IF Fournisseur': r.supplierIf,
    'ICE Fournisseur': r.supplierIce,
    'Désignation': r.designation,
    'Nature': r.category === 'immob' ? 'Immobilisation' : 'Charges',
    'Montant HT': r.amountHt,
    'Taux TVA (%)': r.vatRate,
    'TVA Facturée': r.vatAmount,
    'TVA Déductible': r.deductibleVatAmount,
    'Montant TTC': r.amountTtc,
  }));
  const wsRel = XLSX.utils.json_to_sheet(
    relRows.length > 0 ? relRows : [{ 'Info': 'Aucune déduction sur la période' }]
  );
  XLSX.utils.book_append_sheet(wb, wsRel, 'Releve_Deductions_TVA');

  // 6. CPC & Bilan CGNC
  const cpcRows = [
    { 'Poste CGNC': 'I. PRODUITS D’EXPLOITATION', 'Code': '', 'Montant (MAD)': cpc.totalOperatingProducts },
    ...cpc.operatingProducts.map((l) => ({ 'Poste CGNC': `  ${l.labelFr}`, 'Code': l.code, 'Montant (MAD)': l.amount })),
    { 'Poste CGNC': 'II. CHARGES D’EXPLOITATION', 'Code': '', 'Montant (MAD)': cpc.totalOperatingCharges },
    ...cpc.operatingCharges.map((l) => ({ 'Poste CGNC': `  ${l.labelFr}`, 'Code': l.code, 'Montant (MAD)': l.amount })),
    { 'Poste CGNC': 'III. RÉSULTAT D’EXPLOITATION', 'Code': '8100', 'Montant (MAD)': cpc.operatingResult },
    { 'Poste CGNC': 'VI. RÉSULTAT FINANCIER', 'Code': '', 'Montant (MAD)': cpc.financialResult },
    { 'Poste CGNC': 'VII. RÉSULTAT COURANT', 'Code': '', 'Montant (MAD)': cpc.currentResult },
    { 'Poste CGNC': 'X. RÉSULTAT NON COURANT', 'Code': '', 'Montant (MAD)': cpc.nonCurrentResult },
    { 'Poste CGNC': 'XI. RÉSULTAT AVANT IMPÔTS', 'Code': '8600', 'Montant (MAD)': cpc.resultBeforeTax },
    { 'Poste CGNC': 'XII. IMPÔTS SUR LES RÉSULTATS', 'Code': '670', 'Montant (MAD)': cpc.incomeTaxExpense },
    { 'Poste CGNC': 'XIII. RÉSULTAT NET DE L’EXERCICE', 'Code': '8800', 'Montant (MAD)': cpc.netResult },
  ];
  const wsCpc = XLSX.utils.json_to_sheet(cpcRows);
  XLSX.utils.book_append_sheet(wb, wsCpc, 'CPC_CGNC');

  const bilanRows = [
    { 'Section': 'ACTIF', 'Rubrique': 'Actif Immobilisé', 'Montant (MAD)': bilan.totalActifImmobilise },
    ...bilan.actifImmobilise.map((l) => ({ 'Section': 'ACTIF', 'Rubrique': `  ${l.labelFr}`, 'Montant (MAD)': l.amount })),
    { 'Section': 'ACTIF', 'Rubrique': 'Actif Circulant', 'Montant (MAD)': bilan.totalActifCirculant },
    ...bilan.actifCirculant.map((l) => ({ 'Section': 'ACTIF', 'Rubrique': `  ${l.labelFr}`, 'Montant (MAD)': l.amount })),
    { 'Section': 'ACTIF', 'Rubrique': 'Trésorerie - Actif', 'Montant (MAD)': bilan.totalTresorerieActif },
    ...bilan.tresorerieActif.map((l) => ({ 'Section': 'ACTIF', 'Rubrique': `  ${l.labelFr}`, 'Montant (MAD)': l.amount })),
    { 'Section': 'ACTIF', 'Rubrique': 'TOTAL ACTIF', 'Montant (MAD)': bilan.totalActif },
    { 'Section': 'PASSIF', 'Rubrique': 'Financement Permanent', 'Montant (MAD)': bilan.totalFinancementPermanent },
    ...bilan.financementPermanent.map((l) => ({ 'Section': 'PASSIF', 'Rubrique': `  ${l.labelFr}`, 'Montant (MAD)': l.amount })),
    { 'Section': 'PASSIF', 'Rubrique': 'Passif Circulant', 'Montant (MAD)': bilan.totalPassifCirculant },
    ...bilan.passifCirculant.map((l) => ({ 'Section': 'PASSIF', 'Rubrique': `  ${l.labelFr}`, 'Montant (MAD)': l.amount })),
    { 'Section': 'PASSIF', 'Rubrique': 'Trésorerie - Passif', 'Montant (MAD)': bilan.totalTresoreriePassif },
    { 'Section': 'PASSIF', 'Rubrique': 'TOTAL PASSIF', 'Montant (MAD)': bilan.totalPassif },
  ];
  const wsBilan = XLSX.utils.json_to_sheet(bilanRows);
  XLSX.utils.book_append_sheet(wb, wsBilan, 'Bilan_CGNC');

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function printAccountingStatementPdf(params: {
  title: string;
  subtitle: string;
  settings: Partial<ShopSettings>;
  taxSettings: MoroccanTaxSettings;
  columns: Array<{ label: string; align?: 'left' | 'right' }>;
  rows: string[][];
  summaryPairs?: Array<{ label: string; value: string }>;
  filename: string;
  lang: Language;
}): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const usableWidth = pageWidth - margin * 2;
  let y = 14;

  const drawHeader = () => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(17, 94, 59);
    doc.text(params.settings.storeName || 'Gestion Antiquités', margin, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(80, 95, 88);
    const legalParts = [
      params.settings.companyIce ? `ICE: ${params.settings.companyIce}` : '',
      params.settings.companyIf ? `IF: ${params.settings.companyIf}` : '',
      params.settings.companyRc ? `RC: ${params.settings.companyRc}` : '',
      params.taxSettings.companyPatente ? `Patente: ${params.taxSettings.companyPatente}` : '',
    ].filter(Boolean);
    if (legalParts.length > 0) {
      y += 4.5;
      doc.text(legalParts.join(' · '), margin, y);
    }

    y += 6.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(params.title, margin, y);

    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(params.subtitle, margin, y);

    y += 3;
    doc.setDrawColor(200, 215, 206);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
  };

  drawHeader();

  if (params.summaryPairs && params.summaryPairs.length > 0) {
    doc.setFontSize(8.5);
    for (const pair of params.summaryPairs) {
      if (y > pageHeight - 20) {
        doc.addPage();
        y = 14;
      }
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(pair.label, margin, y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(pair.value, pageWidth - margin, y, { align: 'right' });
      y += 4.5;
    }
    y += 2;
  }

  const colCount = Math.max(1, params.columns.length);
  const colWidth = usableWidth / colCount;

  const drawTableHeader = () => {
    doc.setFillColor(236, 247, 241);
    doc.rect(margin, y - 3.5, usableWidth, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(17, 94, 59);
    params.columns.forEach((col, idx) => {
      const x = col.align === 'right' ? margin + (idx + 1) * colWidth - 1.5 : margin + idx * colWidth + 1.5;
      doc.text(col.label.slice(0, 24), x, y, { align: col.align === 'right' ? 'right' : 'left' });
    });
    y += 4.5;
  };

  drawTableHeader();

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(30, 41, 59);

  for (const row of params.rows) {
    if (y > pageHeight - 16) {
      doc.addPage();
      y = 14;
      drawTableHeader();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(30, 41, 59);
    }
    row.forEach((cell, idx) => {
      const col = params.columns[idx];
      const x = col?.align === 'right' ? margin + (idx + 1) * colWidth - 1.5 : margin + idx * colWidth + 1.5;
      doc.text(String(cell ?? '').slice(0, 28), x, y, {
        align: col?.align === 'right' ? 'right' : 'left',
      });
    });
    y += 4.5;
  }

  const blob = doc.output('blob');
  await saveOrShareBlob(blob, params.filename, params.lang);
}
