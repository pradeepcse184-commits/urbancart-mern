# API documentation

Base URL: `/api`. JSON in/out. Protected routes need `Authorization: Bearer <token>`.
Errors: `{ "message": "...", "details": [...] }` with 400 (validation), 401, 403, 404, 409 (stock/state conflict), 429 (rate/lockout), 5xx.

## Customer auth
| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/request-otp` | `{email}` | sends OTP; 30 s resend cooldown, 5 sends / 10 min, lockout aware |
| POST | `/auth/verify-otp` | `{email, otp}` | returns `{token, user}`; counts invalid attempts, locks after limit |
| GET | `/auth/me` | | user token |

## Public shop
| Method | Path | Notes |
|---|---|---|
| GET | `/products` | query: `search, category, color, size, minPrice, maxPrice, sort(latest\|price_asc\|price_desc), featured=1, offers=1, page, limit`. Active products only |
| GET | `/products/meta` | categories, colours, sizes, price range |
| GET | `/products/:id` | |
| GET | `/banners` | |
| POST | `/cart/validate` | `{items:[{productId,color,size,qty}]}` -> current price/stock per line + issues |

## Customer (user token; every query is scoped to the logged-in user)
| Method | Path | Notes |
|---|---|---|
| GET/PUT | `/cart` | persisted cart |
| GET | `/wishlist` | `{items, ids}` |
| POST/DELETE | `/wishlist/:productId` | |
| GET/PUT | `/user/profile` | name, mobile, billing/shipping address, GST (GSTIN validated) |
| POST | `/checkout/validate` | backend-calculated lines, subtotal, tax, shipping, total + stock issues |
| POST | `/orders` | `{items, customer, sameAddress, shippingAddress, billingAddress?, gst?, payment:'success'\|'failed', clientRef}` |
| GET | `/user/dashboard` | counts + recent orders |
| GET | `/user/orders` | only visible orders (failed ones hidden until admin acts) |
| GET | `/user/orders/:orderId` | |
| GET | `/user/orders/:orderId/invoice` | PDF; only paid, non-cancelled orders (403 otherwise) |

## Admin auth
| POST | `/admin/auth/login` | `{email, password}` -> `{token, admin}` |
| GET | `/admin/auth/me` | |

## Admin (admin token only; customer tokens get 403)
| Method | Path | Notes |
|---|---|---|
| GET | `/admin/dashboard` | counters + total sales |
| GET | `/admin/orders` | filters `q, paymentStatus, orderStatus, from, to, page` |
| GET | `/admin/orders/:orderId` | includes action history |
| PATCH | `/admin/orders/:orderId/status` | `{status:'Shipped', trackingId, trackingLink}` or `{status:'Cancelled'}` |
| POST | `/admin/orders/:orderId/resolve` | `{action:'success'\|'cancel'}` for failed-payment orders |
| GET/POST | `/admin/products` | list (search, status, category, sort) / create |
| GET/PUT/DELETE | `/admin/products/:id` | delete deactivates when the product has orders |
| POST | `/admin/products/upload` | multipart `images` (max 6, 3 MB each) |
| GET | `/admin/users`, `/admin/users/:id` | with order stats; detail includes orders + wishlist |
| PATCH | `/admin/users/:id/status` | `{status:'Active'\|'Inactive'}` |
| GET | `/admin/reports` | summary, product-wise, date-wise, monthly |
| GET/PUT | `/admin/settings` | max OTP attempts, lockout, OTP expiry, auto-delivery duration + unit, shipping |
| CRUD | `/admin/banners` | |

## Order data model (summary)
`paymentStatus` (Success/Failed) and `orderStatus` (Pending/On Process/Shipped/Delivered/Cancelled) are separate fields. `visibleToUser` controls dashboard visibility. `shipment.deliverAt` drives the scheduler. `history[]` records admin/system actions.
