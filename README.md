# ModForge Studio

Web application for creating Minecraft Forge mods visually.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy the environment template and fill in your Supabase credentials:
   ```bash
   cp .env.example .env
   ```

3. Start the dev server:
   ```bash
   npm run dev
   ```

## Environment variables

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anon/public key |

## Scripts

- `npm run dev` — start the Vite dev server
- `npm run build` — production build
- `npm run typecheck` — TypeScript type checking
- `npm run lint` — ESLint

## Project structure

- `src/` — React application source
- `src/components/` — reusable UI components
- `src/pages/` — page-level views
- `src/lib/` — utilities and Supabase client
- `supabase/` — Supabase migrations and edge functions
- `public/` — static assets
