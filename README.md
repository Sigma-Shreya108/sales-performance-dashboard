# Sales Performance Dashboard (MySQL • Power BI • Excel)

An end-to-end retail analytics & business intelligence project analyzing **10,000 retail order line items** (`5,196` orders across `799` active customers and `60` SKUs from **Jan 2023 – Dec 2025**) using **MySQL 8.0**, **Power BI (DAX, Power Query M & Theme)**, **Microsoft Excel**, and an **interactive local BI web dashboard**.

---

## Business Problem & Objectives
Retail leadership needed visibility into revenue growth, regional profitability, promotional discount erosion, and underperforming SKUs:
1. **Relational SQL Analytics (MySQL 8.0)**: Model normalized retail order tables and analyze sales, profit, and discount impact by region, category, and month using `JOIN`s, `GROUP BY`, subqueries, CTEs, and window functions (`LAG`, `SUM() OVER`, `AVG() OVER`, `RANK`, `DENSE_RANK`).
2. **Margin Erosion & Loss Detection**: Quantify the exact discount threshold where orders become unprofitable and flag loss-making SKUs with root-cause diagnostics and actionable recommendations.
3. **Executive Reporting (Power BI, Excel & Interactive Dashboard)**: Deliver KPI cards, monthly trend charts, top/bottom 10 product rankings, dynamic slicers, and an automated Excel financial workbook.

---

## Key Analytical Findings (Verified MySQL 8.0 Output)

| Metric | Value | Notes |
| --- | ---: | --- |
| **Total Orders / Order Lines** | **5,196 / 10,000** | Jan 2023 – Dec 2025 |
| **Total Gross Sales** | **$9,958,052.00** | Before promotional discounts |
| **Total Discount Given** | **$1,412,350.75** | `12.93%` average discount rate |
| **Total Net Sales** | **$8,545,701.25** | `$1,644.67` Average Order Value |
| **Total Net Profit** | **$713,893.40** | **`8.35%`** overall profit margin |
| **Loss-Making Order Lines** | **1,993 (19.93%)** | Concentrated in >20% promo tiers |

### 1. The 20% Discount Cliff (Margin Erosion)
| Discount Band | Order Lines | Net Sales | Total Profit | Profit Margin % | Loss Line Rate % |
| --- | ---: | ---: | ---: | ---: | ---: |
| `0% (No Discount)` | 3,493 | $3,231,863.00 | **$872,842.10** | **27.01%** | 1.75% |
| `1-10% (Low)` | 2,040 | $1,796,158.80 | **$262,524.50** | **14.62%** | 15.88% |
| `11-20% (Moderate)` | 1,830 | $1,573,488.45 | **$26,285.42** | **1.67%** | 26.83% |
| `21-30% (High)` | 2,202 | $1,564,192.60 | **-$163,609.56** | **-10.46%** | 30.97% |
| `31%+ (Deep Promo)` | 435 | $379,998.40 | **-$284,149.06** | **-74.78%** | **100.00%** |

- **Insight**: Full-price orders generate `$872.8K` in profit at a `27.01%` margin, whereas orders discounted `>20%` (`26.37%` of order volume) lose **-$447,758.62** combined. Every single line item discounted `31%+` lost money.

### 2. Regional & Category Performance
- **West** achieves the strongest profitability (`12.96%` Technology margin, `15.71%` Office Supplies margin) due to disciplined discounting (`10.51%–13.69%` avg discount).
- **Furniture** is net negative across all 4 regions (`-$14,460.63` South, `-$10,926.79` Central, `-$1,468.33` West, `-$59.19` East) because bulky `Tables` (`-$157,203.39`) and `Bookcases` (`-$85,813.89`) absorb `11.8%–13.5%` freight costs alongside `20%+` average discounts.
- **Top Sub-Categories**: `Copiers` (`$418,827.23`, `24.12%` margin), `Phones` (`$200,269.17`), `Laptops` (`$185,864.57`), and `Chairs` (`$155,219.63`).

