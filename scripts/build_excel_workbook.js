/**
 * Builds excel/Sales_Performance_Analysis.xlsx from the verified MySQL processed CSVs
 * and the 10,000-row raw retail dataset using ExcelJS (with live Excel formulas,
 * conditional formatting, freeze panes, and executive styling).
 */

const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');

const ROOT = path.join(__dirname, '..');
const PROCESSED_DIR = path.join(ROOT, 'data', 'processed');
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const EXCEL_DIR = path.join(ROOT, 'excel');
fs.mkdirSync(EXCEL_DIR, { recursive: true });

function parseCsv(filePath) {
  const text = fs.readFileSync(filePath, 'utf8').trim();
  const lines = text.split(/\r?\n/);
  const parseLine = (line) => {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  };
  const headers = parseLine(lines[0]);
  return lines.slice(1).map((l) => {
    const vals = parseLine(l);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? '';
    });
    return obj;
  });
}

const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

const COLORS = {
  navy: '1E3A8A',
  darkSlate: '0F172A',
  teal: '0D9488',
  lightBg: 'F1F5F9',
  zebra: 'F8FAFC',
  white: 'FFFFFF',
  border: 'CBD5E1',
  redBg: 'FEE2E2',
  redText: 'B91C1C',
  greenBg: 'DCFCE7',
  greenText: '15803D',
  amberBg: 'FEF3C7',
  amberText: 'B45309',
};

function styleBanner(ws, title, subtitle, colSpan = 8) {
  ws.mergeCells(1, 1, 1, colSpan);
  ws.mergeCells(2, 1, 2, colSpan);
  const r1 = ws.getCell(1, 1);
  r1.value = title;
  r1.font = { name: 'Segoe UI', size: 15, bold: true, color: { argb: COLORS.white } };
  r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.navy } };
  r1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 30;

  const r2 = ws.getCell(2, 1);
  r2.value = subtitle;
  r2.font = { name: 'Segoe UI', size: 10, italic: true, color: { argb: COLORS.white } };
  r2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.darkSlate } };
  r2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 20;
}

function styleTableHeader(row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: COLORS.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.navy } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: COLORS.navy } },
      bottom: { style: 'medium', color: { argb: COLORS.teal } },
      left: { style: 'thin', color: { argb: COLORS.border } },
      right: { style: 'thin', color: { argb: COLORS.border } },
    };
  });
}

function styleDataRow(row, isEven) {
  row.height = 20;
  row.eachCell((cell) => {
    cell.font = { name: 'Segoe UI', size: 10, color: { argb: COLORS.darkSlate } };
    if (isEven) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.zebra } };
    }
    cell.border = {
      top: { style: 'thin', color: { argb: COLORS.border } },
      bottom: { style: 'thin', color: { argb: COLORS.border } },
      left: { style: 'thin', color: { argb: COLORS.border } },
      right: { style: 'thin', color: { argb: COLORS.border } },
    };
    cell.alignment = { vertical: 'middle' };
  });
}

