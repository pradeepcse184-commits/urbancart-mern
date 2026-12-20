# MERN E-commerce Application

Full-stack e-commerce app (React + Node/Express + MongoDB) with passwordless email-OTP login, colour/size stock management, simulated payments, invoices, email notifications, and an automatic delivery scheduler.

## Project overview

Three independent interfaces in one React app:

| Interface | URL | Notes |
|---|---|---|
| Customer website | `/` | browse, search, filter, wishlist, **side-drawer cart** (no cart page), checkout |
| User dashboard | `/user` | orders, invoices (PDF), wishlist, profile, addresses, GST |
| Admin dashboard | `/admin` | own routing, own dark UI, own login (email + password) |

Customer and admin sessions are stored under **different keys** (`ecom_user_token`, `ecom_admin_token`) and signed with different `role` claims, so both can be logged in at the same time in separate tabs and neither overwrites the other. Admin APIs reject customer tokens (403); every user API filters by `user: req.user._id` (ownership checks).

## Technology used

- **Frontend:** React 18, React Router 6, Vite
- **Backend:** Node.js, Express 4, REST API, Zod validation, Helmet, CORS, express-rate-limit
- **Database:** MongoDB with Mongoose
- **Auth:** email OTP (HMAC-hashed, single use), JWT bearer tokens; admin uses bcrypt password
- **Email:** Nodemailer (any SMTP). With no SMTP configured, emails are printed to the server console
- **Invoices:** PDFKit
- **Background job:** `setInterval` scheduler backed by MongoDB (delivery time stored in `shipment.deliverAt`, so it survives restarts)

## Folder structure

```
server/src
  models/        User, Admin, Product, Order, OtpRequest, misc (Cart, Wishlist, Banner, Setting, Counter)
  services/      otp, orders, inventory, pricing, invoice, email, notifications, scheduler, settings
  routes/        auth, shop, account, admin/{orders,products,manage}
  middleware/    auth (role-separated JWT), error
client/src
  pages/{customer,user,admin}  context/{Auth,Cart,Wishlist,Toast}  components/  styles/
```

## Installation

Requirements: Node 18+, a MongoDB instance (local or Atlas).

```bash
# 1. Backend
cd server
cp .env.example .env        # edit MONGODB_URI, JWT_SECRET, ADMIN_*, SMTP_*
npm install
npm run seed                # optional demo products + banners
npm run dev                 # http://localhost:5000

# 2. Frontend (new terminal)
cd client
cp .env.example .env        # leave VITE_API_URL empty in dev
npm install
npm run dev                 # http://localhost:5173
```

Admin login: `http://localhost:5173/admin/login` with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `server/.env` (account is auto-created on first start).

Customer login: enter any email at `/user/login`. Without SMTP the OTP is printed in the server console.

## Commands

| Command | Where | Purpose |
|---|---|---|
| `npm run dev` | server / client | development |
| `npm start` | server | production server |
| `npm run build` | client | production build into `client/dist` |
| `npm run seed` | server | load demo data |
| `npm test` | server | unit tests (pricing, GST validation) |

## Deployment

The frontend can go to **Vercel or Netlify**. The backend needs a **long-running Node process** (the delivery scheduler is a background job), so host it on Render, Railway, Fly.io or similar, not as a serverless function.

1. **Backend (Render/Railway):** root `server`, build `npm install`, start `npm start`. Set all variables from `server/.env.example`; set `CLIENT_URL` to the frontend URL (comma separated for several) and `PUBLIC_URL` to the backend URL.
2. **Frontend (Vercel/Netlify):** root `client`, build `npm run build`, output `dist`. Set `VITE_API_URL=https://<your-backend-url>`. `vercel.json` / `netlify.toml` already contain the SPA rewrite so `/admin` and `/user` deep links work.
3. Use MongoDB Atlas for `MONGODB_URI` and a real SMTP provider (Gmail app password, Brevo, SES, Resend SMTP...).

## Dependencies

See `server/package.json` and `client/package.json`.

## Key behaviours (mapped to the assessment)

- **Stock per colour + size**, validated on add to cart, quantity increase, opening the cart, checkout and finally on the backend when the order is placed. Deduction is an atomic conditional update, so concurrent orders cannot oversell.
- **Prices/tax/shipping are always recalculated on the backend** from MongoDB; the frontend total is display-only.
- **Payment simulation:** "Payment Success" and "Payment Failed" buttons. Success: order ID, stock deducted, status *On Process*, invoice, emails to customer and admin. Failed: order saved with payment *Failed*, no stock deducted, no invoice, hidden from the user dashboard, emails sent.
- **Failed orders (admin):** approve as Success (stock re-validated and deducted, invoice generated, becomes visible) or Cancel (becomes visible, no invoice). Atomic claim prevents double processing; action history is stored.
- **Idempotent checkout:** a `clientRef` per attempt means double clicks or retries never create duplicate orders. Emails are sent after the order is saved and failures are only logged, so an email error never creates or loses an order.
- **OTP rules:** expiry configurable, resend cooldown (30 s), max 5 sends / 10 min per email, max invalid attempts and lockout duration configurable by admin, all enforced on the backend; OTP is invalidated after use.
- **Delivery automation:** marking *Shipped* stores `deliverAt = now + configured duration`. A scheduler (every 5 s, plus a catch-up run on start) atomically moves due orders to *Delivered* and sends the email exactly once. Dashboards poll every 5 s so the change shows without manual refresh.
- **Sales rules:** only payment-Success, non-cancelled orders count. A failed order later approved counts.

### Interview test: automatic delivery in 2 minutes

Admin → Configuration → duration `2`, unit `Minutes` → Save. Open a successful order → *Mark as Shipped* (tracking ID + link). Keep the admin order page and the user's order page open in two tabs; after about 2 minutes both switch to *Delivered* without refreshing.

### Live stock scenario

Add a product variant with stock 5 to the cart → in admin set that variant's stock to 0 → back on the website open the cart (shows "Out of stock") → *Proceed to checkout* is blocked and the backend also refuses to place the order.

## Assumptions

- Product offer prices are GST-exclusive; GST % is added per product. Shipping charge and free-shipping threshold are admin-configurable (defaults Rs. 50, free above Rs. 1000).
- "Failed orders" in the admin counters means payment status Failed (including ones later cancelled); "Cancelled" counts order status Cancelled.
- Admin can cancel only *On Process* orders (stock is restored); shipped orders are not cancellable.
- Mobile numbers are validated as 10-digit Indian numbers; PIN codes as 6 digits.

## Known limitations

- Uploaded product images are stored on the server's local disk (`server/uploads`). On hosts with ephemeral disks (e.g. Render free tier) they are lost on redeploy. Use image URLs or plug in S3/Cloudinary for production.
- Auth tokens live in `localStorage` (needed to keep admin and customer sessions independent across different frontend/backend domains). `httpOnly` cookies would be stronger if front and back share a domain.
- The scheduler runs inside the API process. With several API instances, the atomic status transition still prevents duplicates, but a dedicated worker would be cleaner.
- Only one invoice template; no refunds flow; no automated test suite beyond pricing unit tests.
- This code was written without being able to run `npm install` in the authoring environment, so only syntax and the pricing unit tests were verified there. Run through the scenarios above locally before submitting.
