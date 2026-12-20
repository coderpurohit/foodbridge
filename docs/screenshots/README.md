# FoodBridge — Screenshots

This folder holds genuine screenshots of the running FoodBridge application, captured from
`http://localhost:5173` after starting the backend + frontend locally (see the root `README.md`
for run instructions).

> These must be **real captures** of the running app. Do not add mockups or design comps.

## Capture checklist

| File | Screen | Route | Login used | Status |
| --- | --- | --- | --- | --- |
| `01-landing.png` | Landing page (hero + live donations feed) | `/` | public | ⬜ To capture |
| `02-login.png` | Portal chooser + Donor/NGO sign-in | `/login` | public | ⬜ To capture |
| `03-register.png` | Registration form with password rules | `/donor/register` | public | ⬜ To capture |
| `04-donor-dashboard.png` | Donor dashboard (listings, stats, incoming requests) | `/donor` | `donor@foodbridge.test` | ⬜ To capture |
| `05-ngo-dashboard.png` | NGO/volunteer hub (available food + my orders) | `/ngo` | `ngo@foodbridge.test` | ⬜ To capture |
| `06-donation-details.png` | Food listing detail + reservation workflow | `/donation/:id` | any logged-in user | ⬜ To capture |
| `07-admin-dashboard.png` | Admin console (verification queue, reports, stats) | `/admin` | `admin@foodbridge.test` | ⬜ To capture |

All seeded accounts use the password `Password@123`.

## How to capture

1. Start MongoDB, then the backend and frontend (`npm run dev` in each folder).
2. Run `npm run seed` in `backend/` to load demo data.
3. Sign in with the relevant demo account, navigate to the route, and screenshot the viewport.
4. Save each capture here using the file names in the table above.
