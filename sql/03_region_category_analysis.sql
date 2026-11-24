-- ============================================================================
-- 03_region_category_analysis.sql
-- Sales, Profit, Target Variance & Discount Impact by Region and Category
-- Uses: Multi-table JOINs, GROUP BY, Subqueries, Window Rank
-- ============================================================================

USE retail_sales_db;

-- 1. Region x Category Performance Matrix with Subquery Benchmark Comparison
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
    ROUND(
        (SUM(oi.profit) * 100.0 / NULLIF(SUM(oi.net_sales), 0)) -
        (SELECT SUM(profit) * 100.0 / SUM(net_sales) FROM order_items),
        2
    ) AS variance_vs_company_avg_pts,
    RANK() OVER (PARTITION BY r.region_name ORDER BY SUM(oi.profit) DESC) AS category_profit_rank_in_region
FROM order_items oi
INNER JOIN orders o ON oi.order_id = o.order_id
INNER JOIN regions r ON o.region_id = r.region_id
INNER JOIN products p ON oi.product_id = p.product_id
GROUP BY r.region_name, r.region_manager, r.target_margin_pct, p.category
ORDER BY r.region_name, total_profit DESC;

-- 2. Regional Summary with Loss-Line Share
SELECT
    r.region_name,
    COUNT(DISTINCT o.order_id) AS total_orders,
    ROUND(SUM(oi.net_sales), 2) AS net_sales,
    ROUND(SUM(oi.profit), 2) AS total_profit,
    ROUND(SUM(oi.profit) * 100.0 / NULLIF(SUM(oi.net_sales), 0), 2) AS profit_margin_pct,
    r.target_margin_pct,
    ROUND(AVG(oi.discount_rate) * 100.0, 2) AS avg_discount_pct,
    SUM(CASE WHEN oi.profit < 0 THEN 1 ELSE 0 END) AS loss_lines,
    ROUND(SUM(CASE WHEN oi.profit < 0 THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 2) AS loss_line_rate_pct
FROM order_items oi
INNER JOIN orders o ON oi.order_id = o.order_id
INNER JOIN regions r ON o.region_id = r.region_id
GROUP BY r.region_name, r.target_margin_pct
ORDER BY total_profit DESC;

-- 3. Sub-Category Performance (Highlighting Negative or Thin-Margin Sub-Categories)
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
ORDER BY total_profit ASC;
