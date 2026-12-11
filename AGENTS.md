# Project instructions

- Keep the app in TypeScript, React, and TanStack Start, preserving its English UI, features, and visual design.
- Accounts, saved places, trip history, and chat history use the user's Supabase project and row-level security.
- Keep server-only API keys in server environment variables. Browser code must never read or receive `GEMINI_API_KEY` or `TINYFISH_API_KEY`.
- India and state maps use bundled GeoJSON rendered as SVG. Preserve the map data and generated route tree.
- AI MILI city guides, trip plans, and chat use the Gemini API from server-side handlers. Live fares use TinyFish's direct async API and server-side polling.
- Do not add or modify database migrations unless specifically requested.
- Use the existing lint, test, and build scripts for validation.
