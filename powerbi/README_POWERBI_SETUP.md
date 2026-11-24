# Power BI Desktop Setup & Data Model Guide

This directory contains all production assets needed to build, open, and refresh the **Sales Performance Dashboard** in **Microsoft Power BI Desktop** alongside the standalone interactive web dashboard (`dashboard/index.html`).

## Included Assets
1. **`DAX_Measures.dax`** — Complete library of 25+ DAX measures covering KPIs, Time Intelligence (`MoM %`, `YoY %`, `YTD`, `Rolling 3M`), Discount Margin Erosion, Product Rankings (`RANKX`), and automated `SKU Risk Status` & `Recommended Action` logic.
2. **`PowerQuery_M_Transforms.pq`** — Power Query M scripts supporting direct **MySQL 8.0** (`MySQL.Database`) or **CSV** (`data/raw/retail_orders_raw.csv`) ingestion plus a generated `DimDate` calendar table.
3. **`Retail_Dashboard_Theme.json`** — Executive JSON report theme (`#1E3A8A` Navy, `#0D9488` Teal, `#DC2626` Loss Red).

## Star Schema Architecture
Connect the normalized tables from `data/raw/` (or `retail_sales_db` in MySQL):
- **Fact**: `order_items` (`order_item_id`, `order_id`, `product_id`, `quantity`, `discount_rate`, `gross_sales`, `net_sales`, `cost_amount`, `shipping_cost`, `profit`)
- **Dimensions**:
  - `orders` (`1 -> *` on `order_id`)
  - `products` (`1 -> *` on `product_id`)
  - `customers` (`1 -> *` on `customer_id`)
  - `regions` (`1 -> *` on `region_id`)
  - `DimDate` (`1 -> *` on `Date -> orders[order_date]`)

## Dashboard Pages & Visual Layout
### Page 1: Executive Sales & Profit Overview
- **Top Slicer Bar**: `Year`, `Region`, `Category`, `Customer Segment`, `Discount Band`
- **KPI Cards (Top Row)**: `Total Net Sales`, `Total Profit`, `Profit Margin %`, `Total Orders`, `Average Discount %`, `Loss-Making SKUs`
- **Monthly Trend (Line & Clustered Column Chart)**: `YearMonth` on X-axis; `Total Net Sales` (bars) + `Profit Margin %` / `Rolling 3M Avg Sales` (line)
- **Region & Category Matrix**: Conditional background colors on `Margin Variance vs Target (pts)`
- **Discount Impact Chart**: `Discount Band` vs `Profit Margin %` and `Loss Line Rate %`

### Page 2: Product Performance & Loss-Making Action Plan
- **Top 10 Profitable Products** (Horizontal Bar Chart filtered by `Product Profit Rank Desc <= 10`)
- **Bottom 10 / Loss-Making Products** (Horizontal Bar Chart colored `#DC2626` for negative profit)
- **Loss-Making Diagnostic Table**: Columns: `SKU`, `Product Name`, `Category`, `Net Sales`, `Total Profit`, `Profit Margin %`, `Avg Discount %`, `Profit Low Discount (<=15%)`, `Profit High Discount (>15%)`, `SKU Risk Status`, `Recommended Action`

## How to Apply the Theme
In Power BI Desktop: **View -> Themes -> Browse for themes** -> select `powerbi/Retail_Dashboard_Theme.json`.
