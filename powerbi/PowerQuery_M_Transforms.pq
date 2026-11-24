// ============================================================================
// Power Query M Scripts - Retail Sales Performance Dashboard
// Supports both MySQL 8.0 direct import and local CSV ingestion
// ============================================================================

// --- Query 1: FactOrderItems (From CSV or MySQL) ---
let
    // Option A: Load from local project CSV (update path to your workspace folder)
    Source = Csv.Document(
        File.Contents("C:\Users\shrey\OneDrive\Desktop\Data_Analysis_Project\data\raw\retail_orders_raw.csv"),
        [Delimiter=",", Columns=24, Encoding=65001, QuoteStyle=QuoteStyle.None]
    ),
    PromotedHeaders = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    ChangedTypes = Table.TransformColumnTypes(PromotedHeaders, {
        {"order_item_id", Int64.Type},
        {"order_id", type text},
        {"order_date", type date},
        {"ship_date", type date},
        {"ship_mode", type text},
        {"customer_id", type text},
        {"customer_name", type text},
        {"segment", type text},
        {"region", type text},
        {"state", type text},
        {"city", type text},
        {"product_id", Int64.Type},
        {"sku", type text},
        {"product_name", type text},
        {"category", type text},
        {"sub_category", type text},
        {"quantity", Int64.Type},
        {"unit_price", type number},
        {"discount_rate", type number},
        {"gross_sales", type number},
        {"net_sales", type number},
        {"cost_amount", type number},
        {"shipping_cost", type number},
        {"profit", type number}
    }),
    AddedDiscountBand = Table.AddColumn(ChangedTypes, "discount_band", each
        if [discount_rate] = 0 then "0% (No Discount)"
        else if [discount_rate] <= 0.10 then "1-10% (Low)"
        else if [discount_rate] <= 0.20 then "11-20% (Moderate)"
        else if [discount_rate] <= 0.30 then "21-30% (High)"
        else "31%+ (Deep Promo)",
        type text
    ),
    AddedShippingDays = Table.AddColumn(AddedDiscountBand, "shipping_days", each
        Duration.Days([ship_date] - [order_date]),
        Int64.Type
    )
in
    AddedShippingDays;


// --- Query 2: MySQL Direct Connector Alternative ---
// Requires MySQL Connector/NET installed on Windows
/*
let
    Source = MySQL.Database("127.0.0.1:3306", "retail_sales_db", [ReturnSingleDatabase=true]),
    vw_analytics = Source{[Schema="retail_sales_db", Item="vw_retail_order_analytics"]}[Data]
in
    vw_analytics
*/


// --- Query 3: DimDate Calendar Table ---
let
    StartDate = #date(2023, 1, 1),
    EndDate = #date(2025, 12, 31),
    DayCount = Duration.Days(EndDate - StartDate) + 1,
    DateList = List.Dates(StartDate, DayCount, #duration(1, 0, 0, 0)),
    DateTable = Table.FromList(DateList, Splitter.SplitByNothing(), {"Date"}),
    TypedDate = Table.TransformColumnTypes(DateTable, {{"Date", type date}}),
    AddYear = Table.AddColumn(TypedDate, "Year", each Date.Year([Date]), Int64.Type),
    AddQuarter = Table.AddColumn(AddYear, "Quarter", each "Q" & Number.ToText(Date.QuarterOfYear([Date])), type text),
    AddMonthNum = Table.AddColumn(AddQuarter, "MonthNum", each Date.Month([Date]), Int64.Type),
    AddMonthName = Table.AddColumn(AddMonthNum, "MonthName", each Date.ToText([Date], "MMM yyyy"), type text),
    AddYearMonth = Table.AddColumn(AddMonthName, "YearMonth", each Date.ToText([Date], "yyyy-MM"), type text)
in
    AddYearMonth;
