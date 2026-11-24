// Interactive Power BI-style Analytics Engine for 10,000 Retail Order Records

const REGION_TARGETS = { West: 16.0, East: 15.0, Central: 13.0, South: 14.0 };
const BAND_ORDER = [
  '0% (No Discount)',
  '1-10% (Low)',
  '11-20% (Moderate)',
  '21-30% (High)',
  '31%+ (Deep Promo)'
];

let ALL_ROWS = [];

function getDiscountBand(rate) {
  if (rate === 0) return '0% (No Discount)';
  if (rate <= 0.10) return '1-10% (Low)';
  if (rate <= 0.20) return '11-20% (Moderate)';
  if (rate <= 0.30) return '21-30% (High)';
  return '31%+ (Deep Promo)';
}

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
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
  return lines.slice(1).map((line) => {
    const vals = parseLine(line);
    const obj = {};
    headers.forEach((h, i) => (obj[h] = vals[i] ?? ''));
    const disc = parseFloat(obj.discount_rate);
    return {
      order_item_id: Number(obj.order_item_id),
      order_id: obj.order_id,
      order_date: obj.order_date,
      order_year: obj.order_date.slice(0, 4),
      order_month: obj.order_date.slice(0, 7),
      segment: obj.segment,
      region: obj.region,
      sku: obj.sku,
      product_name: obj.product_name,
      category: obj.category,
      sub_category: obj.sub_category,
      quantity: Number(obj.quantity),
      discount_rate: disc,
      discount_band: getDiscountBand(disc),
      gross_sales: parseFloat(obj.gross_sales),
      net_sales: parseFloat(obj.net_sales),
      cost_amount: parseFloat(obj.cost_amount),
      shipping_cost: parseFloat(obj.shipping_cost),
      profit: parseFloat(obj.profit)
    };
  });
}

