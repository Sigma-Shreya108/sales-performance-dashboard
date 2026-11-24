-- ============================================================================
-- 04_monthly_trends_window_fn.sql
-- Monthly Sales & Profit Trends using MySQL 8.0 Window Functions
-- Uses: CTEs, LAG(), SUM() OVER (Running YTD), AVG() OVER (3M Moving Avg), RANK()
-- ============================================================================

USE retail_sales_db;

WITH monthly_agg AS (
    SELECT
        YEAR(o.order_date) AS order_year,
        MONTH(o.order_date) AS order_month_num,
        DATE_FORMAT(o.order_date, '%Y-%m') AS order_month,
        COUNT(DISTINCT o.order_id) AS total_orders,
        COUNT(oi.order_item_id) AS order_lines,
        SUM(oi.quantity) AS units_sold,
        ROUND(SUM(oi.gross_sales), 2) AS gross_sales,
        ROUND(SUM(oi.net_sales), 2) AS net_sales,
        ROUND(SUM(oi.profit), 2) AS total_profit,
        ROUND(SUM(oi.profit) * 100.0 / NULLIF(SUM(oi.net_sales), 0), 2) AS profit_margin_pct,
        ROUND(AVG(oi.discount_rate) * 100.0, 2) AS avg_discount_pct
    FROM order_items oi
    INNER JOIN orders o ON oi.order_id = o.order_id
    GROUP BY YEAR(o.order_date), MONTH(o.order_date), DATE_FORMAT(o.order_date, '%Y-%m')
)
SELECT
    order_year,
    order_month_num,
    order_month,
    total_orders,
    order_lines,
    units_sold,
    gross_sales,
    net_sales,
    total_profit,
    profit_margin_pct,
    avg_discount_pct,
    -- Month-over-Month (MoM) Growth %
    ROUND(
        (net_sales - LAG(net_sales, 1) OVER (ORDER BY order_month)) * 100.0 /
        NULLIF(LAG(net_sales, 1) OVER (ORDER BY order_month), 0),
        2
    ) AS mom_sales_growth_pct,
    -- Year-over-Year (YoY) Same-Month Growth %
    ROUND(
        (net_sales - LAG(net_sales, 12) OVER (ORDER BY order_month)) * 100.0 /
        NULLIF(LAG(net_sales, 12) OVER (ORDER BY order_month), 0),
        2
    ) AS yoy_sales_growth_pct,
    -- Year-to-Date (YTD) Cumulative Sales & Profit
    ROUND(SUM(net_sales) OVER (PARTITION BY order_year ORDER BY order_month), 2) AS ytd_cumulative_sales,
    ROUND(SUM(total_profit) OVER (PARTITION BY order_year ORDER BY order_month), 2) AS ytd_cumulative_profit,
    -- 3-Month Rolling Average Sales
    ROUND(AVG(net_sales) OVER (ORDER BY order_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS rolling_3m_avg_sales,
    -- Seasonal Sales Rank within each Year
    RANK() OVER (PARTITION BY order_year ORDER BY net_sales DESC) AS month_rank_in_year
FROM monthly_agg
ORDER BY order_month;
