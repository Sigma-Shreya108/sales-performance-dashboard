-- ============================================================================
-- 01_schema_and_load.sql
-- Retail Sales Performance Database Schema (MySQL 8.0) & CSV Ingestion
-- ============================================================================

CREATE DATABASE IF NOT EXISTS retail_sales_db;
USE retail_sales_db;

DROP VIEW IF EXISTS vw_retail_order_analytics;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS customers;
DROP TABLE IF EXISTS regions;

CREATE TABLE regions (
    region_id INT PRIMARY KEY,
    region_name VARCHAR(50) NOT NULL UNIQUE,
    region_manager VARCHAR(100) NOT NULL,
    target_margin_pct DECIMAL(5,2) NOT NULL
);

CREATE TABLE customers (
    customer_id VARCHAR(20) PRIMARY KEY,
    customer_name VARCHAR(120) NOT NULL,
    segment VARCHAR(40) NOT NULL,
    region_id INT NOT NULL,
    state VARCHAR(60) NOT NULL,
    city VARCHAR(80) NOT NULL,
    INDEX idx_customers_segment (segment),
    CONSTRAINT fk_customers_region FOREIGN KEY (region_id) REFERENCES regions(region_id)
);

CREATE TABLE products (
    product_id INT PRIMARY KEY,
    sku VARCHAR(30) NOT NULL UNIQUE,
    product_name VARCHAR(150) NOT NULL,
    category VARCHAR(60) NOT NULL,
    sub_category VARCHAR(60) NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    unit_cost DECIMAL(10,2) NOT NULL,
    base_margin_pct DECIMAL(5,2) NOT NULL,
    INDEX idx_products_category (category, sub_category)
);

CREATE TABLE orders (
    order_id VARCHAR(30) PRIMARY KEY,
    order_date DATE NOT NULL,
    ship_date DATE NOT NULL,
    ship_mode VARCHAR(40) NOT NULL,
    customer_id VARCHAR(20) NOT NULL,
    region_id INT NOT NULL,
    state VARCHAR(60) NOT NULL,
    city VARCHAR(80) NOT NULL,
    INDEX idx_orders_date (order_date),
    INDEX idx_orders_region (region_id),
    CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    CONSTRAINT fk_orders_region FOREIGN KEY (region_id) REFERENCES regions(region_id)
);

CREATE TABLE order_items (
    order_item_id INT PRIMARY KEY,
    order_id VARCHAR(30) NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    discount_rate DECIMAL(4,2) NOT NULL,
    gross_sales DECIMAL(12,2) NOT NULL,
    net_sales DECIMAL(12,2) NOT NULL,
    cost_amount DECIMAL(12,2) NOT NULL,
    shipping_cost DECIMAL(10,2) NOT NULL,
    profit DECIMAL(12,2) NOT NULL,
    INDEX idx_items_order (order_id),
    INDEX idx_items_product (product_id),
    INDEX idx_items_discount (discount_rate),
    CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders(order_id),
    CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES products(product_id)
);

-- Load normalized CSV datasets (paths are substituted by runner script or run from project root)
LOAD DATA LOCAL INFILE '{{DATA_DIR}}/regions.csv'
INTO TABLE regions
FIELDS TERMINATED BY ',' ENCLOSED BY '"'
LINES TERMINATED BY '\n'
IGNORE 1 ROWS
(region_id, region_name, region_manager, target_margin_pct);

LOAD DATA LOCAL INFILE '{{DATA_DIR}}/customers.csv'
INTO TABLE customers
FIELDS TERMINATED BY ',' ENCLOSED BY '"'
LINES TERMINATED BY '\n'
IGNORE 1 ROWS
(customer_id, customer_name, segment, region_id, state, city);

LOAD DATA LOCAL INFILE '{{DATA_DIR}}/products.csv'
INTO TABLE products
FIELDS TERMINATED BY ',' ENCLOSED BY '"'
LINES TERMINATED BY '\n'
IGNORE 1 ROWS
(product_id, sku, product_name, category, sub_category, unit_price, unit_cost, base_margin_pct);

LOAD DATA LOCAL INFILE '{{DATA_DIR}}/orders.csv'
INTO TABLE orders
FIELDS TERMINATED BY ',' ENCLOSED BY '"'
LINES TERMINATED BY '\n'
IGNORE 1 ROWS
(order_id, order_date, ship_date, ship_mode, customer_id, region_id, state, city);

LOAD DATA LOCAL INFILE '{{DATA_DIR}}/order_items.csv'
INTO TABLE order_items
FIELDS TERMINATED BY ',' ENCLOSED BY '"'
LINES TERMINATED BY '\n'
IGNORE 1 ROWS
(order_item_id, order_id, product_id, quantity, unit_price, discount_rate, gross_sales, net_sales, cost_amount, shipping_cost, profit);

-- Unified analytical view combining all 5 tables + derived dimensions
CREATE OR REPLACE VIEW vw_retail_order_analytics AS
SELECT
    oi.order_item_id,
    o.order_id,
    o.order_date,
    YEAR(o.order_date) AS order_year,
    QUARTER(o.order_date) AS order_quarter,
    DATE_FORMAT(o.order_date, '%Y-%m') AS order_month,
    o.ship_date,
    DATEDIFF(o.ship_date, o.order_date) AS shipping_days,
    o.ship_mode,
    r.region_id,
    r.region_name,
    r.region_manager,
    r.target_margin_pct,
    o.state,
    o.city,
    c.customer_id,
    c.customer_name,
    c.segment,
    p.product_id,
    p.sku,
    p.product_name,
    p.category,
    p.sub_category,
    p.base_margin_pct,
    oi.quantity,
    oi.unit_price,
    oi.discount_rate,
    CASE
        WHEN oi.discount_rate = 0 THEN '0% (No Discount)'
        WHEN oi.discount_rate <= 0.10 THEN '1-10% (Low)'
        WHEN oi.discount_rate <= 0.20 THEN '11-20% (Moderate)'
        WHEN oi.discount_rate <= 0.30 THEN '21-30% (High)'
        ELSE '31%+ (Deep Promo)'
    END AS discount_band,
    oi.gross_sales,
    (oi.gross_sales - oi.net_sales) AS discount_amount,
    oi.net_sales,
    oi.cost_amount,
    oi.shipping_cost,
    oi.profit,
    CASE WHEN oi.profit < 0 THEN 1 ELSE 0 END AS is_loss_line
FROM order_items oi
INNER JOIN orders o ON oi.order_id = o.order_id
INNER JOIN customers c ON o.customer_id = c.customer_id
INNER JOIN regions r ON o.region_id = r.region_id
INNER JOIN products p ON oi.product_id = p.product_id;