const fmtCurrency = (v) => {
  const sign = v < 0 ? '-' : '';
  return `${sign}$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
};

const fmtCurrency2 = (v) => {
  const sign = v < 0 ? '-' : '';
  return `${sign}$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

function getRecommendation(p) {
  const shippingPct = p.netSales > 0 ? (p.shippingCost / p.netSales) * 100 : 0;
  const highDiscShare = p.lines > 0 ? (p.highDiscLines / p.lines) * 100 : 0;
  if (['Tables', 'Bookcases'].includes(p.subCategory) && shippingPct >= 11.0) {
    return 'Add $35 flat LTL freight fee, cap discount at 10%, and raise list price 10%';
  }
  if (p.category === 'Technology' && highDiscShare >= 70.0) {
    return 'Enforce 12% max promo cap, require service-contract bundle, and renegotiate vendor cost';
  }
  if (['Binders', 'Supplies'].includes(p.subCategory)) {
    return 'Discontinue standalone discounting (>15%) or replace SKU with higher-margin model';
  }
  return 'Renegotiate supplier COGS by 10% and cap promotional discounts at 10%';
}

function getFilteredRows() {
  const yr = document.getElementById('slicerYear').value;
  const reg = document.getElementById('slicerRegion').value;
  const cat = document.getElementById('slicerCategory').value;
  const seg = document.getElementById('slicerSegment').value;
  const disc = document.getElementById('slicerDiscount').value;

  return ALL_ROWS.filter((r) => {
    if (yr !== 'ALL' && r.order_year !== yr) return false;
    if (reg !== 'ALL' && r.region !== reg) return false;
    if (cat !== 'ALL' && r.category !== cat) return false;
    if (seg !== 'ALL' && r.segment !== seg) return false;
    if (disc !== 'ALL' && r.discount_band !== disc) return false;
    return true;
  });
}

function showTooltip(evt, html) {
  const tt = document.getElementById('svgTooltip');
  tt.innerHTML = html;
  tt.style.display = 'block';
  tt.style.left = `${Math.min(window.innerWidth - 255, evt.clientX + 14)}px`;
  tt.style.top = `${Math.max(10, evt.clientY - 12)}px`;
}

function hideTooltip() {
  document.getElementById('svgTooltip').style.display = 'none';
}

function renderMonthlyChart(rows) {
  const container = document.getElementById('monthlyTrendChart');
  const byMonth = new Map();
  for (const r of rows) {
    if (!byMonth.has(r.order_month)) {
      byMonth.set(r.order_month, { month: r.order_month, netSales: 0, profit: 0 });
    }
    const m = byMonth.get(r.order_month);
    m.netSales += r.net_sales;
    m.profit += r.profit;
  }
  const data = Array.from(byMonth.values()).sort((a, b) => a.month.localeCompare(b.month));
  if (data.length === 0) {
    container.innerHTML = '<p style="color:#64748b;padding:24px;">No monthly records match current slicers.</p>';
    return;
  }

  const w = Math.max(660, data.length * 24);
  const h = 255;
  const pad = { top: 20, right: 44, bottom: 48, left: 60 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  const maxSales = Math.max(...data.map((d) => d.netSales), 1) * 1.1;
  const margins = data.map((d) => (d.netSales > 0 ? (d.profit / d.netSales) * 100 : 0));
  const minMargin = Math.min(...margins, 0);
  const maxMargin = Math.max(...margins, 15);
  const marginSpan = Math.max(maxMargin - minMargin, 10);

  const barW = Math.max(8, Math.min(24, (plotW / data.length) * 0.65));
  const stepX = plotW / data.length;

  let svg = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}">`;
  // Gridlines
  for (let i = 0; i <= 4; i++) {
    const y = pad.top + (plotH * i) / 4;
    const val = maxSales * (1 - i / 4);
    svg += `<line x1="${pad.left}" y1="${y}" x2="${w - pad.right}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="3,3" />`;
    svg += `<text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="#64748b">$${Math.round(val / 1000)}k</text>`;
  }

  // Bars + Polyline points
  const pts = [];
  data.forEach((d, idx) => {
    const cx = pad.left + stepX * idx + stepX / 2;
    const barH = (d.netSales / maxSales) * plotH;
    const bx = cx - barW / 2;
    const by = pad.top + plotH - barH;
    const margin = d.netSales > 0 ? (d.profit / d.netSales) * 100 : 0;
    const ly = pad.top + plotH - ((margin - minMargin) / marginSpan) * plotH;
    pts.push(`${cx},${ly}`);

    svg += `<rect x="${bx}" y="${by}" width="${barW}" height="${barH}" rx="2" fill="#1e3a8a" opacity="0.84" class="m-bar"
      data-month="${d.month}" data-sales="${fmtCurrency(d.netSales)}" data-profit="${fmtCurrency(d.profit)}" data-margin="${margin.toFixed(2)}%" />`;

    if (data.length <= 15 || idx % 3 === 0 || idx === data.length - 1) {
      svg += `<text x="${cx}" y="${h - 14}" text-anchor="middle" font-size="9.5" fill="#475569" transform="rotate(-25 ${cx},${h - 14})">${d.month}</text>`;
    }
  });

  svg += `<polyline fill="none" stroke="#0d9488" stroke-width="2.4" points="${pts.join(' ')}" />`;
  data.forEach((d, idx) => {
    const [cx, ly] = pts[idx].split(',');
    const margin = d.netSales > 0 ? (d.profit / d.netSales) * 100 : 0;
    svg += `<circle cx="${cx}" cy="${ly}" r="3.3" fill="${margin < 0 ? '#dc2626' : '#0d9488'}" stroke="#fff" stroke-width="1" />`;
  });

  svg += `</svg>`;
  container.innerHTML = svg;

  container.querySelectorAll('.m-bar').forEach((el) => {
    el.addEventListener('mousemove', (e) => {
      showTooltip(
        e,
        `<strong>${el.dataset.month}</strong><br/>Net Sales: ${el.dataset.sales}<br/>Profit: ${el.dataset.profit}<br/>Margin: ${el.dataset.margin}`
      );
    });
    el.addEventListener('mouseleave', hideTooltip);
  });
}

function renderDiscountSection(rows) {
  const map = new Map();
  BAND_ORDER.forEach((b) => map.set(b, { band: b, lines: 0, netSales: 0, profit: 0 }));

  for (const r of rows) {
    const item = map.get(r.discount_band);
    item.lines++;
    item.netSales += r.net_sales;
    item.profit += r.profit;
  }

  const tbody = document.querySelector('#discountTable tbody');
  tbody.innerHTML = '';

  const chartBox = document.getElementById('discountImpactChart');
  const data = BAND_ORDER.map((b) => map.get(b));
  const maxAbs = Math.max(...data.map((d) => Math.abs(d.profit)), 1);

  const w = 480;
  const h = 145;
  const pad = { top: 14, right: 16, bottom: 26, left: 56 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;
  const zeroY = pad.top + plotH * 0.62;
  const barW = 48;
  const stepX = plotW / data.length;

  let svg = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}">`;
  svg += `<line x1="${pad.left}" y1="${zeroY}" x2="${w - pad.right}" y2="${zeroY}" stroke="#94a3b8" stroke-width="1.2" />`;
  svg += `<text x="${pad.left - 6}" y="${zeroY + 4}" text-anchor="end" font-size="10" fill="#64748b">$0</text>`;

  data.forEach((d, i) => {
    const margin = d.netSales > 0 ? (d.profit / d.netSales) * 100 : 0;
    const cx = pad.left + stepX * i + stepX / 2;
    const scale = d.profit >= 0 ? (zeroY - pad.top) : (pad.top + plotH - zeroY);
    const bh = Math.min(scale, (Math.abs(d.profit) / maxAbs) * (plotH * 0.58));
    const by = d.profit >= 0 ? zeroY - bh : zeroY;
    const color = d.profit >= 0 ? '#0d9488' : '#dc2626';

    svg += `<rect x="${cx - barW / 2}" y="${by}" width="${barW}" height="${Math.max(2, bh)}" rx="3" fill="${color}" class="d-bar"
      data-band="${d.band}" data-profit="${fmtCurrency(d.profit)}" data-margin="${margin.toFixed(2)}%" />`;
    svg += `<text x="${cx}" y="${h - 6}" text-anchor="middle" font-size="9.5" fill="#475569">${d.band.split(' ')[0]}</text>`;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${d.band}</strong></td>
      <td class="num">${d.lines.toLocaleString()}</td>
      <td class="num">${fmtCurrency(d.netSales)}</td>
      <td class="num" style="color:${d.profit < 0 ? '#dc2626' : '#059669'};font-weight:700">${fmtCurrency(d.profit)}</td>
      <td class="num">${margin.toFixed(2)}%</td>
    `;
    tbody.appendChild(tr);
  });
  svg += `</svg>`;
  chartBox.innerHTML = svg;

  chartBox.querySelectorAll('.d-bar').forEach((el) => {
    el.addEventListener('mousemove', (e) => {
      showTooltip(e, `<strong>${el.dataset.band}</strong><br/>Profit: ${el.dataset.profit}<br/>Margin: ${el.dataset.margin}`);
    });
    el.addEventListener('mouseleave', hideTooltip);
  });
}

function renderProducts(rows) {
  const prodMap = new Map();
  for (const r of rows) {
    if (!prodMap.has(r.sku)) {
      prodMap.set(r.sku, {
        sku: r.sku,
        name: r.product_name,
        category: r.category,
        subCategory: r.sub_category,
        lines: 0,
        units: 0,
        netSales: 0,
        profit: 0,
        discSum: 0,
        shippingCost: 0,
        highDiscLines: 0
      });
    }
    const p = prodMap.get(r.sku);
    p.lines++;
    p.units += r.quantity;
    p.netSales += r.net_sales;
    p.profit += r.profit;
    p.discSum += r.discount_rate;
    p.shippingCost += r.shipping_cost;
    if (r.discount_rate > 0.15) p.highDiscLines++;
  }

  const allProds = Array.from(prodMap.values());
  const top10 = [...allProds].sort((a, b) => b.profit - a.profit).slice(0, 10);
  const bottom10 = [...allProds].sort((a, b) => a.profit - b.profit).slice(0, 10);

  const renderBarList = (elId, items, isBottom) => {
    const container = document.getElementById(elId);
    container.innerHTML = '';
    const maxVal = Math.max(...items.map((x) => Math.abs(x.profit)), 1);
    for (const item of items) {
      const pct = Math.max(4, (Math.abs(item.profit) / maxVal) * 100);
      const isNeg = item.profit < 0;
      const div = document.createElement('div');
      div.className = 'bar-row';
      div.innerHTML = `
        <div class="bar-label" title="${item.name} (${item.sku})">${item.name}</div>
        <div class="bar-track"><div class="bar-fill ${isNeg ? 'neg' : 'pos'}" style="width:${pct}%"></div></div>
        <div class="bar-val ${isNeg ? 'neg' : 'pos'}">${fmtCurrency(item.profit)}</div>
      `;
      container.appendChild(div);
    }
  };

  renderBarList('topProductsList', top10, false);
  renderBarList('bottomProductsList', bottom10, true);

  // Flagged Loss-Making & At-Risk (<5% Margin) Table
  const flagged = allProds
    .filter((p) => p.profit < 0 || (p.netSales > 0 && (p.profit / p.netSales) * 100 < 5))
    .sort((a, b) => a.profit - b.profit);

  const tbody = document.querySelector('#lossMakersTable tbody');
  tbody.innerHTML = '';
  document.getElementById('lossTableCount').textContent = `${flagged.length} flagged SKU(s) in current filter selection`;

  if (flagged.length === 0) {
    tbody.innerHTML = '<tr><td colspan="11" style="text-align:center;color:#059669;padding:18px;font-weight:600;">No loss-making or under-5% margin products in this slice.</td></tr>';
  } else {
    for (const p of flagged) {
      const margin = p.netSales > 0 ? (p.profit / p.netSales) * 100 : 0;
      const avgDisc = p.lines > 0 ? (p.discSum / p.lines) * 100 : 0;
      const freightPct = p.netSales > 0 ? (p.shippingCost / p.netSales) * 100 : 0;
      let pillClass = 'pill-risk';
      let status = 'AT-RISK (<5%)';
      if (p.profit < -2000) {
        pillClass = 'pill-critical';
        status = 'CRITICAL LOSS';
      } else if (p.profit < 0) {
        pillClass = 'pill-loss';
        status = 'LOSS-MAKING';
      }
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><code>${p.sku}</code></td>
        <td><strong>${p.name}</strong></td>
        <td>${p.category} &bull; ${p.subCategory}</td>
        <td class="num">${p.units.toLocaleString()}</td>
        <td class="num">${fmtCurrency(p.netSales)}</td>
        <td class="num" style="color:${p.profit < 0 ? '#dc2626' : '#b45309'};font-weight:700">${fmtCurrency2(p.profit)}</td>
        <td class="num">${margin.toFixed(2)}%</td>
        <td class="num">${avgDisc.toFixed(1)}%</td>
        <td class="num">${freightPct.toFixed(1)}%</td>
        <td><span class="pill ${pillClass}">${status}</span></td>
        <td>${getRecommendation(p)}</td>
      `;
      tbody.appendChild(tr);
    }
  }

  return allProds.filter((p) => p.profit < 0).length;
}

function renderRegionCategoryTable(rows) {
  const map = new Map();
  for (const r of rows) {
    const key = `${r.region}|${r.category}`;
    if (!map.has(key)) {
      map.set(key, {
        region: r.region,
        category: r.category,
        orders: new Set(),
        units: 0,
        netSales: 0,
        profit: 0,
        discSum: 0,
        lines: 0
      });
    }
    const item = map.get(key);
    item.orders.add(r.order_id);
    item.units += r.quantity;
    item.netSales += r.net_sales;
    item.profit += r.profit;
    item.discSum += r.discount_rate;
    item.lines++;
  }

  const items = Array.from(map.values()).sort((a, b) => a.region.localeCompare(b.region) || b.profit - a.profit);
  const tbody = document.querySelector('#regionCategoryTable tbody');
  tbody.innerHTML = '';

  for (const item of items) {
    const margin = item.netSales > 0 ? (item.profit / item.netSales) * 100 : 0;
    const target = REGION_TARGETS[item.region] ?? 15.0;
    const variance = margin - target;
    const avgDisc = item.lines > 0 ? (item.discSum / item.lines) * 100 : 0;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${item.region}</strong></td>
      <td>${item.category}</td>
      <td class="num">${item.orders.size.toLocaleString()}</td>
      <td class="num">${item.units.toLocaleString()}</td>
      <td class="num">${fmtCurrency(item.netSales)}</td>
      <td class="num" style="color:${item.profit < 0 ? '#dc2626' : '#059669'};font-weight:700">${fmtCurrency(item.profit)}</td>
      <td class="num">${margin.toFixed(2)}%</td>
      <td class="num">${target.toFixed(1)}%</td>
      <td class="num" style="color:${variance < 0 ? '#dc2626' : '#059669'};font-weight:700">${variance >= 0 ? '+' : ''}${variance.toFixed(2)}</td>
      <td class="num">${avgDisc.toFixed(2)}%</td>
    `;
    tbody.appendChild(tr);
  }
}

function updateDashboard() {
  const rows = getFilteredRows();
  const orderIds = new Set();
  let grossSales = 0;
  let netSales = 0;
  let profit = 0;
  let discSum = 0;
  let lossLines = 0;

  for (const r of rows) {
    orderIds.add(r.order_id);
    grossSales += r.gross_sales;
    netSales += r.net_sales;
    profit += r.profit;
    discSum += r.discount_rate;
    if (r.profit < 0) lossLines++;
  }

  const marginPct = netSales > 0 ? (profit / netSales) * 100 : 0;
  const avgDiscPct = rows.length > 0 ? (discSum / rows.length) * 100 : 0;
  const aov = orderIds.size > 0 ? netSales / orderIds.size : 0;
  const lossSkuCount = renderProducts(rows);

  document.getElementById('recordCountBadge').textContent = `${rows.length.toLocaleString()} / ${ALL_ROWS.length.toLocaleString()} Order Lines`;
  document.getElementById('kpiNetSales').textContent = fmtCurrency(netSales);
  document.getElementById('kpiGrossSub').textContent = `Gross Sales: ${fmtCurrency(grossSales)}`;
  document.getElementById('kpiProfit').textContent = fmtCurrency(profit);
  document.getElementById('kpiProfitCard').className = `kpi-card ${profit < 0 ? 'red' : 'green'}`;
  document.getElementById('kpiOrdersSub').textContent = `${orderIds.size.toLocaleString()} unique orders`;
  document.getElementById('kpiMargin').textContent = `${marginPct.toFixed(2)}%`;
  document.getElementById('kpiAovSub').textContent = `Avg Order Value: ${fmtCurrency(aov)}`;
  document.getElementById('kpiDiscount').textContent = `${avgDiscPct.toFixed(2)}%`;
  document.getElementById('kpiDiscountDollars').textContent = `Discount Given: ${fmtCurrency(grossSales - netSales)}`;
  document.getElementById('kpiLossSkus').textContent = `${lossSkuCount} SKUs`;
  const lossRate = rows.length > 0 ? (lossLines / rows.length) * 100 : 0;
  document.getElementById('kpiLossLinesSub').textContent = `${lossLines.toLocaleString()} loss lines (${lossRate.toFixed(1)}%)`;

  renderMonthlyChart(rows);
  renderDiscountSection(rows);
  renderRegionCategoryTable(rows);
}

function exportFilteredCsv() {
  const rows = getFilteredRows();
  const headers = ['order_item_id', 'order_id', 'order_date', 'segment', 'region', 'sku', 'product_name', 'category', 'sub_category', 'quantity', 'discount_rate', 'gross_sales', 'net_sales', 'cost_amount', 'shipping_cost', 'profit'];
  const csv = [headers.join(',')];
  for (const r of rows) {
    csv.push(headers.map((h) => `"${String(r[h]).replace(/"/g, '""')}"`).join(','));
  }
  const blob = new Blob([csv.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'filtered_retail_sales.csv';
  a.click();
  URL.revokeObjectURL(url);
}

async function init() {
  try {
    const resp = await fetch('/data/raw/retail_orders_raw.csv');
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const text = await resp.text();
    ALL_ROWS = parseCsv(text);
    updateDashboard();
  } catch (err) {
    document.getElementById('recordCountBadge').textContent = 'Error loading CSV';
    console.error('Failed to load dataset:', err);
  }
}

['slicerYear', 'slicerRegion', 'slicerCategory', 'slicerSegment', 'slicerDiscount'].forEach((id) => {
  document.getElementById(id).addEventListener('change', updateDashboard);
});

document.getElementById('resetFiltersBtn').addEventListener('click', () => {
  ['slicerYear', 'slicerRegion', 'slicerCategory', 'slicerSegment', 'slicerDiscount'].forEach((id) => {
    document.getElementById(id).value = 'ALL';
  });
  updateDashboard();
});

document.getElementById('exportCsvBtn').addEventListener('click', exportFilteredCsv);

init();
