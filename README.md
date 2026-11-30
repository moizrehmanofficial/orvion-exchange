# Orvion Exchange

A mobile-first exchange web app with a signal-following ("copy trade") system, crypto deposits through NOWPayments, manual withdrawals approved by admins, KYC, referrals with levels, and an admin panel ("Halo").

## Tech stack

| Part | Stack |
|---|---|
| Backend | Node.js 20+, Express 5, TypeScript, Mongoose 9 (MongoDB), ioredis (Redis), BullMQ, Socket.io |
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4, TanStack Query, Zustand |
| Services | NOWPayments (deposits), Cloudflare R2 (KYC images, banners), Brevo SMTP (OTP email), Web Push, Sentry, Binance public market data (with fallbacks) |

## Project structure

```
backend/
  src/
    server.ts            App entry: middleware, routes, Socket.io, jobs
    config/              MongoDB, Redis, Sentry, environment checks
    routes/              URL definitions (auth, wallet, deposit, withdrawal, trade, admin, ...)
    controllers/         Request handlers; controllers/admin/ is the admin panel API
    models/              Mongoose schemas (User, Transaction, Order, Signal, Session, ...)
    middleware/          protect, requireAdmin, requireMainAdmin, rate limiters, uploads, errors
    services/            NOWPayments, deposit crediting, prices, R2, email, push, sockets
    jobs/                BullMQ workers and the one-minute maintenance sweep
    utils/               Fees, OTP, TOTP, JWT, money rounding, search helpers, transactions
    scripts/             seedAdmin and one-off backfill scripts
frontend/
  src/
    app/(auth)/          Login, register, forgot password
    app/(main)/          User app: home, market, trade, assets, profile
    app/(admin)/         Admin panel (Halo theme)
    components/          Shared UI; components/halo/ is the admin shell
    lib/                 API client, socket client, push helpers, error helper
    store/               Zustand stores (auth, admin appearance)
```

## Requirements

- Node.js 20 or newer
- MongoDB **replica set** (MongoDB Atlas works out of the box). Deposits, transfers and withdrawals use transactions, which do not work on a standalone MongoDB.
- Redis (rate limits, OTPs, price cache, job queues). Upstash works; watch its command quota because BullMQ polls Redis.

## Local setup

```bash
# 1. Backend
cd backend
npm install
cp .env.example .env        # then fill in every value
npm run seed:admin          # creates the first Main Admin from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev                 # http://localhost:5000

# 2. Frontend (second terminal)
cd frontend
npm install
cp .env.example .env.local
npm run dev                 # http://localhost:3000
```

On Windows PowerShell use `copy .env.example .env` instead of `cp`.

For local deposits, NOWPayments must reach your machine: run a tunnel (for example ngrok) and put its HTTPS URL in `NOWPAYMENTS_IPN_CALLBACK_URL`.

## Scripts

| Folder | Command | What it does |
|---|---|---|
| backend | `npm run dev` | Start the API with auto-reload |
| backend | `npm run build` / `npm start` | Compile to `dist/` and run it (production) |
| backend | `npm run seed:admin` | Create the first Main Admin (dev) |
| backend | `npm run seed:admin:prod` | Same, from the compiled build |
| backend | `npm test` | Unit tests (Jest) |
| frontend | `npm run dev` | Start Next.js in development |
| frontend | `npm run build` / `npm start` | Production build and server |
| frontend | `npm run lint` | ESLint |

## Roles

- **User**: deposits, transfers between Funding and Trading wallets, follows signals, withdraws.
- **Sub Admin (manager)**: users list, withdrawals, KYC review, signals, dashboard. Main Admin accounts and deposit data are hidden from them.
- **Main Admin**: everything, including deposits, balances, salary, banners, levels, admins and revenue. Main-admin-only routes return 404 to sub admins.

## Main flows

- **Deposit**: NOWPayments address valid for 60 minutes. The signed webhook (HMAC-SHA512) credits the Funding wallet through `creditDeposit`, which webhook, status polling and admin approval all share, so a deposit is never credited twice. Underpaid deposits (more than 2% short) go to the Main Admin for review.
- **Transfer**: Funding → Trading is free and adds to the pending volume. Trading → Funding costs 25% while pending volume remains; signal profits reduce the pending volume.
- **Signals**: an admin publishes a signal; a user follows it once. Margin is 1% of the trading balance and the profit is 68% of the margin, credited by a BullMQ job when the duration ends (the maintenance sweep catches missed jobs).
- **Withdrawal**: needs approved Basic and Advance KYC, a funding password, a bound address (24-hour cooldown after binding) and, if enabled, a 2FA code. The amount is deducted immediately; an admin sends the crypto manually and then approves. Rejection refunds the user. Withdrawals pause for 24 hours after a password reset or a funding password change.

## Security notes

- Access token (15 min) in memory, refresh token (30 days) in an httpOnly cookie, one session per user.
- Every request re-checks that the user still exists and is not banned; banning or demoting a user also closes their live socket.
- 2FA (TOTP) codes cannot be reused, and are required for withdrawals when 2FA is on.
- Rate limits are stored in Redis, per account and per network.
- In production (`NODE_ENV=production`) the server refuses to start with weak or placeholder JWT secrets, or with localhost/ngrok URLs.

## Deployment checklist

- Generate new values for every secret (JWT, R2, Brevo, NOWPayments, VAPID). Never reuse development keys.
- Set `NODE_ENV=production`, `FRONTEND_URL` and the public `NOWPAYMENTS_IPN_CALLBACK_URL`.
- Use a paid MongoDB tier (free Atlas clusters pause after inactivity and have no backups).
- Verify the `EMAIL_FROM` domain in Brevo so OTP emails do not land in spam.
- Run the seed script once with a strong `ADMIN_PASSWORD`, then change it from the app and enable 2FA.
- Behind Cloudflare plus a hosting proxy, check `app.set("trust proxy", ...)` in `server.ts` so rate limits see the real client IP.
