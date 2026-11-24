/**
 * Deterministic generator for ~10,000 normalized retail order records.
 * Creates:
 *   - data/raw/regions.csv
 *   - data/raw/customers.csv
 *   - data/raw/products.csv
 *   - data/raw/orders.csv
 *   - data/raw/order_items.csv (10,000 records)
 *   - data/raw/retail_orders_raw.csv (denormalized 10,000-row table for Excel/Power BI)
 */

const fs = require('fs');
const path = require('path');

const RAW_DIR = path.join(__dirname, '..', 'data', 'raw');
fs.mkdirSync(RAW_DIR, { recursive: true });

// Deterministic PRNG (Mulberry32)
function createRng(seed = 422025) {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createRng(20251001);
const randInt = (min, max) => Math.floor(rng() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const round2 = (n) => Math.round(n * 100) / 100;

function csvEscape(val) {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function writeCsv(filename, headers, rows) {
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => csvEscape(row[h])).join(','));
  }
  fs.writeFileSync(path.join(RAW_DIR, filename), lines.join('\n') + '\n', 'utf8');
}

// 1. Regions & States
const REGIONS = [
  { region_id: 1, region_name: 'West', region_manager: 'Elena Rostova', target_margin_pct: 16.0, avg_discount_bias: 0.08 },
  { region_id: 2, region_name: 'East', region_manager: 'Marcus Vance', target_margin_pct: 15.0, avg_discount_bias: 0.11 },
  { region_id: 3, region_name: 'Central', region_manager: 'Priya Nair', target_margin_pct: 13.0, avg_discount_bias: 0.19 },
  { region_id: 4, region_name: 'South', region_manager: 'David Thorne', target_margin_pct: 14.0, avg_discount_bias: 0.15 },
];

const REGION_LOCATIONS = {
  1: [
    ['California', 'Los Angeles'], ['California', 'San Francisco'], ['California', 'San Diego'],
    ['Washington', 'Seattle'], ['Oregon', 'Portland'], ['Arizona', 'Phoenix'], ['Colorado', 'Denver']
  ],
  2: [
    ['New York', 'New York City'], ['Pennsylvania', 'Philadelphia'], ['Massachusetts', 'Boston'],
    ['New Jersey', 'Newark'], ['Virginia', 'Richmond'], ['Ohio', 'Columbus']
  ],
  3: [
    ['Texas', 'Houston'], ['Texas', 'Dallas'], ['Illinois', 'Chicago'],
    ['Michigan', 'Detroit'], ['Minnesota', 'Minneapolis'], ['Indiana', 'Indianapolis']
  ],
  4: [
    ['Florida', 'Miami'], ['Florida', 'Tampa'], ['Georgia', 'Atlanta'],
    ['North Carolina', 'Charlotte'], ['Tennessee', 'Nashville'], ['Louisiana', 'New Orleans']
  ]
};

