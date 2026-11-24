-- ============================================================================
-- 05_discount_impact_analysis.sql
-- Measuring Discount Impact on Margin Erosion & Loss-Making Orders
-- Uses: CASE banding, CTEs, Subqueries, Window share calculations
-- ============================================================================

USE retail_sales_db;

-- 1. Discount Band Impact Across All 10,000 Order Lines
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
    -- Margin drop compared to 0% discount baseline (via scalar subquery)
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

-- 2. Discount Impact by Category & Discount Band
SELECT
    category,
    discount_band,
    COUNT(*) AS order_lines,
    ROUND(SUM(net_sales), 2) AS net_sales,
    ROUND(SUM(profit), 2) AS total_profit,
    ROUND(SUM(profit) * 100.0 / NULLIF(SUM(net_sales), 0), 2) AS profit_margin_pct,
    ROUND(SUM(is_loss_line) * 100.0 / COUNT(*), 2) AS loss_line_rate_pct
FROM vw_retail_order_analytics
GROUP BY category, discount_band
ORDER BY category, MIN(discount_rate);
