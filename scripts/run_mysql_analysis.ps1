<#
.SYNOPSIS
    Runs the full MySQL 8.0 retail sales analytics pipeline on ~10,000 order records
    and exports processed analytical datasets for Excel, Power BI, and the Interactive Dashboard.
#>
param(
    [string]$MySqlBinDir = "C:\Program Files\MySQL\MySQL Server 8.0\bin",
    [int]$Port = 3307,
    [string]$DataDir = ""
)

$ErrorActionPreference = "Continue"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$RawDataDir = (Join-Path $ProjectRoot "data\raw") -replace "\\", "/"
$ProcessedDir = Join-Path $ProjectRoot "data\processed"
$SqlDir = Join-Path $ProjectRoot "sql"

New-Item -ItemType Directory -Force -Path $ProcessedDir | Out-Null

$MysqldExe = Join-Path $MySqlBinDir "mysqld.exe"
$MysqlExe = Join-Path $MySqlBinDir "mysql.exe"
$MysqlAdminExe = Join-Path $MySqlBinDir "mysqladmin.exe"

if (-not (Test-Path $MysqlExe)) {
    throw "mysql.exe not found at $MysqlExe"
}

$StartedLocalInstance = $false
$TempDataDir = if ($DataDir) { $DataDir } else { Join-Path $env:TEMP "retail_sales_mysql_$Port" }

function Invoke-MySqlQuery {
    param([string]$Query, [switch]$Batch, [switch]$LocalInfile)
    $argsList = @("--protocol=TCP", "-h", "127.0.0.1", "-P", "$Port", "-u", "root")
    if ($LocalInfile) { $argsList += "--local-infile=1" }
    if ($Batch) { $argsList += "--batch" }
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $MysqlExe
    $psi.Arguments = ($argsList -join " ")
    $psi.RedirectStandardInput = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $proc = [System.Diagnostics.Process]::Start($psi)
    $proc.StandardInput.Write($Query)
    $proc.StandardInput.Close()
    $stdout = $proc.StandardOutput.ReadToEnd()
    $stderr = $proc.StandardError.ReadToEnd()
    $proc.WaitForExit()
    if ($proc.ExitCode -ne 0) {
        throw "MySQL query failed (exit $($proc.ExitCode)): $stderr"
    }
    return $stdout
}