// 2. Product Catalog (60 SKUs across 3 Categories)
// Intentional mix of high-margin stars, steady earners, and 11 structural/discount-sensitive loss-makers
const PRODUCTS = [
  // Technology (20 SKUs)
  { product_id: 101, sku: 'TEC-PH-101', product_name: 'Apex Pro Smartphone 256GB', category: 'Technology', sub_category: 'Phones', unit_price: 849.00, unit_cost: 595.00, weight_factor: 0.015, promo_prone: 0.15 },
  { product_id: 102, sku: 'TEC-PH-102', product_name: 'Nova 5G Business Handset', category: 'Technology', sub_category: 'Phones', unit_price: 620.00, unit_cost: 440.00, weight_factor: 0.015, promo_prone: 0.18 },
  { product_id: 103, sku: 'TEC-PH-103', product_name: 'ClearVoice VoIP Conference Phone', category: 'Technology', sub_category: 'Phones', unit_price: 295.00, unit_cost: 195.00, weight_factor: 0.02, promo_prone: 0.12 },
  { product_id: 104, sku: 'TEC-PH-104', product_name: 'PixelLite Enterprise Mobile', category: 'Technology', sub_category: 'Phones', unit_price: 499.00, unit_cost: 345.00, weight_factor: 0.015, promo_prone: 0.16 },
  { product_id: 105, sku: 'TEC-AC-105', product_name: 'AeroDock USB-C Dual 4K Hub', category: 'Technology', sub_category: 'Accessories', unit_price: 165.00, unit_cost: 92.00, weight_factor: 0.02, promo_prone: 0.10 },
  { product_id: 106, sku: 'TEC-AC-106', product_name: 'LogiPro Mechanical Keyboard', category: 'Technology', sub_category: 'Accessories', unit_price: 135.00, unit_cost: 76.00, weight_factor: 0.02, promo_prone: 0.10 },
  { product_id: 107, sku: 'TEC-AC-107', product_name: 'SilentGlide Ergonomic Mouse', category: 'Technology', sub_category: 'Accessories', unit_price: 75.00, unit_cost: 39.00, weight_factor: 0.02, promo_prone: 0.08 },
  { product_id: 108, sku: 'TEC-AC-108', product_name: 'SoundShield ANC Headset', category: 'Technology', sub_category: 'Accessories', unit_price: 229.00, unit_cost: 138.00, weight_factor: 0.02, promo_prone: 0.14 },
  { product_id: 109, sku: 'TEC-AC-109', product_name: 'UltraView 27" IPS Monitor', category: 'Technology', sub_category: 'Accessories', unit_price: 389.00, unit_cost: 265.00, weight_factor: 0.035, promo_prone: 0.22 },
  { product_id: 110, sku: 'TEC-CO-110', product_name: 'Canon ImageClass Laser Copier', category: 'Technology', sub_category: 'Copiers', unit_price: 1899.00, unit_cost: 1215.00, weight_factor: 0.03, promo_prone: 0.12 },
  { product_id: 111, sku: 'TEC-CO-111', product_name: 'Xerox WorkCentre High-Speed Copier', category: 'Technology', sub_category: 'Copiers', unit_price: 2450.00, unit_cost: 1590.00, weight_factor: 0.03, promo_prone: 0.10 },
  { product_id: 112, sku: 'TEC-CO-112', product_name: 'Brother Compact Color Multifunction', category: 'Technology', sub_category: 'Copiers', unit_price: 680.00, unit_cost: 445.00, weight_factor: 0.03, promo_prone: 0.15 },
  { product_id: 113, sku: 'TEC-MA-113', product_name: 'Cubify 3D Industrial Printer', category: 'Technology', sub_category: 'Machines', unit_price: 1599.00, unit_cost: 1475.00, weight_factor: 0.055, promo_prone: 0.45 }, // Loss-maker: thin margin + heavy discounts + freight
  { product_id: 114, sku: 'TEC-MA-114', product_name: 'Lexmark Enterprise Duplex Printer', category: 'Technology', sub_category: 'Machines', unit_price: 920.00, unit_cost: 830.00, weight_factor: 0.05, promo_prone: 0.42 }, // Loss-maker
  { product_id: 115, sku: 'TEC-MA-115', product_name: 'Zebra Thermal Label Press', category: 'Technology', sub_category: 'Machines', unit_price: 540.00, unit_cost: 370.00, weight_factor: 0.03, promo_prone: 0.15 },
  { product_id: 116, sku: 'TEC-MA-116', product_name: 'Epson Wide-Format Plotter', category: 'Technology', sub_category: 'Machines', unit_price: 1340.00, unit_cost: 1210.00, weight_factor: 0.05, promo_prone: 0.40 }, // Loss-maker
  { product_id: 117, sku: 'TEC-LP-117', product_name: 'ThinkBook Pro 14" Workstation', category: 'Technology', sub_category: 'Laptops', unit_price: 1299.00, unit_cost: 910.00, weight_factor: 0.02, promo_prone: 0.14 },
  { product_id: 118, sku: 'TEC-LP-118', product_name: 'ZenAir Ultrabook 13"', category: 'Technology', sub_category: 'Laptops', unit_price: 1099.00, unit_cost: 760.00, weight_factor: 0.02, promo_prone: 0.15 },
  { product_id: 119, sku: 'TEC-AC-119', product_name: '1TB NVMe Portable SSD', category: 'Technology', sub_category: 'Accessories', unit_price: 119.00, unit_cost: 64.00, weight_factor: 0.015, promo_prone: 0.10 },
  { product_id: 120, sku: 'TEC-PH-120', product_name: 'Polycom Executive Speakerphone', category: 'Technology', sub_category: 'Phones', unit_price: 345.00, unit_cost: 220.00, weight_factor: 0.02, promo_prone: 0.12 },

  // Furniture (18 SKUs)
  { product_id: 201, sku: 'FUR-CH-201', product_name: 'ErgoMax Mesh Task Chair', category: 'Furniture', sub_category: 'Chairs', unit_price: 425.00, unit_cost: 278.00, weight_factor: 0.045, promo_prone: 0.14 },
  { product_id: 202, sku: 'FUR-CH-202', product_name: 'Hon Leather Executive Chair', category: 'Furniture', sub_category: 'Chairs', unit_price: 580.00, unit_cost: 395.00, weight_factor: 0.05, promo_prone: 0.16 },
  { product_id: 203, sku: 'FUR-CH-203', product_name: 'Steelcase Lumbar Studio Chair', category: 'Furniture', sub_category: 'Chairs', unit_price: 690.00, unit_cost: 455.00, weight_factor: 0.045, promo_prone: 0.12 },
  { product_id: 204, sku: 'FUR-CH-204', product_name: 'Stackable Guest Conference Chair', category: 'Furniture', sub_category: 'Chairs', unit_price: 160.00, unit_cost: 108.00, weight_factor: 0.04, promo_prone: 0.18 },
  { product_id: 205, sku: 'FUR-TA-205', product_name: 'Chromcraft Oval Conference Table', category: 'Furniture', sub_category: 'Tables', unit_price: 780.00, unit_cost: 705.00, weight_factor: 0.085, promo_prone: 0.48 }, // Loss-maker: bulky freight + heavy discounting
  { product_id: 206, sku: 'FUR-TA-206', product_name: 'Bretford Rectangular Training Table', category: 'Furniture', sub_category: 'Tables', unit_price: 540.00, unit_cost: 492.00, weight_factor: 0.08, promo_prone: 0.46 }, // Loss-maker
  { product_id: 207, sku: 'FUR-TA-207', product_name: 'Bevis Round Oak Bistro Table', category: 'Furniture', sub_category: 'Tables', unit_price: 465.00, unit_cost: 420.00, weight_factor: 0.08, promo_prone: 0.45 }, // Loss-maker
  { product_id: 208, sku: 'FUR-TA-208', product_name: 'Standing Motorised Desk 60"', category: 'Furniture', sub_category: 'Tables', unit_price: 645.00, unit_cost: 465.00, weight_factor: 0.06, promo_prone: 0.20 },
  { product_id: 209, sku: 'FUR-BO-209', product_name: 'Bush Somerset 5-Shelf Bookcase', category: 'Furniture', sub_category: 'Bookcases', unit_price: 390.00, unit_cost: 356.00, weight_factor: 0.075, promo_prone: 0.44 }, // Loss-maker
  { product_id: 210, sku: 'FUR-BO-210', product_name: 'O\'Sullivan Cherry Lateral Bookcase', category: 'Furniture', sub_category: 'Bookcases', unit_price: 485.00, unit_cost: 440.00, weight_factor: 0.075, promo_prone: 0.42 }, // Loss-maker
  { product_id: 211, sku: 'FUR-BO-211', product_name: 'Modular Steel Media Shelf', category: 'Furniture', sub_category: 'Bookcases', unit_price: 275.00, unit_cost: 195.00, weight_factor: 0.05, promo_prone: 0.16 },
  { product_id: 212, sku: 'FUR-FU-212', product_name: 'LumiDesk LED Architect Lamp', category: 'Furniture', sub_category: 'Furnishings', unit_price: 88.00, unit_cost: 49.00, weight_factor: 0.025, promo_prone: 0.10 },
  { product_id: 213, sku: 'FUR-FU-213', product_name: 'Acoustic Felt Desk Partition', category: 'Furniture', sub_category: 'Furnishings', unit_price: 145.00, unit_cost: 86.00, weight_factor: 0.03, promo_prone: 0.12 },
  { product_id: 214, sku: 'FUR-FU-214', product_name: 'Anti-Fatigue Standing Mat', category: 'Furniture', sub_category: 'Furnishings', unit_price: 68.00, unit_cost: 37.00, weight_factor: 0.03, promo_prone: 0.10 },
  { product_id: 215, sku: 'FUR-FU-215', product_name: 'Tempered Glass Chair Mat', category: 'Furniture', sub_category: 'Furnishings', unit_price: 125.00, unit_cost: 79.00, weight_factor: 0.04, promo_prone: 0.15 },
  { product_id: 216, sku: 'FUR-CH-216', product_name: 'Drafting Stool with Footring', category: 'Furniture', sub_category: 'Chairs', unit_price: 295.00, unit_cost: 198.00, weight_factor: 0.04, promo_prone: 0.14 },
  { product_id: 217, sku: 'FUR-FU-217', product_name: 'Dual Monitor Articulating Arm', category: 'Furniture', sub_category: 'Furnishings', unit_price: 139.00, unit_cost: 78.00, weight_factor: 0.025, promo_prone: 0.10 },
  { product_id: 218, sku: 'FUR-TA-218', product_name: 'Balt Folding Utility Table', category: 'Furniture', sub_category: 'Tables', unit_price: 310.00, unit_cost: 282.00, weight_factor: 0.075, promo_prone: 0.42 }, // Loss-maker

  // Office Supplies (22 SKUs)
  { product_id: 301, sku: 'OFF-BI-301', product_name: 'Avery Heavy-Duty 3-Ring Binder Pack', category: 'Office Supplies', sub_category: 'Binders', unit_price: 42.00, unit_cost: 21.00, weight_factor: 0.02, promo_prone: 0.14 },
  { product_id: 302, sku: 'OFF-BI-302', product_name: 'Fellowes Spiral Binding Machine', category: 'Office Supplies', sub_category: 'Binders', unit_price: 215.00, unit_cost: 196.00, weight_factor: 0.05, promo_prone: 0.45 }, // Loss-maker in Binders
  { product_id: 303, sku: 'OFF-BI-303', product_name: 'GBC CombBind Electric Punch', category: 'Office Supplies', sub_category: 'Binders', unit_price: 265.00, unit_cost: 242.00, weight_factor: 0.05, promo_prone: 0.44 }, // Loss-maker in Binders
  { product_id: 304, sku: 'OFF-BI-304', product_name: 'Cardinal Presentation View Binders', category: 'Office Supplies', sub_category: 'Binders', unit_price: 34.00, unit_cost: 16.50, weight_factor: 0.02, promo_prone: 0.12 },
  { product_id: 305, sku: 'OFF-PA-305', product_name: 'Hammermill Copy Paper (10-Ream Case)', category: 'Office Supplies', sub_category: 'Paper', unit_price: 58.00, unit_cost: 33.00, weight_factor: 0.04, promo_prone: 0.10 },
  { product_id: 306, sku: 'OFF-PA-306', product_name: 'Southworth Linen Resume Paper', category: 'Office Supplies', sub_category: 'Paper', unit_price: 32.00, unit_cost: 15.00, weight_factor: 0.02, promo_prone: 0.08 },
  { product_id: 307, sku: 'OFF-PA-307', product_name: 'Post-it Super Sticky Notes Bulk Pack', category: 'Office Supplies', sub_category: 'Paper', unit_price: 28.00, unit_cost: 13.50, weight_factor: 0.015, promo_prone: 0.08 },
  { product_id: 308, sku: 'OFF-PA-308', product_name: 'Xerox Bright White Cardstock', category: 'Office Supplies', sub_category: 'Paper', unit_price: 44.00, unit_cost: 23.00, weight_factor: 0.03, promo_prone: 0.10 },
  { product_id: 309, sku: 'OFF-ST-309', product_name: 'Hon 4-Drawer Vertical File Cabinet', category: 'Office Supplies', sub_category: 'Storage', unit_price: 410.00, unit_cost: 278.00, weight_factor: 0.05, promo_prone: 0.16 },
  { product_id: 310, sku: 'OFF-ST-310', product_name: 'Bankers Box Heavy-Duty Storage (12pk)', category: 'Office Supplies', sub_category: 'Storage', unit_price: 64.00, unit_cost: 35.00, weight_factor: 0.03, promo_prone: 0.12 },
  { product_id: 311, sku: 'OFF-ST-311', product_name: 'Safco Rolling Steel Utility Cart', category: 'Office Supplies', sub_category: 'Storage', unit_price: 185.00, unit_cost: 122.00, weight_factor: 0.04, promo_prone: 0.15 },
  { product_id: 312, sku: 'OFF-AP-312', product_name: 'Fellowes Cross-Cut Paper Shredder', category: 'Office Supplies', sub_category: 'Appliances', unit_price: 249.00, unit_cost: 162.00, weight_factor: 0.035, promo_prone: 0.14 },
  { product_id: 313, sku: 'OFF-AP-313', product_name: 'Keurig Commercial Office Brewer', category: 'Office Supplies', sub_category: 'Appliances', unit_price: 199.00, unit_cost: 125.00, weight_factor: 0.03, promo_prone: 0.12 },
  { product_id: 314, sku: 'OFF-AP-314', product_name: 'Honeywell HEPA Desk Air Purifier', category: 'Office Supplies', sub_category: 'Appliances', unit_price: 155.00, unit_cost: 96.00, weight_factor: 0.03, promo_prone: 0.12 },
  { product_id: 315, sku: 'OFF-AR-315', product_name: 'Prismacolor Premier Marker Set', category: 'Office Supplies', sub_category: 'Art', unit_price: 62.00, unit_cost: 31.00, weight_factor: 0.015, promo_prone: 0.08 },
  { product_id: 316, sku: 'OFF-AR-316', product_name: 'Quartet Magnetic Glass Whiteboard', category: 'Office Supplies', sub_category: 'Art', unit_price: 175.00, unit_cost: 108.00, weight_factor: 0.04, promo_prone: 0.14 },
  { product_id: 317, sku: 'OFF-EN-317', product_name: 'Columbian Security Catalog Envelopes', category: 'Office Supplies', sub_category: 'Envelopes', unit_price: 38.00, unit_cost: 18.00, weight_factor: 0.02, promo_prone: 0.08 },
  { product_id: 318, sku: 'OFF-LA-318', product_name: 'Avery Shipping Labels (2,500ct)', category: 'Office Supplies', sub_category: 'Labels', unit_price: 46.00, unit_cost: 22.00, weight_factor: 0.015, promo_prone: 0.08 },
  { product_id: 319, sku: 'OFF-SU-319', product_name: 'Martin Yale Heavy-Duty Guillotine Trimmer', category: 'Office Supplies', sub_category: 'Supplies', unit_price: 210.00, unit_cost: 195.00, weight_factor: 0.055, promo_prone: 0.40 }, // Loss-maker
  { product_id: 320, sku: 'OFF-SU-320', product_name: 'Bostitch Electric Heavy Stapler', category: 'Office Supplies', sub_category: 'Supplies', unit_price: 89.00, unit_cost: 52.00, weight_factor: 0.02, promo_prone: 0.10 },
  { product_id: 321, sku: 'OFF-SU-321', product_name: 'Highland Industrial Tape Dispenser Case', category: 'Office Supplies', sub_category: 'Supplies', unit_price: 54.00, unit_cost: 29.00, weight_factor: 0.02, promo_prone: 0.10 },
  { product_id: 322, sku: 'OFF-FA-322', product_name: 'Acco Brass Paper Fasteners Bulk', category: 'Office Supplies', sub_category: 'Fasteners', unit_price: 22.00, unit_cost: 11.00, weight_factor: 0.015, promo_prone: 0.08 },
];

