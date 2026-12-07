# Albarakah Textile — Customer Storefront & Admin Portal

Unified front end for **Albarakah Textile** containing both the **Customer Storefront (`/store/*`)** and the **Protected Admin Portal (`/` and `/catalog`, `/inventory`, `/orders`, `/customers`, `/promotions`, `/staff`)**, built with **Next.js (App Router)**, **TypeScript**, and **Tailwind CSS** in alignment with `albarakah_textile_project_plan.pdf`.

## Customer Storefront Screens (`/store/*`)
- **Home (`/store`)**: Hero & promotional banners, categories, featured/best sellers, new arrivals, and active promo codes.
- **Catalog (`/store/catalog`)**: Category & collection browsing, search, sorting, and filters (size, color, max price, availability).
- **Product Details (`/store/product/[id]`)**: Multi-image gallery, size & color variant selection with stock validation, size guide modal, and add-to-cart.
- **Shopping Cart (`/store/cart`)**: Quantity controls clamped to variant stock, promo code validation, delivery fee calculation, and totals.
- **WhatsApp Checkout (`/store/checkout`)**: Guest checkout collecting customer contact & delivery details, live formatted WhatsApp message preview, and order creation (`New` status) visible immediately in Admin Orders.
- **Order Confirmation (`/store/order-confirmation`)**: Order summary, WhatsApp handoff (`https://wa.me/...`) & copy-message controls, and manual confirmation expectations.
- **Policies & FAQ (`/store/policies`)**: Shipping info, exchange & return policy, privacy notice, and FAQs.

## Admin Portal Screens
- **Dashboard (`/`)**: Gross & net sales, order status breakdown, Average Order Value (AOV), active/low-stock/out-of-stock indicators, sales trend chart, top products (by units & revenue), category breakdown, recent activity, date presets (`Today`, `Last 7 Days`, `Last 30 Days`, `This Month`, `Custom`), and CSV sales export.
- **Catalog (`/catalog`)**: Product list with create, edit, publish, and archive workflows; multi-image upload/URL gallery with primary image selection; size/color variants with per-variant SKU, price override, stock, and threshold; categories & seasonal collections management.
- **Inventory (`/inventory`)**: Variant-level stock tracking, low-stock and out-of-stock alerts, configurable thresholds, movement recording (`Stock Received`, `Manual Adjustment`, `Return`, `Damaged`), full movement history with staff member & timestamp, and CSV export.
- **Orders (`/orders`)**: Search and filter by order number, customer, city, status, and date range; order detail inspection with customer details, variant line items, payment & delivery tracking, internal notes, status history log, allowed status progression (`New -> Pending Confirmation -> Confirmed -> Processing -> Dispatched -> Delivered`, plus `Cancelled` and `Returned` with stock synchronization), print packing slip, and CSV export.
- **Customers (`/customers`)**: Customer directory with repeat buyer detection, purchase frequency, order history, operational notes, and role-based PII masking.
- **Promotions & Store Content (`/promotions`)**: Discount codes CRUD (percentage/fixed, validity dates, usage limits) plus storefront banners, shipping info, return policy, and contact details.
- **Staff & Access (`/staff`)**: Owner-only staff account role/status management and the four-role permission matrix.

## Service Layer & Local SQLite Backend
Both interfaces run against Next.js REST API routes (`src/app/api/*`) connected to a local SQLite database (`./data/albarakah.db` via `better-sqlite3`, configured in `.env.local` / `.env.example`). The schema and initial seed data are created automatically on first request.

### Seeded Staff Logins (Password: `Albarakah@2026`)
- **Owner / Super Admin**: `hamza@albarakahtextile.com`
- **Store Manager**: `sana.manager@albarakahtextile.com`
- **Order Staff**: `kamran.orders@albarakahtextile.com`
- **Analyst / Read-only**: `nadia.analytics@albarakahtextile.com`

## Running Locally
```bash
npm install
npm run dev
```
Open `http://localhost:3000` and use the **Active Role** switcher in the top header to test `Owner / Super Admin`, `Store Manager`, `Order Staff`, and `Analyst / Read-only`.