async function buildWorkbook() {
  const kpi = parseCsv(path.join(PROCESSED_DIR, 'kpi_summary.csv'))[0];
  const segments = parseCsv(path.join(PROCESSED_DIR, 'customer_segment_performance.csv'));
  const regCat = parseCsv(path.join(PROCESSED_DIR, 'region_category_performance.csv'));
  const subCat = parseCsv(path.join(PROCESSED_DIR, 'subcategory_performance.csv'));
  const monthly = parseCsv(path.join(PROCESSED_DIR, 'monthly_sales_trend.csv'));
  const discounts = parseCsv(path.join(PROCESSED_DIR, 'discount_impact_analysis.csv'));
  const topBottom = parseCsv(path.join(PROCESSED_DIR, 'top_bottom_products.csv'));
  const lossMakers = parseCsv(path.join(PROCESSED_DIR, 'loss_making_products.csv'));
  const rawOrders = parseCsv(path.join(RAW_DIR, 'retail_orders_raw.csv'));

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Shraya Mondal - Sales Performance Analytics';
  wb.created = new Date();

  // ==========================================================================
  // SHEET 1: Executive_Summary
  // ==========================================================================
  const wsExec = wb.addWorksheet('Executive_Summary', { views: [{ showGridLines: true }] });
  styleBanner(
    wsExec,
    'RETAIL SALES PERFORMANCE DASHBOARD — EXECUTIVE SUMMARY',
    'Source: MySQL 8.0 Analytical Pipeline (10,000 Retail Order Lines | Jan 2023 – Dec 2025)',
    8
  );

  wsExec.getCell('A4').value = 'PORTFOLIO KPI SCORECARD (Formula-Linked to Analytical Sheets)';
  wsExec.getCell('A4').font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: COLORS.navy } };

  const kpiRows = [
    ['Metric', 'Value', 'Benchmark / Notes'],
    ['Total Orders', { formula: 'SUM(Monthly_Trends!D5:D40)' }, '5,196 unique retail orders'],
    ['Total Order Line Items', { formula: 'SUM(Monthly_Trends!E5:E40)' }, '10,000 transactional order lines'],
    ['Total Units Sold', { formula: 'SUM(Monthly_Trends!F5:F40)' }, 'Across 60 active SKUs & 799 customers'],
    ['Total Gross Sales', { formula: 'SUM(Monthly_Trends!G5:G40)' }, 'Before promotional discounting'],
    ['Total Discount Given', { formula: 'SUM(Discount_Impact!F5:F9)' }, '14.18% of Gross Sales eroded via promos'],
    ['Total Net Sales', { formula: 'SUM(Monthly_Trends!H5:H40)' }, 'Recognized revenue after discounts'],
    ['Total Net Profit', { formula: 'SUM(Monthly_Trends!I5:I40)' }, 'Net of COGS & shipping costs'],
    ['Overall Profit Margin %', { formula: 'B11/B10' }, 'Target range: 13.0% – 16.0% across regions'],
    ['Average Order Value (AOV)', { formula: 'B10/B5' }, 'Net Sales / Total Orders'],
    ['Loss-Making Order Lines', { formula: 'SUM(Discount_Impact!J5:J9)' }, '19.93% of all order lines lost money'],
    ['Flagged Loss-Making SKUs', lossMakers.length, '12 SKUs generating negative net profit'],
  ];

  kpiRows.forEach((r, idx) => {
    const rowIdx = 5 + idx;
    const row = wsExec.getRow(rowIdx);
    row.getCell(1).value = r[0];
    row.getCell(2).value = r[1];
    row.getCell(3).value = r[2];
    wsExec.mergeCells(rowIdx, 3, rowIdx, 5);
    if (idx === 0) {
      styleTableHeader(row);
    } else {
      styleDataRow(row, idx % 2 === 0);
      row.getCell(1).font = { name: 'Segoe UI', size: 10, bold: true };
      const c2 = row.getCell(2);
      c2.alignment = { horizontal: 'right', vertical: 'middle' };
      if ([4, 5, 6, 7, 9].includes(idx)) c2.numFmt = '$#,##0.00';
      else if (idx === 8) c2.numFmt = '0.00%';
      else c2.numFmt = '#,##0';
    }
  });

  // YoY Summary Table using SUMIFS
  wsExec.getCell('A19').value = 'YEAR-OVER-YEAR PERFORMANCE SUMMARY (Dynamic SUMIFS Formulas)';
  wsExec.getCell('A19').font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: COLORS.navy } };

  const yoyHeader = wsExec.getRow(20);
  ['Year', 'Orders', 'Order Lines', 'Units Sold', 'Net Sales', 'Total Profit', 'Profit Margin %', 'Avg Discount %'].forEach((h, i) => {
    yoyHeader.getCell(i + 1).value = h;
  });
  styleTableHeader(yoyHeader);

  [2023, 2024, 2025].forEach((yr, idx) => {
    const r = 21 + idx;
    const row = wsExec.getRow(r);
    row.getCell(1).value = yr;
    row.getCell(2).value = { formula: `SUMIFS(Monthly_Trends!$D$5:$D$40,Monthly_Trends!$A$5:$A$40,A${r})` };
    row.getCell(3).value = { formula: `SUMIFS(Monthly_Trends!$E$5:$E$40,Monthly_Trends!$A$5:$A$40,A${r})` };
    row.getCell(4).value = { formula: `SUMIFS(Monthly_Trends!$F$5:$F$40,Monthly_Trends!$A$5:$A$40,A${r})` };
    row.getCell(5).value = { formula: `SUMIFS(Monthly_Trends!$H$5:$H$40,Monthly_Trends!$A$5:$A$40,A${r})` };
    row.getCell(6).value = { formula: `SUMIFS(Monthly_Trends!$I$5:$I$40,Monthly_Trends!$A$5:$A$40,A${r})` };
    row.getCell(7).value = { formula: `IFERROR(F${r}/E${r},0)` };
    row.getCell(8).value = { formula: `AVERAGEIFS(Monthly_Trends!$K$5:$K$40,Monthly_Trends!$A$5:$A$40,A${r})` };
    styleDataRow(row, idx % 2 === 1);
    row.getCell(1).alignment = { horizontal: 'center' };
    row.getCell(2).numFmt = '#,##0';
    row.getCell(3).numFmt = '#,##0';
    row.getCell(4).numFmt = '#,##0';
    row.getCell(5).numFmt = '$#,##0.00';
    row.getCell(6).numFmt = '$#,##0.00';
    row.getCell(7).numFmt = '0.00%';
    row.getCell(8).numFmt = '0.00%';
  });

  // Key Insights & Recommendations
  wsExec.getCell('A26').value = 'KEY ANALYTICAL FINDINGS & RECOMMENDATIONS';
  wsExec.getCell('A26').font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: COLORS.navy } };
  const insights = [
    '1. Discount Cliff at >20%: Orders with 0% discount earn 27.01% margin ($872.8K profit). Orders at 21-30% discount lose -10.46%, and 31%+ promos lose -74.78% (100% loss rate).',
    '2. Furniture Margin Drag: Furniture is net negative across all 4 regions (-$26,915 combined) driven by heavy LTL freight (11.8%-13.5% of sales) and deep discounting on Tables & Bookcases.',
    '3. Regional Execution Gap: West leads with 12.96% Technology margin and lowest discounting (~11.6%), while Central & South suffer from aggressive 15-16%+ discounting.',
    '4. Flagged 12 Loss-Making SKUs: 3 Technology Machines (Cubify 3D, Epson Plotter, Lexmark Printer), 4 Tables, 2 Bookcases, 2 Binders machines, and 1 Guillotine Trimmer account for -$707K in cumulative losses.',
    '5. Projected Impact: Capping discounts at 15% on promo-prone SKUs and adding a $35 LTL freight fee on bulky Tables/Bookcases is projected to recover >$350K+ in annual profit.',
  ];
  insights.forEach((text, i) => {
    const r = 27 + i;
    wsExec.mergeCells(r, 1, r, 8);
    const c = wsExec.getCell(r, 1);
    c.value = text;
    c.font = { name: 'Segoe UI', size: 10, color: { argb: COLORS.darkSlate } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: i % 2 === 0 ? COLORS.lightBg : COLORS.white } };
    wsExec.getRow(r).height = 22;
  });

  wsExec.columns = [
    { width: 28 }, { width: 18 }, { width: 16 }, { width: 16 },
    { width: 18 }, { width: 18 }, { width: 18 }, { width: 18 }
  ];

  // ==========================================================================
  // SHEET 2: Monthly_Trends
  // ==========================================================================
  const wsMonthly = wb.addWorksheet('Monthly_Trends', { views: [{ state: 'frozen', ySplit: 4 }] });
  styleBanner(wsMonthly, 'MONTHLY SALES & PROFIT TRENDS (WINDOW FUNCTION ANALYTICS)', '36-Month Time Series (2023-2025) with MoM %, YoY %, YTD Cumulative & 3M Rolling Avg', 14);

  const mHeaders = [
    'Year', 'Month #', 'Year-Month', 'Orders', 'Order Lines', 'Units Sold',
    'Gross Sales', 'Net Sales', 'Total Profit', 'Profit Margin %', 'Avg Discount %',
    'MoM Growth %', 'YoY Growth %', '3M Rolling Avg Sales'
  ];
  mHeaders.forEach((h, i) => (wsMonthly.getRow(4).getCell(i + 1).value = h));
  styleTableHeader(wsMonthly.getRow(4));

  monthly.forEach((m, idx) => {
    const r = 5 + idx;
    const row = wsMonthly.getRow(r);
    row.getCell(1).value = num(m.order_year);
    row.getCell(2).value = num(m.order_month_num);
    row.getCell(3).value = m.order_month;
    row.getCell(4).value = num(m.total_orders);
    row.getCell(5).value = num(m.order_lines);
    row.getCell(6).value = num(m.units_sold);
    row.getCell(7).value = num(m.gross_sales);
    row.getCell(8).value = num(m.net_sales);
    row.getCell(9).value = num(m.total_profit);
    row.getCell(10).value = { formula: `IFERROR(I${r}/H${r},0)` };
    row.getCell(11).value = num(m.avg_discount_pct) / 100;
    row.getCell(12).value = m.mom_sales_growth_pct === '' ? null : num(m.mom_sales_growth_pct) / 100;
    row.getCell(13).value = m.yoy_sales_growth_pct === '' ? null : num(m.yoy_sales_growth_pct) / 100;
    row.getCell(14).value = num(m.rolling_3m_avg_sales);

    styleDataRow(row, idx % 2 === 1);
    row.getCell(1).alignment = { horizontal: 'center' };
    row.getCell(2).alignment = { horizontal: 'center' };
    row.getCell(3).alignment = { horizontal: 'center' };
    row.getCell(4).numFmt = '#,##0';
    row.getCell(5).numFmt = '#,##0';
    row.getCell(6).numFmt = '#,##0';
    row.getCell(7).numFmt = '$#,##0.00';
    row.getCell(8).numFmt = '$#,##0.00';
    row.getCell(9).numFmt = '$#,##0.00';
    row.getCell(10).numFmt = '0.00%';
    row.getCell(11).numFmt = '0.00%';
    row.getCell(12).numFmt = '+0.00%;-0.00%;0.00%';
    row.getCell(13).numFmt = '+0.00%;-0.00%;0.00%';
    row.getCell(14).numFmt = '$#,##0.00';
  });

  // Total row at row 41
  const totRow = wsMonthly.getRow(41);
  totRow.getCell(1).value = 'TOTAL / AVG';
  wsMonthly.mergeCells(41, 1, 41, 3);
  totRow.getCell(4).value = { formula: 'SUM(D5:D40)' };
  totRow.getCell(5).value = { formula: 'SUM(E5:E40)' };
  totRow.getCell(6).value = { formula: 'SUM(F5:F40)' };
  totRow.getCell(7).value = { formula: 'SUM(G5:G40)' };
  totRow.getCell(8).value = { formula: 'SUM(H5:H40)' };
  totRow.getCell(9).value = { formula: 'SUM(I5:I40)' };
  totRow.getCell(10).value = { formula: 'IFERROR(I41/H41,0)' };
  totRow.getCell(11).value = { formula: 'AVERAGE(K5:K40)' };
  styleTableHeader(totRow);
  totRow.getCell(4).numFmt = '#,##0';
  totRow.getCell(5).numFmt = '#,##0';
  totRow.getCell(6).numFmt = '#,##0';
  totRow.getCell(7).numFmt = '$#,##0.00';
  totRow.getCell(8).numFmt = '$#,##0.00';
  totRow.getCell(9).numFmt = '$#,##0.00';
  totRow.getCell(10).numFmt = '0.00%';
  totRow.getCell(11).numFmt = '0.00%';

  wsMonthly.columns = [
    { width: 8 }, { width: 9 }, { width: 12 }, { width: 10 }, { width: 12 },
    { width: 11 }, { width: 15 }, { width: 15 }, { width: 14 }, { width: 14 },
    { width: 14 }, { width: 14 }, { width: 14 }, { width: 18 }
  ];

  // ==========================================================================
  // SHEET 3: Region_Category_Matrix
  // ==========================================================================
  const wsReg = wb.addWorksheet('Region_Category_Matrix', { views: [{ state: 'frozen', ySplit: 4 }] });
  styleBanner(wsReg, 'REGION & CATEGORY PERFORMANCE MATRIX', 'Regional Target Variance, Profit Margin %, Discount Culture & Customer Segment Breakdown', 12);

  const rcHeaders = [
    'Region', 'Manager', 'Category', 'Orders', 'Order Lines', 'Units',
    'Net Sales', 'Total Profit', 'Profit Margin %', 'Target Margin %', 'Variance vs Target (pts)', 'Avg Discount %'
  ];
  rcHeaders.forEach((h, i) => (wsReg.getRow(4).getCell(i + 1).value = h));
  styleTableHeader(wsReg.getRow(4));

  regCat.forEach((rc, idx) => {
    const r = 5 + idx;
    const row = wsReg.getRow(r);
    row.getCell(1).value = rc.region_name;
    row.getCell(2).value = rc.region_manager;
    row.getCell(3).value = rc.category;
    row.getCell(4).value = num(rc.total_orders);
    row.getCell(5).value = num(rc.order_lines);
    row.getCell(6).value = num(rc.total_units);
    row.getCell(7).value = num(rc.net_sales);
    row.getCell(8).value = num(rc.total_profit);
    row.getCell(9).value = { formula: `IFERROR(H${r}/G${r},0)` };
    row.getCell(10).value = num(rc.target_margin_pct) / 100;
    row.getCell(11).value = { formula: `(I${r}-J${r})*100` };
    row.getCell(12).value = num(rc.avg_discount_pct) / 100;
    styleDataRow(row, idx % 2 === 1);
    row.getCell(4).numFmt = '#,##0';
    row.getCell(5).numFmt = '#,##0';
    row.getCell(6).numFmt = '#,##0';
    row.getCell(7).numFmt = '$#,##0.00';
    row.getCell(8).numFmt = '$#,##0.00';
    row.getCell(9).numFmt = '0.00%';
    row.getCell(10).numFmt = '0.00%';
    row.getCell(11).numFmt = '+0.00;-0.00;0.00';
    row.getCell(12).numFmt = '0.00%';

    if (num(rc.total_profit) < 0) {
      row.getCell(8).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.redBg } };
      row.getCell(8).font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: COLORS.redText } };
    }
  });

  // Segment Table starting row 20
  wsReg.getCell('A19').value = 'CUSTOMER SEGMENT PERFORMANCE';
  wsReg.getCell('A19').font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: COLORS.navy } };
  ['Segment', 'Orders', 'Order Lines', 'Units Sold', 'Net Sales', 'Sales Share %', 'Total Profit', 'Profit Margin %', 'Avg Discount %'].forEach((h, i) => {
    wsReg.getRow(20).getCell(i + 1).value = h;
  });
  styleTableHeader(wsReg.getRow(20));
  segments.forEach((s, idx) => {
    const r = 21 + idx;
    const row = wsReg.getRow(r);
    row.getCell(1).value = s.segment;
    row.getCell(2).value = num(s.total_orders);
    row.getCell(3).value = num(s.line_items);
    row.getCell(4).value = num(s.units_sold);
    row.getCell(5).value = num(s.net_sales);
    row.getCell(6).value = num(s.sales_share_pct) / 100;
    row.getCell(7).value = num(s.total_profit);
    row.getCell(8).value = { formula: `IFERROR(G${r}/E${r},0)` };
    row.getCell(9).value = num(s.avg_discount_pct) / 100;
    styleDataRow(row, idx % 2 === 1);
    row.getCell(2).numFmt = '#,##0';
    row.getCell(3).numFmt = '#,##0';
    row.getCell(4).numFmt = '#,##0';
    row.getCell(5).numFmt = '$#,##0.00';
    row.getCell(6).numFmt = '0.00%';
    row.getCell(7).numFmt = '$#,##0.00';
    row.getCell(8).numFmt = '0.00%';
    row.getCell(9).numFmt = '0.00%';
  });

  // Sub-category summary at row 27
  wsReg.getCell('A26').value = 'SUB-CATEGORY PROFITABILITY RANKING';
  wsReg.getCell('A26').font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: COLORS.navy } };
  ['Category', 'Sub-Category', 'Order Lines', 'Units Sold', 'Net Sales', 'Total Profit', 'Profit Margin %', 'Avg Discount %', 'Shipping Cost'].forEach((h, i) => {
    wsReg.getRow(27).getCell(i + 1).value = h;
  });
  styleTableHeader(wsReg.getRow(27));
  subCat.forEach((sc, idx) => {
    const r = 28 + idx;
    const row = wsReg.getRow(r);
    row.getCell(1).value = sc.category;
    row.getCell(2).value = sc.sub_category;
    row.getCell(3).value = num(sc.order_lines);
    row.getCell(4).value = num(sc.units_sold);
    row.getCell(5).value = num(sc.net_sales);
    row.getCell(6).value = num(sc.total_profit);
    row.getCell(7).value = { formula: `IFERROR(F${r}/E${r},0)` };
    row.getCell(8).value = num(sc.avg_discount_pct) / 100;
    row.getCell(9).value = num(sc.total_shipping_cost);
    styleDataRow(row, idx % 2 === 1);
    row.getCell(3).numFmt = '#,##0';
    row.getCell(4).numFmt = '#,##0';
    row.getCell(5).numFmt = '$#,##0.00';
    row.getCell(6).numFmt = '$#,##0.00';
    row.getCell(7).numFmt = '0.00%';
    row.getCell(8).numFmt = '0.00%';
    row.getCell(9).numFmt = '$#,##0.00';
    if (num(sc.total_profit) < 0) {
      row.getCell(6).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.redBg } };
      row.getCell(6).font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: COLORS.redText } };
    }
  });

  wsReg.columns = [
    { width: 16 }, { width: 18 }, { width: 18 }, { width: 12 }, { width: 12 },
    { width: 12 }, { width: 15 }, { width: 15 }, { width: 15 }, { width: 15 },
    { width: 22 }, { width: 14 }
  ];

  // ==========================================================================
  // SHEET 4: Discount_Impact
  // ==========================================================================
  const wsDisc = wb.addWorksheet('Discount_Impact', { views: [{ state: 'frozen', ySplit: 4 }] });
  styleBanner(wsDisc, 'DISCOUNT IMPACT & MARGIN EROSION ANALYSIS', 'Quantifying Profitability Decay Across Promotional Discount Tiers (10,000 Order Lines)', 12);

  const dHeaders = [
    'Discount Band', 'Order Lines', 'Share of Lines %', 'Units Sold', 'Gross Sales',
    'Discount Amount', 'Net Sales', 'Total Profit', 'Profit Margin %', 'Loss Lines',
    'Loss Line Rate %', 'Margin Erosion vs 0% (pts)'
  ];
  dHeaders.forEach((h, i) => (wsDisc.getRow(4).getCell(i + 1).value = h));
  styleTableHeader(wsDisc.getRow(4));

  discounts.forEach((d, idx) => {
    const r = 5 + idx;
    const row = wsDisc.getRow(r);
    row.getCell(1).value = d.discount_band;
    row.getCell(2).value = num(d.order_lines);
    row.getCell(3).value = { formula: `B${r}/SUM($B$5:$B$9)` };
    row.getCell(4).value = num(d.units_sold);
    row.getCell(5).value = num(d.gross_sales);
    row.getCell(6).value = num(d.discount_amount);
    row.getCell(7).value = num(d.net_sales);
    row.getCell(8).value = num(d.total_profit);
    row.getCell(9).value = { formula: `IFERROR(H${r}/G${r},0)` };
    row.getCell(10).value = num(d.loss_lines);
    row.getCell(11).value = { formula: `IFERROR(J${r}/B${r},0)` };
    row.getCell(12).value = { formula: `(I${r}-$I$5)*100` };
    styleDataRow(row, idx % 2 === 1);
    row.getCell(2).numFmt = '#,##0';
    row.getCell(3).numFmt = '0.00%';
    row.getCell(4).numFmt = '#,##0';
    row.getCell(5).numFmt = '$#,##0.00';
    row.getCell(6).numFmt = '$#,##0.00';
    row.getCell(7).numFmt = '$#,##0.00';
    row.getCell(8).numFmt = '$#,##0.00';
    row.getCell(9).numFmt = '0.00%';
    row.getCell(10).numFmt = '#,##0';
    row.getCell(11).numFmt = '0.00%';
    row.getCell(12).numFmt = '+0.00;-0.00;0.00';

    if (num(d.total_profit) < 0) {
      row.getCell(8).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.redBg } };
      row.getCell(8).font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: COLORS.redText } };
    }
  });

  wsDisc.columns = [
    { width: 20 }, { width: 12 }, { width: 15 }, { width: 12 }, { width: 15 },
    { width: 15 }, { width: 15 }, { width: 15 }, { width: 15 }, { width: 12 },
    { width: 16 }, { width: 22 }
  ];

  // ==========================================================================
  // SHEET 5: Loss_Making_Products
  // ==========================================================================
  const wsLoss = wb.addWorksheet('Loss_Making_Products', { views: [{ state: 'frozen', ySplit: 4 }] });
  styleBanner(wsLoss, 'LOSS-MAKING PRODUCTS & RECOMMENDED ACTIONS', 'Flagged Negative-Margin SKUs, Root-Cause Split (<=15% vs >15% Discount) & Top/Bottom 10 Ranking', 13);

  const lHeaders = [
    'SKU', 'Product Name', 'Category', 'Sub-Category', 'Units Sold',
    'Net Sales', 'Total Profit', 'Profit Margin %', 'Avg Discount %',
    'Shipping % of Sales', 'Profit (>15% Disc)', 'Risk Flag', 'Recommended Action'
  ];
  lHeaders.forEach((h, i) => (wsLoss.getRow(4).getCell(i + 1).value = h));
  styleTableHeader(wsLoss.getRow(4));

  lossMakers.forEach((lm, idx) => {
    const r = 5 + idx;
    const row = wsLoss.getRow(r);
    row.getCell(1).value = lm.sku;
    row.getCell(2).value = lm.product_name;
    row.getCell(3).value = lm.category;
    row.getCell(4).value = lm.sub_category;
    row.getCell(5).value = num(lm.units_sold);
    row.getCell(6).value = num(lm.net_sales);
    row.getCell(7).value = num(lm.total_profit);
    row.getCell(8).value = { formula: `IFERROR(G${r}/F${r},0)` };
    row.getCell(9).value = num(lm.avg_discount_pct) / 100;
    row.getCell(10).value = num(lm.shipping_pct_of_sales) / 100;
    row.getCell(11).value = num(lm.profit_at_high_discount);
    row.getCell(12).value = lm.risk_flag;
    row.getCell(13).value = lm.recommended_action;

    styleDataRow(row, idx % 2 === 1);
    row.height = 28;
    row.getCell(5).numFmt = '#,##0';
    row.getCell(6).numFmt = '$#,##0.00';
    row.getCell(7).numFmt = '$#,##0.00';
    row.getCell(8).numFmt = '0.00%';
    row.getCell(9).numFmt = '0.00%';
    row.getCell(10).numFmt = '0.00%';
    row.getCell(11).numFmt = '$#,##0.00';
    row.getCell(7).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.redBg } };
    row.getCell(7).font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: COLORS.redText } };
    row.getCell(12).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.redBg } };
    row.getCell(12).font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: COLORS.redText } };
    row.getCell(12).alignment = { horizontal: 'center', vertical: 'middle' };
    row.getCell(13).alignment = { wrapText: true, vertical: 'middle' };
  });

  // Top 10 & Bottom 10 Ranking Table below
  const rankStart = 5 + lossMakers.length + 2;
  wsLoss.getCell(rankStart - 1, 1).value = 'TOP 10 & BOTTOM 10 PRODUCTS BY PROFIT (WINDOW RANKING)';
  wsLoss.getCell(rankStart - 1, 1).font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: COLORS.navy } };

  const tbHeaders = ['SKU', 'Product Name', 'Category', 'Sub-Category', 'Units Sold', 'Net Sales', 'Total Profit', 'Profit Margin %', 'Avg Discount %', 'Top Rank', 'Bottom Rank', 'Performance Tier'];
  tbHeaders.forEach((h, i) => (wsLoss.getRow(rankStart).getCell(i + 1).value = h));
  styleTableHeader(wsLoss.getRow(rankStart));

  topBottom.forEach((tb, idx) => {
    const r = rankStart + 1 + idx;
    const row = wsLoss.getRow(r);
    row.getCell(1).value = tb.sku;
    row.getCell(2).value = tb.product_name;
    row.getCell(3).value = tb.category;
    row.getCell(4).value = tb.sub_category;
    row.getCell(5).value = num(tb.units_sold);
    row.getCell(6).value = num(tb.net_sales);
    row.getCell(7).value = num(tb.total_profit);
    row.getCell(8).value = { formula: `IFERROR(G${r}/F${r},0)` };
    row.getCell(9).value = num(tb.avg_discount_pct) / 100;
    row.getCell(10).value = num(tb.top_profit_rank);
    row.getCell(11).value = num(tb.bottom_profit_rank);
    row.getCell(12).value = tb.performance_tier;
    styleDataRow(row, idx % 2 === 1);
    row.getCell(5).numFmt = '#,##0';
    row.getCell(6).numFmt = '$#,##0.00';
    row.getCell(7).numFmt = '$#,##0.00';
    row.getCell(8).numFmt = '0.00%';
    row.getCell(9).numFmt = '0.00%';
    const isTop = tb.performance_tier === 'Top 10 Performer';
    row.getCell(12).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isTop ? COLORS.greenBg : COLORS.redBg } };
    row.getCell(12).font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: isTop ? COLORS.greenText : COLORS.redText } };
    row.getCell(12).alignment = { horizontal: 'center', vertical: 'middle' };
  });

  wsLoss.columns = [
    { width: 13 }, { width: 34 }, { width: 16 }, { width: 14 }, { width: 11 },
    { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 16 },
    { width: 16 }, { width: 18 }, { width: 46 }
  ];

  // ==========================================================================
  // SHEET 6: Order_Data_10K (All 10,000 Retail Order Lines for PivotTables)
  // ==========================================================================
  const wsData = wb.addWorksheet('Order_Data_10K', { views: [{ state: 'frozen', ySplit: 1 }] });
  const rawHeaders = [
    'Order Item ID', 'Order ID', 'Order Date', 'Ship Date', 'Ship Mode',
    'Customer ID', 'Customer Name', 'Segment', 'Region', 'State', 'City',
    'SKU', 'Product Name', 'Category', 'Sub-Category',
    'Quantity', 'Unit Price', 'Discount Rate', 'Gross Sales', 'Net Sales',
    'Cost Amount', 'Shipping Cost', 'Profit'
  ];
  rawHeaders.forEach((h, i) => (wsData.getRow(1).getCell(i + 1).value = h));
  styleTableHeader(wsData.getRow(1));

  rawOrders.forEach((o) => {
    wsData.addRow([
      num(o.order_item_id), o.order_id, o.order_date, o.ship_date, o.ship_mode,
      o.customer_id, o.customer_name, o.segment, o.region, o.state, o.city,
      o.sku, o.product_name, o.category, o.sub_category,
      num(o.quantity), num(o.unit_price), num(o.discount_rate), num(o.gross_sales),
      num(o.net_sales), num(o.cost_amount), num(o.shipping_cost), num(o.profit)
    ]);
  });

  wsData.autoFilter = 'A1:W1';
  wsData.columns = [
    { width: 13 }, { width: 16 }, { width: 12 }, { width: 12 }, { width: 15 },
    { width: 13 }, { width: 20 }, { width: 13 }, { width: 10 }, { width: 14 }, { width: 15 },
    { width: 13 }, { width: 32 }, { width: 16 }, { width: 14 },
    { width: 10 }, { width: 12, style: { numFmt: '$#,##0.00' } }, { width: 12, style: { numFmt: '0.0%' } },
    { width: 13, style: { numFmt: '$#,##0.00' } }, { width: 13, style: { numFmt: '$#,##0.00' } },
    { width: 13, style: { numFmt: '$#,##0.00' } }, { width: 13, style: { numFmt: '$#,##0.00' } },
    { width: 13, style: { numFmt: '$#,##0.00' } }
  ];

  const outPath = path.join(EXCEL_DIR, 'Sales_Performance_Analysis.xlsx');
  await wb.xlsx.writeFile(outPath);
  console.log(`Excel workbook built successfully: ${outPath} (${rawOrders.length} rows in Order_Data_10K)`);
}

buildWorkbook().catch((err) => {
  console.error(err);
  process.exit(1);
});
