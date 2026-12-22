# Banking System — Frontend

Angular 22 frontend for the **Banking System with Fraud Detection** microservices
(`../Banking-System-With-Fraud-Detection-Java-Microservices`). It covers every endpoint the API gateway
exposes to people: accounts, transfers with the fraud-check saga and OTP verification, Razorpay
payments, and the admin audit trail.

## Run it

```bash
npm install
npm start            # http://localhost:3000, against the real backend (start it first, see below)
npm run start:demo   # http://localhost:3000, against the in-browser mock backend, nothing else needed
```

Port 3000 is one of the redirect URIs of the `banking-app` client in `keycloak/banking-realm.json`.

### Demo mode

`npm run start:demo` (and the Vercel deployment) runs against a **mock backend** that follows the same
rules as the services. Sign in as a demo user:

| User  | Role     | What to try                                                            |
| ----- | -------- | ---------------------------------------------------------------------- |
| Alice | CUSTOMER | Send €9,000 from savings: the fraud check flags it and asks for an OTP |
| Bob   | CUSTOMER | Receives Alice's transfers                                             |
| Admin | ADMIN    | Audit trail, account lookup, blocking an account                       |

OTP emails show up under **Inbox** in the top bar. **Reset** puts the demo data back to its starting state.

## Connect to the real backend

1. Start the [backend](https://github.com/Zineb06/Banking-System-With-Fraud-Detection-Java-Microservices)
   (see its README, "Getting started"): gateway on `:8080`, Keycloak on `:8180`, Mailpit on `:8025`.
2. `npm start` (uses `src/environments/environment.backend.ts`), then open `http://localhost:3000`.
3. Sign in as `alice@example.com` (customer) or `admin@banking.local` (admin), with the passwords set in the
   backend's `.env`, or create an account from the sign-in page. OTP emails arrive in Mailpit,
   `http://localhost:8025`.

Calls to `/api/**` are forwarded to the gateway by `proxy.conf.json`, so the browser stays on one origin.
The gateway also allows CORS from the origins in its `CORS_ALLOWED_ORIGINS` setting (default
`http://localhost:3000` and `http://localhost:5173`), which is what a frontend on another domain needs:
set `apiGatewayUrl` to the gateway's public URL, and add the frontend's URL to `CORS_ALLOWED_ORIGINS` and to
the `banking-app` client in Keycloak (redirect URIs and web origins).

Sign-in uses Keycloak. The app's sign-in form sends the email and password to Keycloak's token endpoint
(password grant, "Direct access grants" on the public `banking-app` client); **Create an account** opens
Keycloak's registration page with the authorization code flow and PKCE (S256). Tokens are kept in
`sessionStorage` and refreshed 30 s before they expire.

## Structure

```
src/app
├── core/                    singletons, no UI of their own
│   ├── api/                 one service per microservice, 1:1 with its controller
│   ├── auth/                OIDC + PKCE, AuthService, guards, token interceptor
│   ├── http/                ApiError (one error shape for the whole app), error interceptor
│   ├── layout/              shell (sidebar, top bar), navigation config, page titles
│   ├── mock/                mock backend: interceptor + in-memory copy of the services' rules
│   ├── models/              TypeScript mirrors of the backend DTOs and enums
│   ├── services/            toasts, Razorpay Checkout
│   └── state/               shared signal stores (my accounts, my transfers, payment orders)
├── shared/
│   ├── components/          reusable UI: panel, modal, form-field, status-badge, saga-timeline, …
│   ├── pipes/               money (EUR), accountNumber, enumLabel, shortId
│   └── utils/               validators, validation messages, status colours
└── features/                one folder per page, all lazy-loaded
    ├── auth/                login, OIDC callback
    ├── dashboard/           customer home
    ├── accounts/            list, open account, account detail (owner or admin)
    ├── transfers/           send money, live saga status, OTP
    ├── transactions/        history with filters, transfer detail
    ├── payments/            Razorpay orders
    ├── admin/               overview, account lookup
    ├── audit/               audit trail search
    └── errors/              403 / 404
```

Conventions: standalone components, signals and `input()`/`output()`, `OnPush` everywhere, reactive forms,
`rxResource` for reads, strict TypeScript and strict templates. Global design tokens and base classes
(`.btn`, `.input`, `.table`, `.card`, …) live in `src/styles.scss`; components only style what is theirs.

## Endpoint coverage

| Service     | Endpoint                              | Where                                   |
| ----------- | ------------------------------------- | --------------------------------------- |
| account     | `POST /accounts`                      | Accounts → Open account                 |
| account     | `GET /accounts/mine`                  | Dashboard, Accounts, forms              |
| account     | `GET /accounts/{n}`                   | Account detail                          |
| account     | `GET /accounts/{n}/balance`           | Account detail → refresh balance        |
| account     | `PUT /accounts/{n}/block` (admin)     | Account detail → Block account          |
| transaction | `POST /transactions/transfer`         | Send money                              |
| transaction | `GET /transactions/{id}`              | Transfer detail, live status polling    |
| transaction | `GET /transactions/account/{n}`       | Transactions, Dashboard, Account detail |
| transaction | `POST /transactions/{id}/verify?otp=` | OTP dialog                              |
| payment     | `POST /payments/create-order`         | Payments → Razorpay Checkout            |
| audit       | `GET /audit/events` (admin)           | Audit trail, Admin overview, lookup     |

The backend has no "list my payments" or "list all accounts" endpoint: the payments page keeps the
orders created from the browser, and admins find accounts by number or through the audit trail.

## Build

```bash
npm run build        # production build in dist/, uses environment.prod.ts (real backend)
npm run build:demo   # same optimised build, with the in-browser mock backend (environment.demo.ts)
npm run test:ci      # unit tests (Vitest), single run
```

## Deploy on Vercel

`vercel.json` deploys the **demo build**: a public site that runs entirely in the browser, with the demo
users, so no backend or Keycloak is needed.

1. On [vercel.com](https://vercel.com), **Add New… → Project** and import this GitHub repository.
2. Keep the detected settings (they come from `vercel.json`): build `npm run build:demo`, output
   `dist/banking-system-frontend/browser`, Node 24.
3. **Deploy**. Every push to `main` then redeploys, and pull requests get a preview URL.

Or from the command line: `npm i -g vercel`, then `vercel` (preview) or `vercel --prod`.

All paths are rewritten to `index.html`, so deep links such as `/transactions/…` work on reload.
