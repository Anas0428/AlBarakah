# Albarakah Textile — Storefront, Admin & Manager Portals

Unified Next.js (App Router) + TypeScript + Tailwind CSS application for **Albarakah Textile**, aligned with `albarakah_textile_project_plan.pdf` and ready for Vercel deployment.

## URL Structure & Access
- **Customer Storefront (Public — `/`):**
  - `/` — Home (hero banners, categories, featured & new arrivals, active promos)
  - `/catalog` — Searchable, sortable, and filterable product catalog
  - `/product/[id]` — Multi-image product view, size/color variant selection, size guide, stock validation
  - `/cart` — Shopping cart with promo validation and delivery calculation
  - `/checkout` — Guest WhatsApp checkout (no forced account registration)
  - `/order-confirmation` — Order summary and WhatsApp handoff (`https://wa.me/...`)
  - `/policies` — Delivery, exchange/return, privacy, and FAQ policies
- **Admin Portal (Protected — `/admin`):**
  - `/admin/login` — Credential sign-in
  - `/admin`, `/admin/catalog`, `/admin/inventory`, `/admin/orders`, `/admin/customers`, `/admin/promotions`, `/admin/staff`
- **Manager Portal (Protected — `/manager`):**
  - `/manager/login` — Store Manager / Owner sign-in
  - `/manager`, `/manager/catalog`, `/manager/inventory`, `/manager/orders`, `/manager/customers`, `/manager/promotions`

## Backend & Vercel Deployment
- **PostgreSQL (`DATABASE_URL`)**: When `DATABASE_URL` is configured (e.g., Neon, Vercel Postgres, Supabase), the backend automatically creates all relational tables and seeds initial records.
- **Zero-Config Fallback**: When `DATABASE_URL` is omitted, the backend uses a Vercel-safe `/tmp/albarakah-db.json` (on Vercel) or `./data/albarakah.json` (locally) + memory store with no native binary dependencies.
- **Environment Variables**: See `.env.example` (`AUTH_SECRET`, optional `DATABASE_URL`, optional `ADMIN_SEED_PASSWORD`).

## Running Locally
```bash
npm install
npm run dev
```
Open `http://localhost:3000` for the Customer Storefront, `http://localhost:3000/admin` for Admin, or `http://localhost:3000/manager` for Manager.