### 3. Flagged Loss-Making Products & Actionable Recommendations
12 SKUs generated negative net profit, led by `TEC-MA-113` (*Cubify 3D Industrial Printer*, `-$136,876.26`), `TEC-MA-116` (*Epson Wide-Format Plotter*, `-$132,756.15`), `TEC-MA-114` (*Lexmark Enterprise Duplex Printer*, `-$79,255.00`), and `FUR-TA-205` (*Chromcraft Oval Conference Table*, `-$64,848.11`).

- **Technology Machines (3 SKUs)**: Enforce a **12% max promo cap**, bundle with high-margin service contracts/supplies, and renegotiate vendor COGS.
- **Furniture Tables & Bookcases (6 SKUs)**: Add a **$35 flat LTL freight surcharge**, cap discounts at **10%**, and increase list price by **10%**.
- **Office Binders & Supplies (3 SKUs)**: Discontinue standalone discounting (`>15%`) or replace SKUs with higher-margin alternatives.

---

## Project Structure

```
Data_Analysis_Project/
├── data/
│   ├── raw/                             # Normalized CSV tables + 10,000-row flat retail_orders_raw.csv
│   └── processed/                       # Verified MySQL 8.0 query output exports
├── sql/
│   ├── 01_schema_and_load.sql           # Normalized 5-table schema, FKs, CSV ingestion & analytical view
│   ├── 02_kpi_and_eda.sql               # Portfolio KPIs, segment & ship-mode analysis
│   ├── 03_region_category_analysis.sql  # JOINs, GROUP BY, subqueries & regional target variance
│   ├── 04_monthly_trends_window_fn.sql  # LAG() MoM/YoY growth, YTD cumulative SUM(), 3M rolling avg
│   ├── 05_discount_impact_analysis.sql  # Discount banding, margin erosion vs 0% baseline
│   └── 06_loss_making_products.sql      # RANK()/DENSE_RANK() top/bottom SKUs & loss recommendations
├── excel/
│   └── Sales_Performance_Analysis.xlsx  # 6-tab formatted Excel workbook with live formulas & 10K data tab
├── powerbi/
│   ├── DAX_Measures.dax                 # 25+ DAX measures (KPIs, Time Intelligence, Risk & Actions)
│   ├── PowerQuery_M_Transforms.pq       # Power Query M scripts (MySQL & CSV + DimDate)
│   ├── Retail_Dashboard_Theme.json      # Executive Power BI theme
│   └── README_POWERBI_SETUP.md          # Data model & visual build guide
├── dashboard/
│   ├── index.html                       # Interactive Power BI-style dashboard
│   ├── styles.css
│   └── app.js                           # Live cross-filtering across all 10,000 order records
└── scripts/
    ├── generate_dataset.js              # Deterministic 10,000-record retail dataset generator
    ├── run_mysql_analysis.ps1           # Automated MySQL 8.0 pipeline & CSV exporter
    ├── build_excel_workbook.js          # ExcelJS workbook generator
    └── serve_dashboard.js               # Local HTTP server for the interactive dashboard
```

---

## How to Run the Project

### Prerequisites
- **Node.js** (v18+ — verified on v22.3.0)
- **MySQL 8.0** (`mysql.exe` / `mysqld.exe` — verified on 8.0.36)
- *(Optional)* Microsoft Excel & Microsoft Power BI Desktop

### 1. Install Dependencies & Generate Dataset
```bash
npm install
npm run generate-data
```

### 2. Run MySQL 8.0 Analytical Pipeline
```powershell
powershell -ExecutionPolicy Bypass -File scripts\run_mysql_analysis.ps1
```
This initializes/connects to MySQL 8.0, loads all 10,000 order records, executes all 6 SQL scripts in `sql/`, and exports verified CSV summaries to `data/processed/`.

### 3. Build the Excel Workbook
```bash
npm run build-excel
```
Outputs `excel/Sales_Performance_Analysis.xlsx` with 6 formatted tabs (`Executive_Summary`, `Monthly_Trends`, `Region_Category_Matrix`, `Discount_Impact`, `Loss_Making_Products`, and `Order_Data_10K`).

### 4. Launch the Interactive Dashboard
```bash
npm run serve-dashboard
```
Open **http://127.0.0.1:8080** in your browser to explore KPI cards, monthly trends, top/bottom 10 products, interactive slicers (Year, Region, Category, Segment, Discount Band), and flagged loss-making products with recommendations.
