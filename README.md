# KU Mart API

Node.js + Express + MongoDB (Mongoose). REST API under `/api/v1`, shared by the customer site,
seller dashboard, admin dashboard and the future mobile app.

## Run it

```bash
npm install
cp .env.example .env        # then edit secrets and MONGODB_URI
npm run seed                # creates KU, categories and the first super admin
npm run dev                 # http://localhost:5000/api/v1/health
npm test                    # needs a MongoDB reachable at MONGODB_TEST_URI (default mongodb://127.0.0.1:27017/kumart_test)
```

In development no email server is needed: verification and reset codes are printed in the terminal
(and returned as `devCode` while `EXPOSE_DEV_CODES=true`). Set `SMTP_*` for real email.

## Response format (every endpoint)

```json
{ "success": true,  "message": "…", "data": { } }
{ "success": false, "message": "…", "errorCode": "…", "errors": [{ "field": "email", "message": "…" }] }
```

## Part 1: Auth and users

| Method | Path | Notes |
|---|---|---|
| POST | /auth/register | fullName, email (university domain), phone, password. Sends a 6-digit code. Role is always `buyer`. |
| POST | /auth/verify | `{ email, code }` |
| POST | /auth/resend-verification | `{ email }`, 60s cooldown, same answer for unknown emails |
| POST | /auth/login | `{ email, password }` returns user, accessToken (15m), refreshToken (30d) |
| POST | /auth/refresh | `{ refreshToken }` rotates the token; re-using an old one revokes the session |
| POST | /auth/logout, /auth/logout-all | revoke one / all sessions |
| POST | /auth/forgot-password, /auth/reset-password | emailed code; reset signs out everywhere |
| POST | /auth/change-password | needs current password |
| GET/PATCH | /users/me | only profile fields are editable (never role/status/email) |

Error codes: `EMAIL_NOT_VERIFIED`, `EMAIL_EXISTS`, `PHONE_EXISTS`, `INVALID_EMAIL_DOMAIN`, `INVALID_CREDENTIALS`,
`ACCOUNT_LOCKED`, `ACCOUNT_SUSPENDED`, `INVALID_CODE`, `CODE_EXPIRED`, `TOO_MANY_ATTEMPTS`, `OTP_COOLDOWN`,
`TOKEN_EXPIRED`, `INVALID_TOKEN`, `INVALID_REFRESH_TOKEN`, `VALIDATION_ERROR`, `RATE_LIMITED`.

## Security built in

bcrypt passwords, hashed OTPs and refresh tokens, refresh rotation with reuse detection, login lockout,
rate limits, helmet, CORS allow-list, request validation that strips unknown fields (no role or price smuggling),
suspensions that apply instantly, generic errors that don't reveal which emails exist, append-only audit log.

## Build plan

1. Foundation + auth + users (done)
2. Catalog: stores, products, categories, seller applications, image upload
3. Cart, wishlist, orders (multi-seller), delivery OTP
4. Payments (M-Pesa STK + webhook), refunds, disputes, payouts
5. Reviews, messages, notifications, reports
6. Admin + seller dashboards, analytics
