# Indian Tourist Guider

Explore India state by state, discover city guides, plan trips, check live fares, and save places with AI MILI.

The app uses TypeScript, React, TanStack Start, Supabase Auth and Postgres, bundled GeoJSON maps, Google's Gemini API, and TinyFish's direct API.

## Run locally

Use Node.js 22 or newer and npm:

```powershell
npm.cmd install
Copy-Item .env.example .env
npm.cmd run dev
```

Add your own values to `.env` before using authentication, AI MILI, or live fares. See [LOCAL_SETUP.md](LOCAL_SETUP.md) for Supabase setup, required environment variables, and available checks.

## Scripts

- `npm.cmd run dev` — start the development server
- `npm.cmd run build` — create the production build
- `npm.cmd run preview` — preview the production build
- `npm.cmd run lint` — lint the project
- `npm.cmd test` — run tests

## Hosting

TanStack Start API routes and server functions require an SSR-capable host. A static-only host such as GitHub Pages cannot run authentication-protected AI routes or live fare checks. Configure the server environment with the variables in `.env.example` when deploying.