// 3. Generate 800 Customers
const FIRST_NAMES = ['Ava', 'Liam', 'Sophia', 'Noah', 'Mia', 'Ethan', 'Olivia', 'Lucas', 'Emma', 'Mason', 'Isabella', 'Logan', 'Amelia', 'James', 'Harper', 'Benjamin', 'Evelyn', 'Elijah', 'Abigail', 'Daniel', 'Rohan', 'Ananya', 'Chloe', 'Aiden', 'Zoe', 'Henry', 'Nora', 'Sebastian', 'Aria', 'Jack'];
const LAST_NAMES = ['Patel', 'Johnson', 'Williams', 'Chen', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee', 'Perez', 'Thompson', 'White', 'Harris', 'Sanchez', 'Clark', 'Ramirez', 'Lewis', 'Robinson', 'Walker', 'Young'];
const SEGMENTS = ['Consumer', 'Consumer', 'Consumer', 'Corporate', 'Corporate', 'Home Office'];

const customers = [];
for (let i = 1; i <= 800; i++) {
  const region_id = randInt(1, 4);
  const [state, city] = pick(REGION_LOCATIONS[region_id]);
  customers.push({
    customer_id: `CUST-${String(i).padStart(4, '0')}`,
    customer_name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
    segment: pick(SEGMENTS),
    region_id,
    state,
    city
  });
}

// 4. Generate Orders + 10,000 Order Line Items across 2023-01-01 to 2025-12-31
const SHIP_MODES = [
  { mode: 'Standard Class', daysMin: 4, daysMax: 6, shipMult: 1.0, weight: 0.58 },
  { mode: 'Second Class', daysMin: 2, daysMax: 3, shipMult: 1.25, weight: 0.20 },
  { mode: 'First Class', daysMin: 1, daysMax: 2, shipMult: 1.55, weight: 0.15 },
  { mode: 'Same Day', daysMin: 0, daysMax: 1, shipMult: 2.0, weight: 0.07 },
];

function pickShipMode() {
  const r = rng();
  let cum = 0;
  for (const sm of SHIP_MODES) {
    cum += sm.weight;
    if (r <= cum) return sm;
  }
  return SHIP_MODES[0];
}

// Monthly seasonality weights (Jan slow, Mar/Jun/Sep quarter-end bump, Nov/Dec Q4 peak)
const MONTH_WEIGHTS = [0.62, 0.58, 0.85, 0.76, 0.82, 0.92, 0.84, 0.90, 1.08, 1.04, 1.38, 1.45];
const YEAR_WEIGHTS = { 2023: 0.88, 2024: 1.00, 2025: 1.15 };

function pickOrderDate() {
  const yearRoll = rng();
  const year = yearRoll < 0.29 ? 2023 : yearRoll < 0.62 ? 2024 : 2025;
  const totalMw = MONTH_WEIGHTS.reduce((a, b) => a + b, 0);
  let r = rng() * totalMw;
  let month = 1;
  for (let m = 0; m < 12; m++) {
    r -= MONTH_WEIGHTS[m];
    if (r <= 0) {
      month = m + 1;
      break;
    }
  }
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = randInt(1, daysInMonth);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt;
}

function formatDate(d) {
  return d.toISOString().slice(0, 10);
}

// Discount distribution conditioned on region bias and product promo_prone
function pickDiscount(regionBias, promoProne) {
  const r = rng();
  // Promo-prone SKUs get frequent deep discounts (20%-50%)
  if (promoProne >= 0.40) {
    if (r < 0.12) return 0.00;
    if (r < 0.28) return 0.10;
    if (r < 0.52) return 0.20;
    if (r < 0.78) return 0.30;
    if (r < 0.92) return 0.40;
    return 0.50;
  }
  // Normal SKUs influenced by regional discount culture (Central highest)
  const p0 = Math.max(0.28, 0.58 - regionBias * 1.4);
  const p10 = p0 + 0.22;
  const p20 = p10 + 0.14;
  const p30 = p20 + 0.04;
  if (r < p0) return 0.00;
  if (r < p10) return 0.10;
  if (r < p20) return 0.15;
  if (r < p30) return 0.20;
  if (r < 0.985) return 0.25;
  return 0.30;
}

const TARGET_ITEMS = 10000;
const orders = [];
const orderItems = [];
const rawFlatRows = [];

let orderSeq = 1;
let itemSeq = 1;

while (orderItems.length < TARGET_ITEMS) {
  const cust = pick(customers);
  const region = REGIONS.find((r) => r.region_id === cust.region_id);
  const orderDate = pickOrderDate();
  const sm = pickShipMode();
  const shipDate = new Date(orderDate.getTime() + randInt(sm.daysMin, sm.daysMax) * 86400000);
  const orderId = `ORD-${orderDate.getUTCFullYear()}-${String(orderSeq).padStart(5, '0')}`;

  // 1 to 4 line items per order (weighted avg ~2.0 -> ~5,000 orders)
  const remaining = TARGET_ITEMS - orderItems.length;
  const maxLines = Math.min(4, remaining);
  const lineRoll = rng();
  const numLines = Math.min(maxLines, lineRoll < 0.40 ? 1 : lineRoll < 0.74 ? 2 : lineRoll < 0.92 ? 3 : 4);

  orders.push({
    order_id: orderId,
    order_date: formatDate(orderDate),
    ship_date: formatDate(shipDate),
    ship_mode: sm.mode,
    customer_id: cust.customer_id,
    region_id: cust.region_id,
    state: cust.state,
    city: cust.city
  });

  // Pick distinct products within an order
  const usedIds = new Set();
  for (let l = 0; l < numLines; l++) {
    let prod = pick(PRODUCTS);
    while (usedIds.has(prod.product_id)) {
      prod = pick(PRODUCTS);
    }
    usedIds.add(prod.product_id);

    const qtyRoll = rng();
    const quantity = qtyRoll < 0.30 ? 1 : qtyRoll < 0.62 ? 2 : qtyRoll < 0.82 ? 3 : qtyRoll < 0.93 ? 4 : randInt(5, 8);
    const discountRate = pickDiscount(region.avg_discount_bias, prod.promo_prone);
    const grossSales = round2(prod.unit_price * quantity);
    const netSales = round2(grossSales * (1 - discountRate));
    const costAmount = round2(prod.unit_cost * quantity);
    const shippingCost = round2(Math.max(4.50, grossSales * prod.weight_factor * sm.shipMult));
    const profit = round2(netSales - costAmount - shippingCost);

    const item = {
      order_item_id: itemSeq,
      order_id: orderId,
      product_id: prod.product_id,
      quantity,
      unit_price: prod.unit_price.toFixed(2),
      discount_rate: discountRate.toFixed(2),
      gross_sales: grossSales.toFixed(2),
      net_sales: netSales.toFixed(2),
      cost_amount: costAmount.toFixed(2),
      shipping_cost: shippingCost.toFixed(2),
      profit: profit.toFixed(2)
    };
    orderItems.push(item);

    rawFlatRows.push({
      order_item_id: itemSeq,
      order_id: orderId,
      order_date: formatDate(orderDate),
      ship_date: formatDate(shipDate),
      ship_mode: sm.mode,
      customer_id: cust.customer_id,
      customer_name: cust.customer_name,
      segment: cust.segment,
      region: region.region_name,
      state: cust.state,
      city: cust.city,
      product_id: prod.product_id,
      sku: prod.sku,
      product_name: prod.product_name,
      category: prod.category,
      sub_category: prod.sub_category,
      quantity,
      unit_price: prod.unit_price.toFixed(2),
      discount_rate: discountRate.toFixed(2),
      gross_sales: grossSales.toFixed(2),
      net_sales: netSales.toFixed(2),
      cost_amount: costAmount.toFixed(2),
      shipping_cost: shippingCost.toFixed(2),
      profit: profit.toFixed(2)
    });

    itemSeq++;
  }
  orderSeq++;
}

// Write normalized CSVs
writeCsv('regions.csv', ['region_id', 'region_name', 'region_manager', 'target_margin_pct'], REGIONS);
writeCsv('customers.csv', ['customer_id', 'customer_name', 'segment', 'region_id', 'state', 'city'], customers);
writeCsv(
  'products.csv',
  ['product_id', 'sku', 'product_name', 'category', 'sub_category', 'unit_price', 'unit_cost', 'base_margin_pct'],
  PRODUCTS.map((p) => ({
    product_id: p.product_id,
    sku: p.sku,
    product_name: p.product_name,
    category: p.category,
    sub_category: p.sub_category,
    unit_price: p.unit_price.toFixed(2),
    unit_cost: p.unit_cost.toFixed(2),
    base_margin_pct: round2(((p.unit_price - p.unit_cost) / p.unit_price) * 100).toFixed(2)
  }))
);
writeCsv('orders.csv', ['order_id', 'order_date', 'ship_date', 'ship_mode', 'customer_id', 'region_id', 'state', 'city'], orders);
writeCsv(
  'order_items.csv',
  ['order_item_id', 'order_id', 'product_id', 'quantity', 'unit_price', 'discount_rate', 'gross_sales', 'net_sales', 'cost_amount', 'shipping_cost', 'profit'],
  orderItems
);
writeCsv(
  'retail_orders_raw.csv',
  [
    'order_item_id', 'order_id', 'order_date', 'ship_date', 'ship_mode',
    'customer_id', 'customer_name', 'segment', 'region', 'state', 'city',
    'product_id', 'sku', 'product_name', 'category', 'sub_category',
    'quantity', 'unit_price', 'discount_rate', 'gross_sales', 'net_sales',
    'cost_amount', 'shipping_cost', 'profit'
  ],
  rawFlatRows
);

console.log(`Generated ${orders.length} orders and ${orderItems.length} order_items across ${customers.length} customers and ${PRODUCTS.length} products.`);
