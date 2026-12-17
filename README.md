# LA VER'nO — Store

Frontend: **Next.js 14** (`/src`) · Backend: **Node.js + Express** (`/backend`) · Database: **MySQL 8**

The database follows the project ERD exactly (16 tables):
CUSTOMER, ADDRESS, CATEGORY, PRODUCT, REVIEW, CART, CART_ITEM, ORDERS, ORDER_ITEM,
PAYMENT, SHIPMENT, CARRIER, WAREHOUSE, INVENTORY, SUPPLIER, PRODUCT_SUPPLIER.
See `backend/db/schema.sql`. Sample data is in `backend/db/seed.sql`.

## Run it

### 1. MySQL

Either use Docker:

```powershell
docker compose up -d
```

…or use your own MySQL 8 (XAMPP / MySQL Installer) and put its login in `backend/.env`.

### 2. Backend (port 5000)

```powershell
cd backend
copy .env.example .env      # edit DB_USER / DB_PASSWORD if needed
npm install
npm run setup               # recreates all tables + demo data (drops existing tables!)
npm start
```

| Command | What it does |
|---------|--------------|
| `npm run db:init` | Tables + master data only (products, stock, suppliers, customers) |
| `npm run db:demo` | Plays 14 orders through the real API: coupons, all payment methods, shipping, delivery, cancellations, reviews, 2 open carts. Checks every order total and stock movement as it goes |
| `npm run setup` | `db:init` + `db:demo` |
| `npm run verify` | 47 checks that Orders, Accounts, Shipping, Inventory, Finance, Reports, Customers and Reviews all agree, plus a live checkout → ship → deliver → cancel test |

The verify script's live test uses a "QA Tester" customer and always ends by cancelling its order, so it doesn't change stock or sales.

The inventory check compares stock with the opening stock in `seed.sql` minus units sold. If you change stock by hand on the Inventory page, that check reports it (that's expected).

### 3. Frontend (port 3000)

```powershell
npm install
npm run dev
```

Open http://localhost:3000 — admin panel at http://localhost:3000/admin.

Demo customer: sign in with `jahangir.tareen@estate.pk`. Coupon codes: `PRIVILEGE10`, `SALON15`.

## How the workflow maps to the tables

| Step | Tables |
|------|--------|
| Register / sign in (by email — the ERD has no password column) | CUSTOMER |
| Save delivery addresses | ADDRESS |
| Browse by category, read & write reviews | CATEGORY, PRODUCT, REVIEW |
| Add to bag, notes, coupon | CART (one active cart per customer), CART_ITEM, CART.CART_COUPON |
| Checkout | ORDERS + ORDER_ITEM (price & discount per line) + PAYMENT; stock is taken out of INVENTORY; the cart becomes `ordered` |
| Ship / deliver (admin) | SHIPMENT + CARRIER → order becomes Shipped / Delivered, COD payment becomes Completed |
| Cancel (admin) | stock goes back to INVENTORY, payment becomes Refunded/Failed |
| Stock & purchasing (admin) | WAREHOUSE, INVENTORY, SUPPLIER, PRODUCT_SUPPLIER |

Product stock shown in the store = `SUM(INVENTORY.INV_QTY)` for that product.

Product photos are not in the database (the ERD has no image column); the frontend maps
each `PROD_SKU` to a picture in `public/images` (`src/lib/media.ts`). Products without their
own photo reuse a photo of the same kind, picked from the SKU prefix (LV-WAT, LV-PRF, LV-TIE, LV-CUF).

Finance (admin → Finance & Accounts): net sales = order totals of non-cancelled orders;
COGS = units sold × preferred supplier cost (cheapest supplier if none is preferred);
collected + receivable = net sales. Cancelling an order puts stock back and records a refund.

## Data entry rules

Every field anyone can type into is checked three times: in the form (message under the field),
in the API (`backend/src/validate.js`, returns 400 with a message per field), and in MySQL
(named `CHECK` / `UNIQUE` constraints in `schema.sql`). The form rules (`src/lib/validation.ts`)
are a copy of the API rules.

| Data | Rule |
|------|------|
| Person names (customer, supplier contact, warehouse manager) | Letters, spaces, `'` `-` `.` only — no numbers; 2+ characters; first letters capitalised automatically |
| Email | `name@domain.tld`, stored lower-case; unique per customer |
| Customer mobile | Pakistani mobile (`0300 1234567`, `+92 300 1234567`, `0300-1234567` …), stored as `+92 3XX XXX XXXX` |
| Business phones | Digits, spaces, `+ ( ) -`, 10–15 digits |
| Address | Street needs letters; city from the delivery list; province filled in from the city; postal code exactly 5 digits |
| Category | Name letters only (no numbers), unique; slug `lower-case-with-dashes`; description 10+ characters |
| Product | SKU `LV-WAT-001` format, unique; name unique; price > 0 with max 2 decimals; description 10+ characters |
| Stock | Whole numbers ≥ 0; a warehouse never holds more than its capacity; bins like `A-01` |
| Supplier terms | Cost > 0 and below the selling price; lead time 0–365 days; minimum order ≥ 1 |
| Reviews | 1–5 stars, title required, one review per customer per product |
| Free text (notes, descriptions, reviews) | Must contain words; `<` `>` (HTML) refused |
| Order flow | Status follows payment and shipment (only Cancel is manual); payments only move Pending → Completed/Failed; shipments only move forward; bank transfer and card orders must be paid before shipping; orders ship only to Shipping addresses |
| Order lines | The database itself enforces `line total = qty × unit price − discount` |

`npm run verify` includes ~90 validation tests: bad input at every entry point must be refused
and leave no data behind, messy-but-valid input must be stored cleanly, and direct SQL inserts
of bad rows must be refused by the database.

## API overview (`/api`)

- `GET/POST/PUT/DELETE /categories`, `/products`, `/warehouses`, `/suppliers`, `/carriers`
- `GET/POST /products/:id/reviews`, `GET /reviews`, `DELETE /reviews/:id`
- `POST /customers` (register), `POST /customers/login`, `GET/PUT /customers/:id`
- `GET/POST /customers/:id/addresses`, `DELETE /addresses/:id`
- `GET /customers/:id/cart`, `POST /customers/:id/cart/items`, `PUT|DELETE /customers/:id/cart/items/:productId`, `PUT /customers/:id/cart/coupon`
- `POST /orders` (checkout), `GET /orders`, `GET /orders/:id`, `PUT /orders/:id/status`, `GET /customers/:id/orders`
- `PUT /payments/:orderId`
- `GET/POST /shipments`, `PUT /shipments/:id`
- `GET/POST /inventory`, `PUT|DELETE /inventory/:warehouseId/:productId`
- `GET/POST /product-suppliers`, `DELETE /product-suppliers/:productId/:supplierId`
- `GET /reports/summary`
