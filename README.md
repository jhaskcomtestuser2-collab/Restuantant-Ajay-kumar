# The Royal Spice Lounge — QR-Based Restaurant Management System

A production-ready single-restaurant QR ordering and management platform built with Next.js, React 19, TypeScript, Tailwind CSS, MongoDB, and Cloudinary.

---

## Key Features & Workflow (Sections 1–28)

### 1. Customer QR Experience (`/t/[token]`)
- **Table Auto-Identification**: Scanning the table's permanent QR code loads the table directly (e.g. `Table 8`).
- **Interactive Digital Menu**:
  - Search by dish name or ingredients in real-time.
  - Veg / Non-Veg badge indicators and filters.
  - Category navigation pills (Starters, Main Course, Breads, Rice, Chinese, Drinks, Desserts).
  - High-resolution dish photography, descriptions, and pricing in INR (₹).
- **Item Detail Popup Modal**:
  - Portion quantity selector.
  - Special instructions for chef ("Less spicy, no onion, extra mint chutney...").
- **Cart & Order Flow**:
  - Live subtotal calculation.
  - **Rule 3 & 4**: First valid order creates the table session; subsequent orders from the same table attach to the same session.
  - **Rule 5**: Customer orders enter the Manager approval queue before being sent to the kitchen.
  - **Order Success Screen**: Shows Order #ORD-XXXX and allows the customer to order more items at any time.
  - **Live Table Status Tracker**: Track order progression from Placed → Accepted → Preparing → Ready to Serve.

### 2. Kitchen Display System (KDS) (`/kitchen`)
- **High-Contrast Dark Interface**: Optimized for kitchen wall displays and tablets.
- **Audio Chime Notification**: Synthesized Web Audio alert whenever a new order is accepted.
- **Visual Order Cards**:
  - Table number and Order number in large bold fonts.
  - Elapsed preparation timer (e.g., `4m ago`, `12m ago`).
  - Item quantities with high-visibility badges (`2x`, `4x`).
  - Prominently highlighted special food notes (`Note: Less spicy`).
- **One-Click Progression**:
  - `[Start Preparing]` → Moves status to `PREPARING`.
  - `[Mark Ready]` → Moves status to `READY`.
  - `[Hand Over / Served]` → Completes the kitchen ticket.

### 3. Admin & Manager Control Suite (`/admin`)
- **Dashboard Overview**:
  - Live metric cards: Active Tables, Available Tables, New Orders, Preparing, Ready, Today's Orders, Today's Sales.
  - **Incoming Customer Orders Queue**: One-click `[Accept & Send to Kitchen]` or `[Reject]`.
  - **Active Table Sessions & Running Bills**: Real-time running bill per dining table.
- **Table & QR Management**:
  - 12 pre-configured tables with seating capacities.
  - Dynamic SVG QR code generator (Zero-external dependency, ISO/IEC 18004 compliant).
  - **Print Standee Tent Card**: Formats a printable tent card for dining tables.
  - Download vector QR code as SVG.
  - Regenerate QR tokens with 1 click.
  - Add, edit, or delete tables.
- **Menu Management**:
  - Add, edit, and reorder menu categories.
  - Add new dishes with photos, pricing, descriptions, and Veg/Non-Veg tags.
  - Instant live availability switch (`In Stock` / `Sold Out`).
- **Billing, Invoicing & Payment Settlement**:
  - View all accepted orders under the active table session.
  - Subtotal, Tax percentage calculation (from Settings), and custom discount input.
  - **Printable Thermal/A4 Invoice**: Formatted receipt with restaurant name, address, phone, GSTIN, invoice number, itemized lines, and grand total.
  - **Rule 7 & 8**: Manager selects payment method (`Cash`, `UPI`, `Card`) and clicks `[Mark as Paid]`. The system automatically records payment, closes the session, and resets the table to `AVAILABLE`.
- **Sales & Performance Reports**:
  - Today's sales, orders count, average order value.
  - Payment method breakdown (Cash vs UPI vs Card distribution).
  - Top-selling food items ranked by volume and revenue.
  - Table-wise sales performance.
- **Restaurant Settings**:
  - Restaurant name, tagline, phone, address, GSTIN, tax percentage, currency, and invoice footer note.

---

## Architecture & The 10 Core Business Rules

| Rule # | Requirement | Implementation |
|---|---|---|
| **Rule 1** | One table can have max 1 active session | Enforced by MongoDB session status queries and indexes |
| **Rule 2** | Scanning QR does NOT create a session | Scanning only loads menu; session is created only upon order placement |
| **Rule 3** | First valid order creates table session | Automatic session `TS-XXXXX` creation in `createCustomerOrder()` |
| **Rule 4** | Additional orders attach to same session | Queries existing open session before creating new orders |
| **Rule 5** | Orders must be approved by Manager first | Customer order starts as `placed`; Kitchen only receives `accepted` orders |
| **Rule 6** | Only accepted orders in final bill | Billing excludes rejected and unapproved orders |
| **Rule 7** | Session closes automatically on payment | `settlePayment()` marks session `paid` and `closed` |
| **Rule 8** | Table becomes available after payment | `settlePayment()` resets table status to `available` |
| **Rule 9** | Previous sessions/orders remain in history | Sessions and orders are permanently archived, never deleted |
| **Rule 10** | Paid orders are never deleted | All invoices, payments, and order items remain queryable |

---

## Quick Start & Local Run

### 1. Install & Run Dev Server
```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 2. Available Routes
- **`/`**: Home Portal & Interactive Table QR Scanner simulator.
- **`/t/[token]`**: Customer digital menu for a specific table (e.g. `/t/tab_token_t8_77b1`).
- **`/kitchen`**: Kitchen Display System (KDS) full-screen dashboard.
- **`/admin`**: Manager & Admin Portal (Dashboard, Orders, Tables, Menu, Billing, Reports, Settings).
- **`/presentation`**: Interactive 12-slide presentation deck with instant PDF export.

### 3. MongoDB and Cloudinary configuration
Create `.env.local` with server-side values:

```env
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/
MONGODB_DB=restaurant_qr
AUTH_SECRET=use-a-long-random-secret
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

MongoDB stores staff accounts, restaurant settings, tables, menu, orders, sessions, invoices, and payments. Cloudinary stores menu images and invoice PDFs. Never commit `.env.local` or expose MongoDB/Cloudinary secrets in client code.

Check the database connection with `npm run db:check`, then restart the dev server (`npm run dev`).
