-- ============================================================================
-- 06_loss_making_products.sql
-- Top/Bottom Products Ranking & Loss-Making SKU Diagnostic + Recommendations
-- Uses: Window Functions (RANK, DENSE_RANK), Subqueries, Conditional Aggregation
-- ============================================================================

USE retail_sales_db;

-- 1. Top 10 & Bottom 10 Products by Total Profit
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
        ROUND(AVG(oi.discount_rate) * 100.0, 2) AS avg_discount_pct,
        ROUND(SUM(oi.shipping_cost), 2) AS total_shipping_cost,
        ROUND(SUM(oi.shipping_cost) * 100.0 / NULLIF(SUM(oi.net_sales), 0), 2) AS shipping_pct_of_sales,
        -- Split profit between low discount (<=15%) vs heavy discount (>15%)
        ROUND(SUM(CASE WHEN oi.discount_rate <= 0.15 THEN oi.profit ELSE 0 END), 2) AS profit_low_discount,
        ROUND(SUM(CASE WHEN oi.discount_rate > 0.15 THEN oi.profit ELSE 0 END), 2) AS profit_high_discount,
        SUM(CASE WHEN oi.discount_rate > 0.15 THEN 1 ELSE 0 END) AS high_discount_lines,
        SUM(CASE WHEN oi.profit < 0 THEN 1 ELSE 0 END) AS loss_lines
    FROM products p
    INNER JOIN order_items oi ON p.product_id = oi.product_id
    GROUP BY
        p.product_id, p.sku, p.product_name, p.category, p.sub_category,
        p.unit_price, p.unit_cost, p.base_margin_pct
),
ranked_products AS (
    SELECT
        *,
        RANK() OVER (ORDER BY total_profit DESC) AS top_profit_rank,
        RANK() OVER (ORDER BY total_profit ASC) AS bottom_profit_rank,
        DENSE_RANK() OVER (PARTITION BY category ORDER BY total_profit DESC) AS rank_in_category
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

-- 2. Flagged Loss-Making & Margin-At-Risk Products with Root Cause & Actionable Recommendations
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
    shipping_pct_of_of_sales_val AS shipping_pct_of_sales,
    profit_at_low_discount,
    profit_at_high_discount,
    pct_orders_over_15pct_disc,
    CASE
        WHEN total_profit < -2000 THEN 'CRITICAL LOSS'
        WHEN total_profit < 0 THEN 'LOSS-MAKING'
        ELSE 'AT-RISK (<5% Margin)'
    END AS risk_flag,
    CASE
        WHEN sub_category IN ('Tables', 'Bookcases') AND shipping_pct_of_of_sales_val >= 11.0
            THEN 'Add $35 flat LTL freight fee, cap discount at 10%, and raise list price 10%'
        WHEN category = 'Technology' AND pct_orders_over_15pct_disc >= 70.0
            THEN 'Enforce 12% max promo cap, require service-contract bundle, and renegotiate vendor cost'
        WHEN sub_category IN ('Binders', 'Supplies')
            THEN 'Discontinue standalone discounting (>15%) or replace SKU with higher-margin model'
        ELSE 'Renegotiate supplier COGS by 10% and cap promotional discounts at 10%'
    END AS recommended_action
FROM (
    SELECT *, shipping_pct_of_sales AS shipping_pct_of_of_sales_val
    FROM product_diagnostics
) d
WHERE total_profit < 0 OR profit_margin_pct < 5.0
ORDER BY total_profit ASC;
