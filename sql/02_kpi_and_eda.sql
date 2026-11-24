-- ============================================================================
-- 02_kpi_and_eda.sql
-- Executive KPIs, Data Quality Audit, and Customer Segment Breakdown
-- ============================================================================

USE retail_sales_db;

-- 1. Executive Portfolio KPI Summary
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

-- 2. Customer Segment Performance (JOIN + GROUP BY + Share Subquery)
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

-- 3. Ship Mode Cost & Profitability Impact
SELECT
    o.ship_mode,
    COUNT(DISTINCT o.order_id) AS orders_count,
    ROUND(AVG(DATEDIFF(o.ship_date, o.order_date)), 2) AS avg_ship_days,
    ROUND(SUM(oi.net_sales), 2) AS net_sales,
    ROUND(SUM(oi.shipping_cost), 2) AS total_shipping_cost,
    ROUND(SUM(oi.shipping_cost) * 100.0 / NULLIF(SUM(oi.net_sales), 0), 2) AS shipping_to_sales_pct,
    ROUND(SUM(oi.profit), 2) AS total_profit,
    ROUND(SUM(oi.profit) * 100.0 / NULLIF(SUM(oi.net_sales), 0), 2) AS profit_margin_pct
FROM order_items oi
INNER JOIN orders o ON oi.order_id = o.order_id
GROUP BY o.ship_mode
ORDER BY net_sales DESC;