function Convert-TsvToCsv {
    param([string]$TsvContent, [string]$OutCsvPath)
    $lines = $TsvContent -split "\r?\n" | Where-Object { $_.Trim() -ne "" }
    $csvLines = foreach ($line in $lines) {
        $cols = $line -split "`t"
        ($cols | ForEach-Object {
            $v = $_ -replace '"', '""'
            if ($v -match '[,"]' -or $v -eq 'NULL') {
                if ($v -eq 'NULL') { "" } else { "`"$v`"" }
            } else {
                $v
            }
        }) -join ","
    }
    [System.IO.File]::WriteAllLines($OutCsvPath, $csvLines, [System.Text.UTF8Encoding]::new($false))
}

# Check if MySQL is already running on $Port
$isRunning = $false
try {
    & $MysqlAdminExe --protocol=TCP -h 127.0.0.1 -P $Port -u root ping 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { $isRunning = $true }
} catch {
    $isRunning = $false
}

if (-not $isRunning) {
    Write-Host "[1/4] Initializing isolated MySQL 8.0 instance on port $Port..." -ForegroundColor Cyan
    if (Test-Path $TempDataDir) {
        Remove-Item -Recurse -Force $TempDataDir
    }
    New-Item -ItemType Directory -Force -Path $TempDataDir | Out-Null
    $initOut = & $MysqldExe --initialize-insecure --datadir="$TempDataDir" --console 2>&1
    if ($LASTEXITCODE -ne 0) { throw "Failed to initialize MySQL data directory: $initOut" }

    $mysqldProc = Start-Process -FilePath $MysqldExe -ArgumentList "--datadir=$TempDataDir", "--port=$Port", "--mysqlx=0", "--local-infile=1" -PassThru -WindowStyle Hidden
    $StartedLocalInstance = $true

    for ($i = 0; $i -lt 20; $i++) {
        Start-Sleep -Milliseconds 500
        & $MysqlAdminExe --protocol=TCP -h 127.0.0.1 -P $Port -u root ping 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) { break }
    }
}

try {
    Write-Host "[2/4] Loading schema and 10,000 retail order records into MySQL..." -ForegroundColor Cyan
    Invoke-MySqlQuery -Query "SET GLOBAL local_infile = 1;" | Out-Null
    $schemaSql = Get-Content (Join-Path $SqlDir "01_schema_and_load.sql") -Raw
    $schemaSql = $schemaSql.Replace("{{DATA_DIR}}", $RawDataDir)
    Invoke-MySqlQuery -Query $schemaSql -LocalInfile | Out-Null

    Write-Host "[3/4] Running analytical SQL queries (JOINs, GROUP BY, Subqueries, Window Functions)..." -ForegroundColor Cyan

    # Extract individual statements from scripts and export canonical processed datasets
    $kpiSql = @"
USE retail_sales_db;
SELECT
    COUNT(DISTINCT order_id) AS total_orders,
    COUNT(*) AS total_order_lines,
    COUNT(DISTINCT customer_id) AS active_customers,
    COUNT(DISTINCT product_id) AS active_skus,
    MIN(order_date) AS min_order_date,
    MAX(order_date) AS max_order_date,
    SUM(quantity) AS total_units_sold,
    ROUND(SUM(gross_sales), 2) AS total_gross_sales,
    ROUND(SUM(discount_amount), 2) AS total_discount_given,
    ROUND(SUM(net_sales), 2) AS total_net_sales,
    ROUND(SUM(cost_amount), 2) AS total_cogs,
    ROUND(SUM(shipping_cost), 2) AS total_shipping_cost,
    ROUND(SUM(profit), 2) AS total_profit,
    ROUND(SUM(profit) * 100.0 / NULLIF(SUM(net_sales), 0), 2) AS profit_margin_pct,
    ROUND(AVG(discount_rate) * 100.0, 2) AS avg_discount_pct,
    ROUND(SUM(net_sales) / NULLIF(COUNT(DISTINCT order_id), 0), 2) AS avg_order_value,
    SUM(is_loss_line) AS loss_making_lines,
    ROUND(SUM(is_loss_line) * 100.0 / COUNT(*), 2) AS loss_line_pct
FROM vw_retail_order_analytics;
"@
    Convert-TsvToCsv (Invoke-MySqlQuery -Query $kpiSql -Batch) (Join-Path $ProcessedDir "kpi_summary.csv")

    # Export Segment Summary (from 02_kpi_and_eda.sql logic)
    $segSql = @"
USE retail_sales_db;
SELECT
    c.segment,
    COUNT(DISTINCT o.order_id) AS total_orders,
    COUNT(oi.order_item_id) AS line_items,
    SUM(oi.quantity) AS units_sold,
    ROUND(SUM(oi.net_sales), 2) AS net_sales,
    ROUND(SUM(oi.net_sales) * 100.0 / (SELECT SUM(net_sales) FROM order_items), 2) AS sales_share_pct,
    ROUND(SUM(oi.profit), 2) AS total_profit,
    ROUND(SUM(oi.profit) * 100.0 / NULLIF(SUM(oi.net_sales), 0), 2) AS profit_margin_pct,
    ROUND(AVG(oi.discount_rate) * 100.0, 2) AS avg_discount_pct
FROM order_items oi
INNER JOIN orders o ON oi.order_id = o.order_id
INNER JOIN customers c ON o.customer_id = c.customer_id
GROUP BY c.segment
ORDER BY net_sales DESC;
"@
    Convert-TsvToCsv (Invoke-MySqlQuery -Query $segSql -Batch) (Join-Path $ProcessedDir "customer_segment_performance.csv")

    # Export Region x Category Matrix (03_region_category_analysis.sql)
    $regCatSql = @"
USE retail_sales_db;
SELECT
    r.region_name,
    r.region_manager,
    p.category,
    COUNT(DISTINCT o.order_id) AS total_orders,
    COUNT(oi.order_item_id) AS order_lines,
    SUM(oi.quantity) AS total_units,
    ROUND(SUM(oi.gross_sales), 2) AS gross_sales,
    ROUND(SUM(oi.net_sales), 2) AS net_sales,
    ROUND(SUM(oi.profit), 2) AS total_profit,
    ROUND(SUM(oi.profit) * 100.0 / NULLIF(SUM(oi.net_sales), 0), 2) AS profit_margin_pct,
    r.target_margin_pct,
    ROUND((SUM(oi.profit) * 100.0 / NULLIF(SUM(oi.net_sales), 0)) - r.target_margin_pct, 2) AS variance_vs_target_pts,
    ROUND(AVG(oi.discount_rate) * 100.0, 2) AS avg_discount_pct,
    RANK() OVER (PARTITION BY r.region_name ORDER BY SUM(oi.profit) DESC) AS category_profit_rank_in_region
FROM order_items oi
INNER JOIN orders o ON oi.order_id = o.order_id
INNER JOIN regions r ON o.region_id = r.region_id
INNER JOIN products p ON oi.product_id = p.product_id
GROUP BY r.region_name, r.region_manager, r.target_margin_pct, p.category
ORDER BY r.region_name, total_profit DESC;
"@
    Convert-TsvToCsv (Invoke-MySqlQuery -Query $regCatSql -Batch) (Join-Path $ProcessedDir "region_category_performance.csv")

    # Export Sub-category summary
    $subCatSql = @"
USE retail_sales_db;
SELECT
    p.category,
    p.sub_category,
    COUNT(oi.order_item_id) AS order_lines,
    SUM(oi.quantity) AS units_sold,
    ROUND(SUM(oi.net_sales), 2) AS net_sales,
    ROUND(SUM(oi.profit), 2) AS total_profit,
    ROUND(SUM(oi.profit) * 100.0 / NULLIF(SUM(oi.net_sales), 0), 2) AS profit_margin_pct,
    ROUND(AVG(oi.discount_rate) * 100.0, 2) AS avg_discount_pct,
    ROUND(SUM(oi.shipping_cost), 2) AS total_shipping_cost
FROM order_items oi
INNER JOIN products p ON oi.product_id = p.product_id
GROUP BY p.category, p.sub_category
ORDER BY total_profit DESC;
"@
    Convert-TsvToCsv (Invoke-MySqlQuery -Query $subCatSql -Batch) (Join-Path $ProcessedDir "subcategory_performance.csv")

    # Export Monthly Trends with Window Functions (04_monthly_trends_window_fn.sql)
    $monthlySql = Get-Content (Join-Path $SqlDir "04_monthly_trends_window_fn.sql") -Raw
    Convert-TsvToCsv (Invoke-MySqlQuery -Query $monthlySql -Batch) (Join-Path $ProcessedDir "monthly_sales_trend.csv")

    # Export Discount Impact (05_discount_impact_analysis.sql query 1)
    $discSql = @"
USE retail_sales_db;
WITH band_summary AS (
    SELECT
        discount_band,
        MIN(discount_rate) AS sort_order,
        COUNT(*) AS order_lines,
        SUM(quantity) AS units_sold,
        ROUND(SUM(gross_sales), 2) AS gross_sales,
        ROUND(SUM(discount_amount), 2) AS discount_amount,
        ROUND(SUM(net_sales), 2) AS net_sales,
        ROUND(SUM(cost_amount), 2) AS cost_amount,
        ROUND(SUM(shipping_cost), 2) AS shipping_cost,
        ROUND(SUM(profit), 2) AS total_profit,
        ROUND(SUM(profit) * 100.0 / NULLIF(SUM(net_sales), 0), 2) AS profit_margin_pct,
        SUM(is_loss_line) AS loss_lines,
        ROUND(SUM(is_loss_line) * 100.0 / COUNT(*), 2) AS loss_line_rate_pct
    FROM vw_retail_order_analytics
    GROUP BY discount_band
)
SELECT
    discount_band,
    order_lines,
    ROUND(order_lines * 100.0 / SUM(order_lines) OVER (), 2) AS share_of_lines_pct,
    units_sold,
    gross_sales,
    discount_amount,
    net_sales,
    total_profit,
    profit_margin_pct,
    loss_lines,
    loss_line_rate_pct,
    ROUND(
        profit_margin_pct - (
            SELECT SUM(profit) * 100.0 / NULLIF(SUM(net_sales), 0)
            FROM order_items
            WHERE discount_rate = 0
        ),
        2
    ) AS margin_erosion_vs_full_price_pts
FROM band_summary
ORDER BY sort_order;
"@
    Convert-TsvToCsv (Invoke-MySqlQuery -Query $discSql -Batch) (Join-Path $ProcessedDir "discount_impact_analysis.csv")

    # Export Top & Bottom Products (06_loss_making_products.sql query 1)
    $topBotSql = @"
USE retail_sales_db;
WITH product_perf AS (
    SELECT
        p.product_id,
        p.sku,
        p.product_name,
        p.category,
        p.sub_category,
        p.unit_price,
        p.unit_cost,
        p.base_margin_pct,
        COUNT(oi.order_item_id) AS order_lines,
        SUM(oi.quantity) AS units_sold,
        ROUND(SUM(oi.net_sales), 2) AS net_sales,
        ROUND(SUM(oi.profit), 2) AS total_profit,
        ROUND(SUM(oi.profit) * 100.0 / NULLIF(SUM(oi.net_sales), 0), 2) AS profit_margin_pct,
        ROUND(AVG(oi.discount_rate) * 100.0, 2) AS avg_discount_pct
    FROM products p
    INNER JOIN order_items oi ON p.product_id = oi.product_id
    GROUP BY p.product_id, p.sku, p.product_name, p.category, p.sub_category, p.unit_price, p.unit_cost, p.base_margin_pct
),
ranked_products AS (
    SELECT
        *,
        RANK() OVER (ORDER BY total_profit DESC) AS top_profit_rank,
        RANK() OVER (ORDER BY total_profit ASC) AS bottom_profit_rank
    FROM product_perf
)
SELECT
    product_id,
    sku,
    product_name,
    category,
    sub_category,
    order_lines,
    units_sold,
    net_sales,
    total_profit,
    profit_margin_pct,
    avg_discount_pct,
    top_profit_rank,
    bottom_profit_rank,
    CASE
        WHEN top_profit_rank <= 10 THEN 'Top 10 Performer'
        WHEN bottom_profit_rank <= 10 THEN 'Bottom 10 Performer'
        ELSE 'Mid-Tier'
    END AS performance_tier
FROM ranked_products
WHERE top_profit_rank <= 10 OR bottom_profit_rank <= 10
ORDER BY total_profit DESC;
"@
    Convert-TsvToCsv (Invoke-MySqlQuery -Query $topBotSql -Batch) (Join-Path $ProcessedDir "top_bottom_products.csv")

    # Export Loss-Making & At-Risk Products with Recommendations
    $lossSql = @"
USE retail_sales_db;
WITH product_diagnostics AS (
    SELECT
        p.product_id,
        p.sku,
        p.product_name,
        p.category,
        p.sub_category,
        p.base_margin_pct,
        COUNT(oi.order_item_id) AS order_lines,
        SUM(oi.quantity) AS units_sold,
        ROUND(SUM(oi.net_sales), 2) AS net_sales,
        ROUND(SUM(oi.profit), 2) AS total_profit,
        ROUND(SUM(oi.profit) * 100.0 / NULLIF(SUM(oi.net_sales), 0), 2) AS profit_margin_pct,
        ROUND(AVG(oi.discount_rate) * 100.0, 2) AS avg_discount_pct,
        ROUND(SUM(oi.shipping_cost) * 100.0 / NULLIF(SUM(oi.net_sales), 0), 2) AS shipping_pct_of_sales,
        ROUND(SUM(CASE WHEN oi.discount_rate <= 0.15 THEN oi.profit ELSE 0 END), 2) AS profit_at_low_discount,
        ROUND(SUM(CASE WHEN oi.discount_rate > 0.15 THEN oi.profit ELSE 0 END), 2) AS profit_at_high_discount,
        ROUND(SUM(CASE WHEN oi.discount_rate > 0.15 THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 2) AS pct_orders_over_15pct_disc
    FROM products p
    INNER JOIN order_items oi ON p.product_id = oi.product_id
    GROUP BY p.product_id, p.sku, p.product_name, p.category, p.sub_category, p.base_margin_pct
)
SELECT
    sku,
    product_name,
    category,
    sub_category,
    order_lines,
    units_sold,
    net_sales,
    total_profit,
    profit_margin_pct,
    base_margin_pct,
    avg_discount_pct,
    shipping_pct_of_sales,
    profit_at_low_discount,
    profit_at_high_discount,
    pct_orders_over_15pct_disc,
    CASE
        WHEN total_profit < -2000 THEN 'CRITICAL LOSS'
        WHEN total_profit < 0 THEN 'LOSS-MAKING'
        ELSE 'AT-RISK (<5% Margin)'
    END AS risk_flag,
    CASE
        WHEN sub_category IN ('Tables', 'Bookcases') AND shipping_pct_of_sales >= 11.0
            THEN 'Add `$35 flat LTL freight fee, cap discount at 10%, and raise list price 10%'
        WHEN category = 'Technology' AND pct_orders_over_15pct_disc >= 70.0
            THEN 'Enforce 12% max promo cap, require service-contract bundle, and renegotiate vendor cost'
        WHEN sub_category IN ('Binders', 'Supplies')
            THEN 'Discontinue standalone discounting (>15%) or replace SKU with higher-margin model'
        ELSE 'Renegotiate supplier COGS by 10% and cap promotional discounts at 10%'
    END AS recommended_action
FROM product_diagnostics
WHERE total_profit < 0 OR profit_margin_pct < 5.0
ORDER BY total_profit ASC;
"@
    Convert-TsvToCsv (Invoke-MySqlQuery -Query $lossSql -Batch) (Join-Path $ProcessedDir "loss_making_products.csv")

    # Verify all 6 .sql files execute cleanly end-to-end
    Write-Host "[4/4] Verifying all 6 SQL scripts execute without errors..." -ForegroundColor Cyan
    foreach ($file in @("02_kpi_and_eda.sql", "03_region_category_analysis.sql", "04_monthly_trends_window_fn.sql", "05_discount_impact_analysis.sql", "06_loss_making_products.sql")) {
        $sqlText = Get-Content (Join-Path $SqlDir $file) -Raw
        Invoke-MySqlQuery -Query $sqlText -Batch | Out-Null
        Write-Host "  OK: $file" -ForegroundColor Green
    }

    Write-Host "`nMySQL Analytics Pipeline Completed! Exported CSVs to $ProcessedDir" -ForegroundColor Green
}
finally {
    if ($StartedLocalInstance) {
        & $MysqlAdminExe --protocol=TCP -h 127.0.0.1 -P $Port -u root shutdown 2>$null | Out-Null
        Start-Sleep -Milliseconds 600
        if (Test-Path $TempDataDir) {
            Remove-Item -Recurse -Force $TempDataDir -ErrorAction SilentlyContinue
        }
    }
}
