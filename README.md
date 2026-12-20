# FoodBridge 🍽️

**Surplus Food Rescue & NGO Distribution Platform — A MERN-Stack Web Application**

FoodBridge connects food **donors** (restaurants, hotels, hostels, caterers, schools and event
organisers) with **verified NGOs / community kitchens** so that time-sensitive surplus food is
rescued and redistributed instead of being wasted. It replaces ad-hoc phone calls and WhatsApp
coordination with a single real-time platform for listing, claiming, and tracking surplus food
pickups.

---

## Table of Contents

1. [Overview & Problem Statement](#1-overview--problem-statement)
2. [Objectives & Proposed Solution](#2-objectives--proposed-solution)
3. [Features & Functionality](#3-features--functionality)
4. [User Roles & Capabilities](#4-user-roles--capabilities)
5. [Technology Stack](#5-technology-stack)
6. [Application Architecture](#6-application-architecture)
7. [Project Directory Structure](#7-project-directory-structure)
8. [Database Overview](#8-database-overview)
9. [Installation Prerequisites](#9-installation-prerequisites)
10. [Clone & Installation](#10-clone--installation)
11. [Environment Variable Configuration](#11-environment-variable-configuration)
12. [Running the Backend](#12-running-the-backend)
13. [Running the Frontend](#13-running-the-frontend)
14. [API Configuration & Integration Overview](#14-api-configuration--integration-overview)
15. [Screenshots](#15-screenshots)
16. [Live Deployment & Demonstration Video](#16-live-deployment--demonstration-video)
17. [AI-Assisted Development Experience](#17-ai-assisted-development-experience)
18. [AI Development Experience: Code0](#18-ai-development-experience-code0)
19. [Future Improvements](#19-future-improvements)
20. [License](#20-license)

---

## 1. Overview & Problem Statement

**The problem.** India discards an enormous quantity of edible food every day from restaurants,
banquet halls, hostels, corporate canteens and weddings, while nearby shelters and community
kitchens go without reliable supply. The core issue is not scarcity — it is the **last-mile
coordination gap**:

- Surplus food is **time-sensitive** — prepared meals stay safe for only a few hours.
- Donors have **no standard way** to advertise what is available right now.
- NGOs have **no real-time visibility** into nearby pickups, deadlines or storage requirements.
- Coordination happens over scattered phone calls, so food spoils before it is claimed.

**The product.** FoodBridge is a full-stack MERN application that turns this into a structured,
role-based workflow: donors publish surplus food with quantity, food type, preparation time,
collection deadline and pickup location; verified NGOs browse live availability, filter by food
type/location/distance, and submit pickup requests; donors accept or reject requests (accepting
one automatically reserves the donation); and both parties confirm pickup through to completion.
Administrators verify NGO accounts and moderate safety reports.

---

## 2. Objectives & Proposed Solution

| # | Objective | How FoodBridge achieves it |
| --- | --- | --- |
| 1 | Give donors a fast way to advertise surplus food | One-click "Donate Surplus Food" form with quantity, unit, category, food type, prep/collect deadlines, pickup address and optional GPS auto-fill |
| 2 | Give NGOs real-time visibility of nearby food | Public "Live Available Donations" feed + authenticated NGO hub with text search, food-type filter and GPS/`distanceKm` sorting |
| 3 | Prevent double-booking of a single donation | Reservation request/accept state machine — accepting one request automatically rejects all competing pending requests |
| 4 | Enforce food-safety time windows | Automatic `AVAILABLE → EXPIRED` transition once the collection deadline passes; validation prevents creating already-expired listings |
| 5 | Ensure only trustworthy organisations distribute food | Admin verification queue for NGO accounts/organisations (`pending → verified / rejected`) |
| 6 | Provide accountability & moderation | Safety/moderation `Report` model with admin resolve/dismiss workflow |
| 7 | Secure the platform | JWT auth, `bcrypt` password hashing, request validation (Zod), `helmet`, CORS allow-list, rate limiting and NoSQL-injection sanitisation |

---

## 3. Features & Functionality

### Authentication & Account Management
- JWT-based registration and login for `donor`, `ngo` and `admin` roles.
- Passwords hashed with `bcrypt` (`BCRYPT_SALT_ROUNDS` configurable, default 10).
- Password **reset via email** (Nodemailer + SMTP) with a SHA-256-hashed, 15-minute single-use token; in non-production environments a fallback reset link is returned when SMTP is not configured.
- Profile update and change-password endpoints.
- Strong client-side password policy (≥ 8 chars, upper, lower, digit, special) with live rule checklist, and an Indian mobile-number format check.

### Surplus Food Lifecycle
- Full donation state machine:
  `AVAILABLE → RESERVED → PICKUP_CONFIRMED → COMPLETED`, plus automatic `EXPIRED` and manual `CANCELLED`.
- Rich donation fields: title, description, category (`vegetarian`, `non-vegetarian`, `bakery`, `dairy`, `produce`, `cooked-meal`, `other`), quantity + unit, `foodType` (veg/non-veg), preparation time, collection deadline, pickup address, storage/packaging info and GeoJSON `location` (`[lng, lat]`).
- Donor-scoped views ("My Food Donations") with cancellation support.

### Reservation & Pickup Coordination
- NGOs request a pickup (optionally with a partial quantity and ETA/notes) on any `AVAILABLE` donation.
- Duplicate active-request guard per NGO per donation.
- Donor accepts or rejects a request; **accepting** flips the donation to `RESERVED`, records `reservedBy`, and auto-rejects competing pending requests.
- Both parties can confirm pickup (`PICKUP_CONFIRMED`) and complete the handover (`COMPLETED`); requesters can withdraw a pending request.

### Discovery & Geospatial
- Public landing page "Live Available Donations" feed with search (title/description/address) and veg/non-veg filter.
- NGO hub with GPS-based **nearest-first** sorting using a Haversine `distanceKm` calculation.
- **"Find Nearby NGOs & Shelters"** for donors: live discovery via the **Google Maps Places API** when a key is supplied, with a **free OpenStreetMap (Overpass + Nominatim)** fallback so it works with zero paid keys.
- Server-side geocoding (Google Geocoding or Nominatim) for city/address → coordinates.

### Admin Console
- Platform KPIs: total users, pending NGOs, total donations, available/completed donations, total reservations, pending reports.
- User & NGO verification queue with one-click **Verify / Reject**.
- Safety & moderation report resolution (`PENDING → RESOLVED / DISMISSED`).
- Recent donations monitor.

### Security & Quality
- Zod schema validation on **every** mutating API route (backend) and on key forms (frontend).
- `helmet` security headers, CORS origin allow-list, `express-rate-limit` (100 req / 15 min on `/api/`), and `express-mongo-sanitize` for NoSQL-injection protection.
- Centralised error handling via `AppError` + `asyncHandler`.
- Backend integration test suite with Jest + Supertest against a real MongoDB instance.

---

## 4. User Roles & Capabilities

| Role | Who it is | Capabilities |
| --- | --- | --- |
| **Donor** | Restaurant, hotel, hostel, caterer, school or event host with surplus food | Register/login, publish surplus food listings, view/manage their own listings, cancel listings, view incoming pickup requests, accept/reject requests, confirm & complete pickups, discover nearby NGOs/shelters |
| **NGO / Volunteer** | Registered NGO, trust, shelter or community kitchen | Register/login, browse & filter live `AVAILABLE` food, sort by GPS distance, submit pickup requests with notes/ETA, withdraw pending requests, confirm collected, complete rescues, submit organisation registration details for verification |
| **Admin** | Platform operator | Everything above plus: view platform KPIs, view all users & organisations, verify/reject NGO verification requests, view all reports and resolve/dismiss them, monitor recent donations |

> New **donor** organisations are auto-marked `verified`. New **NGO** accounts and organisations start as `pending` and must be approved by an admin before their verification badge is granted (they can still browse and request pickups meanwhile).

---

## 5. Technology Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 18, Vite 5, React Router v6, Axios, Tailwind CSS 3, Lucide React icons, Zod (client-side validation), React Hook Form |
| **Backend** | Node.js, Express 4, JSON Web Tokens (`jsonwebtoken`), `bcrypt`, Zod validators, Nodemailer (SMTP email) |
| **Database** | MongoDB with Mongoose 8 (schemas, references, validation, compound & `2dsphere` geospatial indexes) |
| **Security** | `helmet`, `cors` allow-list, `express-rate-limit`, `express-mongo-sanitize` |
| **Testing** | Jest + Supertest (backend API integration tests), Vitest + Testing Library (frontend, configured) |
| **External Services** | Google Maps Places/Geocoding API (optional), OpenStreetMap Nominatim + Overpass API (free fallback), SMTP (e.g. Gmail App Password) for password-reset email |

---

## 6. Application Architecture

FoodBridge follows a classic **three-tier MERN** architecture with a clear client/server split.

```text
┌──────────────────────────────────────────────────────────────────────┐
│                         CLIENT (React + Vite)                         │
│  LandingPage · LoginPage · RegisterPage · DonorDashboard              │
│  NgoDashboard · AdminDashboard · DonationDetails · Password Reset     │
│                                                                        │
│  AuthContext (JWT in localStorage)  ─►  Axios instance (services/api) │
└───────────────────────────────┬──────────────────────────────────────┘
                                 │  HTTP  /api/v1/*  (JSON, Bearer token)
                                 ▼
┌──────────────────────────────────────────────────────────────────────┐
│                    SERVER (Express REST API)                          │
│  app.js  ─ helmet · cors · rate-limit · mongo-sanitize · JSON body     │
│                                                                        │
│  routes/*.routes.js  ─►  middleware (protect · authorize · validate)  │
│                       ─►  controllers/*.controller.js                 │
│                       ─►  models/*.js (Mongoose)                       │
│                                                                        │
│  server.js ─ connects to MongoDB and starts the HTTP listener          │
└───────────────────────────────┬──────────────────────────────────────┘
                                 │  Mongoose ODM
                                 ▼
┌──────────────────────────────────────────────────────────────────────┐
│                          DATA (MongoDB)                               │
│  users · organizations · donations · reservations · reports           │
└──────────────────────────────────────────────────────────────────────┘
```

**Request flow example — an NGO claims a pickup:**

1. Frontend calls `POST /api/v1/reservations` with the Axios `Authorization: Bearer <jwt>` header.
2. Express runs `protect` (JWT verify → load user), then `authorize('ngo')`, then `validate(createReservationSchema)`.
3. `reservation.controller.js` verifies the donation is `AVAILABLE` and unexpired, checks for a duplicate active request, creates the `Reservation`, and pushes its id onto `donation.reservationRequests`.
4. The donor later calls `PATCH /api/v1/reservations/:id/respond`; accepting sets the reservation to `ACCEPTED`, the donation to `RESERVED`, and rejects all other pending requests.
5. The React `AuthContext` + Axios interceptor attach the token on every request and surface API error messages to the UI.

---

## 7. Project Directory Structure

```text
FOODBRIDGE/
├── README.md
├── .gitignore
├── docs/
│   └── screenshots/                 # Genuine application screenshots (see its README)
│
├── backend/
│   ├── package.json                 # Scripts: start, dev, test, test:coverage, seed
│   ├── .env.example                 # Backend env template (placeholders only)
│   ├── tests/
│   │   └── api.test.js              # Jest + Supertest integration suite
│   └── src/
│       ├── app.js                   # Express app: security middleware, routes, error handler
│       ├── server.js                # MongoDB connection + HTTP server bootstrap
│       ├── seed.js                  # Demo data seeder (NGOs, donations, users)
│       ├── controllers/             # auth, user, organization, donation, reservation, report
│       ├── middleware/              # auth.middleware (protect/authorize/optionalProtect), validate
│       ├── models/                  # User, Organization, Donation, Reservation, Report
│       ├── routes/                  # /api/v1/* Express routers
│       ├── utils/                   # AppError, asyncHandler, mailer (Nodemailer)
│       └── validators/              # Zod request schemas per resource
│
└── frontend/
    ├── package.json                 # Scripts: dev, build, preview, test
    ├── .env.example                 # Frontend env template (VITE_API_URL)
    ├── vite.config.js               # Dev server (5173) + /api → :5000 proxy
    ├── tailwind.config.js
    ├── index.html
    ├── public/images/               # Hero imagery
    └── src/
        ├── App.jsx                  # Router + route guards (ProtectedRoute)
        ├── main.jsx
        ├── index.css                # Tailwind layers + custom animations
        ├── components/              # DashboardShell, ProtectedRoute, StatusBadge
        ├── context/                 # AuthContext (JWT + user), UserContext
        ├── layouts/                 # PublicLayout, DonorLayout, NgoLayout, AdminLayout
        ├── pages/                   # Landing, Login, Register, Donor/NGO/Admin dashboards,
        │                            # DonationDetails, Forgot/Reset password, NotFound
        └── services/
            └── api.js               # Axios client + typed API modules
```

---

## 8. Database Overview

FoodBridge uses **MongoDB** with **Mongoose**. Five collections model the domain:

| Collection | Key fields | Notes |
| --- | --- | --- |
| **users** | `name`, `email` (unique), `passwordHash` (select:false), `memberId` (auto `DON-/VOL-/ADM-`), `role` (`donor`/`ngo`/`admin`), `phone`, `organization` → Organization, `verificationStatus`, `profile`, `resetPasswordToken/Expires` | Indexes: unique `email`, `role`. `memberId` auto-generated on save. |
| **organizations** | `name`, `type` (`donor`/`ngo`), `registrationNumber`, `address`, `contactInfo`, `location` (GeoJSON), `verificationStatus`, `verifiedBy/At`, `isActive` | Indexes: `2dsphere(location)`, `(type, verificationStatus)`. |
| **donations** | `donor` → User, `title`, `description`, `category`, `quantity`, `unit`, `foodType`, `preparedAt`, `collectBy`, `pickupAddress`, `location` (GeoJSON), `storageInfo`, `imageUrl`, `status`, `reservedBy`, `reservationRequests[]` | Indexes: `(donor,status)`, `(category,status)`, `(foodType,status)`, `2dsphere(location)`. |
| **reservations** | `donation` → Donation, `requester` → User, `requestedQuantity`, `status`, `donorResponse`, `pickupConfirmedAt`, `completedAt`, `notes` | Indexes: `(donation,status)`, `(requester,status)`. Static helper `canReserve()`. |
| **reports** | `reporter` → User, `reportedType` (`donation`/`user`), `reportedId`, `reason`, `description`, `status`, `resolvedBy/At`, `resolutionNotes` | Indexes: `(reportedId,status)`, `(reportedType,status)`. |

**Status enumerations**

- Donation `status`: `AVAILABLE`, `RESERVED`, `PICKUP_CONFIRMED`, `COMPLETED`, `EXPIRED`, `CANCELLED`
- Reservation `status`: `PENDING`, `ACCEPTED`, `REJECTED`, `WITHDRAWN`, `COMPLETED`
- Verification `status`: `pending`, `verified`, `rejected`
- Report `status`: `PENDING`, `REVIEWED`, `RESOLVED`, `DISMISSED`

---

## 9. Installation Prerequisites

- **Node.js** v18+ (developed and tested on Node 20+)
- **npm** (bundled with Node)
- **MongoDB** — either:
  - a local instance on `mongodb://127.0.0.1:27017`, **or**
  - a MongoDB Atlas connection string

No paid API key is required to run FoodBridge locally. Optional integrations:

- **SMTP** (e.g. a Gmail App Password) — only needed to send *real* password-reset emails.
- **Google Maps Places API key** — optional; the nearby-NGO discovery automatically falls back to the free OpenStreetMap providers.

---

## 10. Clone & Installation

```bash
# 1. Clone the repository
git clone https://github.com/coderpurohit/foodbridge.git
cd foodbridge

# 2. Install backend dependencies
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env

# 3. Install frontend dependencies
cd ../frontend
npm install
cp .env.example .env        # optional; defaults work for local dev
```

---

## 11. Environment Variable Configuration

### Backend — `backend/.env`

Copy `backend/.env.example` and adjust as needed. **Never commit the real `.env`.**

| Variable | Required | Description | Example / placeholder |
| --- | --- | --- | --- |
| `PORT` | no | HTTP port for the API | `5000` |
| `NODE_ENV` | no | Environment mode | `development` |
| `MONGODB_URI` | **yes** | MongoDB connection string | `mongodb://127.0.0.1:27017/foodbridge` |
| `JWT_SECRET` | **yes** | Secret used to sign JWTs | `change-this-to-a-strong-random-secret` |
| `JWT_EXPIRES_IN` | no | Token lifetime | `7d` |
| `BCRYPT_SALT_ROUNDS` | no | bcrypt cost factor | `10` |
| `CORS_ORIGIN` | no | Comma-separated allowed origins | `http://localhost:5173` |
| `FRONTEND_URL` | no | Base URL used in reset-password links | `http://localhost:5173` |
| `GOOGLE_MAPS_API_KEY` | no | Enables Google Maps Places/Geocoding (else OSM fallback) | *leave blank* |
| `SMTP_HOST` / `SMTP_PORT` | no | SMTP server for reset emails | `smtp.gmail.com` / `587` |
| `SMTP_USER` / `SMTP_PASS` | no | SMTP credentials (use an App Password) | `you@gmail.com` / `<16-char app password>` |
| `EMAIL_FROM` | no | From header for emails | `FoodBridge <you@gmail.com>` |

> ⚠️ **Security:** `SMTP_PASS` should be an app-specific password, and the whole `.env` file is git-ignored. Never paste real credentials into the README or source code.

### Frontend — `frontend/.env`

Copy `frontend/.env.example`.

| Variable | Required | Description | Default |
| --- | --- | --- | --- |
| `VITE_API_URL` | no | Base URL for API calls. Leave `/api/v1` to use the Vite dev proxy. | `/api/v1` |

---

## 12. Running the Backend

```bash
cd backend

# (one-time) load demo data — 4 users, 13 verified NGOs and sample donations
npm run seed

# development server with auto-reload (nodemon)
npm run dev          # → http://localhost:5000

# production start
npm start

# run the API integration test suite (requires MongoDB running)
npm test
```

Health check: `GET http://localhost:5000/api/v1/health` → `{ "status": "ok" }`

### Seeded demo accounts (password for all: `Password@123`)

| Role | Email |
| --- | --- |
| Donor | `donor@foodbridge.test` |
| Verified NGO | `ngo@foodbridge.test` |
| Pending NGO | `pendingngo@foodbridge.test` |
| Admin | `admin@foodbridge.test` |

---

## 13. Running the Frontend

```bash
cd frontend
npm run dev          # → http://localhost:5173  (proxies /api → http://localhost:5000)

# production build
npm run build        # outputs to frontend/dist
npm run preview      # serve the production build locally
```

Open `http://localhost:5173`. The Vite dev server proxies `/api/*` to the backend on port `5000`, so no CORS configuration is needed during local development.

---

## 14. API Configuration & Integration Overview

- **Base path:** all endpoints are versioned under `/api/v1`.
- **Auth:** send `Authorization: Bearer <JWT>` on protected routes. The token is issued on login/registration and stored in `localStorage` by the frontend `AuthContext`.
- **Errors:** the API returns `{ "error": "<message>" }` (validation errors also include a `details` array). The Axios response interceptor unwraps this into a thrown `Error` for the UI.
- **Frontend client:** [`frontend/src/services/api.js`](file:///c:/Users/bhara/Downloads/FOODBRIDGE/frontend/src/services/api.js) defines the Axios instance plus `authApi`, `donationApi`, `reservationApi`, `userApi`, `reportApi`, `organizationApi` and a `geoApi` helper.

### Endpoint reference

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | public | Service health check |
| `POST` | `/api/v1/auth/register` | public | Register a donor or NGO |
| `POST` | `/api/v1/auth/login` | public | Log in, returns JWT |
| `POST` | `/api/v1/auth/forgot-password` | public | Request a password-reset link |
| `POST` | `/api/v1/auth/reset-password` | public | Reset password with token |
| `GET` | `/api/v1/auth/me` | auth | Current user profile |
| `PATCH` | `/api/v1/auth/profile` | auth | Update profile |
| `PATCH` | `/api/v1/auth/password` | auth | Change password |
| `PATCH` | `/api/v1/auth/verify-request` | auth | Submit NGO verification details |
| `GET` | `/api/v1/donations` | public (optional auth) | List/filter/search donations |
| `GET` | `/api/v1/donations/:id` | public (optional auth) | Donation detail |
| `POST` | `/api/v1/donations` | donor/admin | Create a surplus-food listing |
| `PATCH` | `/api/v1/donations/:id` | donor/admin | Update a listing |
| `DELETE` | `/api/v1/donations/:id` | donor/admin | Cancel a listing |
| `GET` | `/api/v1/reservations` | auth | List reservations (role-scoped) |
| `POST` | `/api/v1/reservations` | ngo/admin | Request a pickup |
| `PATCH` | `/api/v1/reservations/:id/respond` | donor/admin | Accept / reject a request |
| `PATCH` | `/api/v1/reservations/:id/pickup` | auth | Confirm pickup |
| `PATCH` | `/api/v1/reservations/:id/complete` | auth | Complete the handover |
| `PATCH` | `/api/v1/reservations/:id/withdraw` | ngo/admin | Withdraw a pending request |
| `GET` | `/api/v1/users/stats` | admin | Platform KPIs |
| `GET` | `/api/v1/users` | admin | List users |
| `GET` | `/api/v1/users/:id` | admin | Get a user |
| `PATCH` | `/api/v1/users/:id/verify` | admin | Verify/reject a user/organisation |
| `GET` | `/api/v1/organizations` | public | List organisations (geo-filterable) |
| `GET` | `/api/v1/organizations/nearby-places` | public | Nearby external NGOs (Maps/OSM) |
| `GET` | `/api/v1/organizations/:id` | public | Organisation detail |
| `PATCH` | `/api/v1/organizations/:id/verify` | admin | Verify an organisation |
| `GET` | `/api/v1/reports` | auth | List reports (role-scoped) |
| `POST` | `/api/v1/reports` | auth | File a safety/moderation report |
| `PATCH` | `/api/v1/reports/:id/resolve` | admin | Resolve / dismiss a report |

---

## 15. Screenshots

Genuine screenshots of the running application belong in [`docs/screenshots/`](file:///c:/Users/bhara/Downloads/FOODBRIDGE/docs/screenshots). No application screenshots were captured during this documentation pass, so none are embedded here yet — see the checklist in that folder for the exact set to capture.

| Screen | Expected file | Status |
| --- | --- | --- |
| Landing page | `docs/screenshots/01-landing.png` | ⬜ Not yet captured |
| Authentication (portal chooser / login) | `docs/screenshots/02-login.png` | ⬜ Not yet captured |
| Registration | `docs/screenshots/03-register.png` | ⬜ Not yet captured |
| Donor dashboard | `docs/screenshots/04-donor-dashboard.png` | ⬜ Not yet captured |
| NGO / volunteer dashboard | `docs/screenshots/05-ngo-dashboard.png` | ⬜ Not yet captured |
| Food listing / reservation workflow | `docs/screenshots/06-donation-details.png` | ⬜ Not yet captured |
| Admin dashboard | `docs/screenshots/07-admin-dashboard.png` | ⬜ Not yet captured |

> Run the app locally and capture each view at `http://localhost:5173` (see sections 12–13). Use the seeded demo accounts listed above.

---

## 16. Live Deployment & Demonstration Video

- **Live deployment link:** Not yet deployed — _to be added when a hosting environment is provisioned._
- **Demonstration video link:** Not yet recorded — _to be added._

> Both links are intentionally left blank rather than fabricated. Add them once the deployment and walkthrough video genuinely exist.

---

## 17. AI-Assisted Development Experience

FoodBridge was built and refined with the help of an AI coding assistant inside the IDE, used for codebase comprehension, architectural tracing, security review, and deployment-readiness checks. The assistant was used as a **review and documentation accelerator** — every AI-generated suggestion was read and validated against the actual source before being accepted. Concrete, verifiable activities are documented in the next section.

---

## 18. AI Development Experience: Code0

FoodBridge was developed with the assistance of **Code0**, an AI coding assistant used inside the IDE. Code0 was used during the build-out phase to scaffold and wire up the application, and again during this finalisation pass as a review and documentation assistant. The contributions below are documented as **reported by the project author**, and the resulting artefacts were inspected in this repository where noted.

### 18.1 Code0 contributions during development (reported)

1. **Project scaffolding** — Created the complete project structure with organised `frontend/` (Vite + React + Tailwind) and `backend/` (Express + Mongoose) directories.
2. **Frontend initialisation** — Initialised the frontend with Vite, React and Tailwind CSS plus the required dependencies, including routing and the React Context (auth/user) setup.
3. **Backend setup & data modelling** — Set up the backend with Express, Mongoose and JWT authentication, and created the database models with relationships and indexes.
4. **Authentication system** — Implemented the authentication system with JWT tokens, bcrypt password hashing, protected routes and role-based access control.
5. **REST API structure** — Established the API endpoint structures following REST conventions, with validation schemas and centralised error handling.

> **Verification note.** The five items above are *reported* Code0 contributions. Their resulting artefacts are **present and inspectable in this repository**: the `frontend/` and `backend/` directory structure, the Vite/React/Tailwind and Express/Mongoose setup, the JWT + bcrypt authentication flow with role-based route guards, and the versioned `/api/v1` REST routes guarded by Zod validators. No Code0 session transcripts or prompt logs exist in the repo, so Code0's own involvement is not independently verifiable from the repository alone.

### 18.2 AI-assisted finalisation review (verified against code)

> The activities below describe the AI-assisted review that was actually performed *during this finalisation pass*, each tied to real code and with an explicit verification status. They must **not** be read as a claim that an AI autonomously implemented, fixed or tested features.

### Activity 1 — Codebase Understanding & Architecture Analysis
- **Task performed:** Map the full MERN structure (frontend routes/components, backend routes/controllers/middleware, models, validators) and trace the end-to-end food-rescue request flow.
- **Relevant components:** `backend/src/app.js`, `backend/src/routes/*`, `backend/src/controllers/*`, `frontend/src/App.jsx`, `frontend/src/services/api.js`.
- **What the assistant contributed:** Produced an accurate architecture map and request-flow narrative (client → `/api/v1` → middleware → controller → Mongoose), and identified the role-based route guards in `App.jsx`.
- **Outcome:** A verified architecture description and directory tree now used in this README (sections 6–7).
- **Evidence / verification:** Directly verified by reading the source files listed above. ✔ Confirmed.

### Activity 2 — API & Route Surface Review
- **Task performed:** Enumerate every REST endpoint, its HTTP method, required role and validation schema.
- **Relevant components:** `backend/src/routes/{auth,user,organization,donation,reservation,report}.routes.js` and `backend/src/validators/*`.
- **What the assistant contributed:** Compiled the endpoint reference table (§14) and confirmed that each mutating route is guarded by `protect`/`authorize` and a Zod `validate(...)` middleware.
- **Outcome:** Complete, accurate API table in this README.
- **Evidence / verification:** Cross-checked route definitions against validators. ✔ Confirmed.

### Activity 3 — Security & Secrets Audit
- **Task performed:** Check the repository and its Git history for accidentally committed secrets (SMTP passwords, DB credentials, JWT secrets, API keys) and verify ignore rules.
- **Relevant components:** root `.gitignore`, `backend/.env`, `backend/.env.example`, full `git log`/`git ls-files` history.
- **What the assistant contributed:** Confirmed the only tracked history commit contained just `README.md`; verified `backend/.env` is git-ignored and that `.env.example` files contain only placeholders; recommended rotating the local Gmail App Password as a precaution.
- **Outcome:** No secrets are present in the tracked history; `.gitignore` hardened to exclude `.env.*`, `build/`, IDE files and logs while keeping `!.env.example`.
- **Evidence / verification:** Verified with `git ls-files`, `git show --stat HEAD` and `git check-ignore`. ✔ Confirmed.

### Activity 4 — Database / Model Review
- **Task performed:** Review the five Mongoose schemas, their references, enumerations, validators and indexes.
- **Relevant components:** `backend/src/models/{User,Organization,Donation,Reservation,Report}.js`.
- **What the assistant contributed:** Documented the collection/field/index overview (§8), including the `2dsphere` geo-indexes and compound indexes, and confirmed `passwordHash` uses `select: false`.
- **Outcome:** Accurate database-overview section.
- **Evidence / verification:** Read directly from schema files. ✔ Confirmed.

### Activity 5 — Deployment-Readiness & Documentation
- **Task performed:** Review `package.json` scripts, env requirements and build configuration; produce a professional README and a screenshot checklist.
- **Relevant components:** `backend/package.json`, `frontend/package.json`, `frontend/vite.config.js`, `docs/screenshots/`.
- **What the assistant contributed:** Drafted this README, created `frontend/.env.example`, hardened `.gitignore`, and produced the screenshots checklist.
- **Outcome:** A production-oriented README and placeholder-safe documentation. Frontend production build was executed and validated (see §Build results note in the repository's finalisation report).
- **Evidence / verification:** Documented commands to run; build outcome reported honestly, not assumed. ✔ Confirmed (documentation); build verification as reported.

> ⚠️ **To be confirmed by the author:** the specific Code0 prompts, timestamps and screenshots from the VS Code Code0/Frigga extension session are **not available in this repository** and are marked as *requiring confirmation* rather than presented as completed AI activities.

---

## 19. Future Improvements

- **Image uploads:** wire up direct multipart upload to Cloudinary (the schema already supports `imageUrl`; only URL strings are used today).
- **Real-time updates:** add WebSocket/Socket.IO notifications so donors and NGOs see new listings and pickup events instantly.
- **Native map view:** render nearby NGOs and donations on an interactive map (Leaflet/Google Maps) instead of distance-sorted lists.
- **Notifications:** email/SMS/push notifications for new requests, accepted pickups and expiring listings.
- **Geospatial queries:** use MongoDB `$near`/`$geoNear` at the database level instead of in-memory Haversine sorting for large datasets.
- **Analytics dashboard:** city-wise food-rescue metrics and donor impact reports (meals rescued, kg saved, CO₂ avoided).
- **Deployment & CI/CD:** containerise with Docker and add GitHub Actions for lint/test/build, plus a hosted demo environment.
- **Hardening:** refresh-token rotation, account lockout after failed logins, and audit logging for admin actions.

---

## 20. License

No `LICENSE` file is currently included in this repository. Until one is added, the source is
provided for educational/assessment purposes only. If you intend to distribute FoodBridge,
add an explicit license (e.g. the MIT License) at the repository root.

---

<p align="center"><em>FoodBridge — turning surplus food into hope on a plate.</em></p>
