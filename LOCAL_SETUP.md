# Run Indian Tourist Guider locally

## 1. Install prerequisites

- Install Node.js 22 or newer.
- Open the project in VS Code and use **Terminal → New Terminal**.
- In PowerShell, use `npm.cmd` if the `npm` command is blocked by execution policy.

## 2. Install packages and configure environment

```powershell
npm.cmd install
Copy-Item .env.example .env
```

Set these values in `.env`:

- `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from your Supabase project.
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` with the same project URL and publishable key. These two `VITE_` values are public; do not put a service-role or secret key in them.
- `GEMINI_API_KEY` for AI MILI city guides, trip plans, and chat. This is server-only.
- `TINYFISH_API_KEY` for live fare checks. This is server-only.
- `DATABASE_URL` is only needed for Drizzle CLI operations.

Never commit `.env`. `.env.example` contains placeholders only.

## 3. Prepare Supabase

Create a Supabase project and run the SQL files in the Supabase SQL Editor in order:

1. `drizzle/migrations/0000_profiles_and_saved_places.sql`
2. `drizzle/migrations/0001_trips_history_chat.sql`

Email/password sign-in uses Supabase Auth. For Google sign-in, enable **Authentication → Sign In / Providers → Google** in Supabase and enter the OAuth client ID and secret from Google Cloud. In Google Cloud, add the callback URL shown in the Supabase Google provider settings as an authorized redirect URI. Add `http://localhost:3000/**` to **Authentication → URL Configuration → Redirect URLs** in Supabase so the app can return to `/explore`.

The project uses Supabase Postgres, not a local MySQL database.

## 4. Start and verify the app

```powershell
npm.cmd run dev
```

Open `http://localhost:3000`. To verify changes, run:

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

The map uses bundled GeoJSON and works without map-provider credentials. Authentication and saved data require Supabase. AI MILI requires `GEMINI_API_KEY`; live fares require `TINYFISH_API_KEY`. Provider usage may incur charges and depends on your account's quota and billing.
