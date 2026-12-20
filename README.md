# Photos

A fast, modern, self-hosted photo library built with **Next.js 16** and designed to deploy on **Vercel**.

- **Drag & drop / paste / pick** uploads straight from the browser to **Vercel Blob** (no serverless body-size limits), with live progress
- **EXIF extraction** in the browser: date taken, camera, lens, aperture/shutter/ISO, GPS
- **Instant-feeling grid**: justified (Flickr-style) rows grouped by month, blur-up placeholders and dominant-color backgrounds, infinite scroll, responsive AVIF/WebP via `next/image`
- **AI captions & tags** with Claude: every upload is described and tagged in the background, so you can search “dog beach sunset” with no manual work
- **Search** across captions, tags, filenames, cameras and lenses; tag cloud on the Explore page
- **Albums** with covers, plus **public share links** (read-only gallery with lightbox) you can turn on and off
- **Favorites**, multi-select (click / shift-click / ⌘A) for bulk favorite, add to album, remove or delete
- **Viewer** with keyboard shortcuts (← → navigate, `F` favorite, `I` info, `Esc` close), swipe on mobile, and an editable caption/tags panel
- **Password protection** via a signed, HTTP-only session cookie; installable as a **PWA**

## Stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js 16 App Router, React 19, Cache Components / PPR, Server Actions |
| Styling | Tailwind CSS v4, lucide icons |
| Database | Postgres (Neon via the Vercel Marketplace) with Drizzle ORM |
| File storage | Vercel Blob (client uploads); local disk fallback for dev |
| AI | Claude via the official Anthropic SDK (structured outputs) |
| Auth | Single-password gate in `src/proxy.ts` |

## Deploy to Vercel

1. Push this repo to GitHub and **import it in Vercel**.
2. In the project's **Storage** tab, add:
   - **Neon** (Postgres) — sets `DATABASE_URL`
   - **Blob** — sets `BLOB_READ_WRITE_TOKEN`
3. In **Settings → Environment Variables**, add:
   - `APP_PASSWORD` — the password for your library (**required**, otherwise the library is open to anyone)
   - `AUTH_SECRET` — a random string (`openssl rand -base64 32`)
   - `ANTHROPIC_API_KEY` — optional, turns on AI captions & tags
4. Redeploy. Database migrations run automatically before every build (`scripts/migrate.mjs`).

## Local development

```bash
cp .env.example .env.local   # then fill in DATABASE_URL at minimum
npm install
npm run db:migrate
npm run dev
```

Without `BLOB_READ_WRITE_TOKEN`, uploads are stored in `./.data/uploads` and served from `/api/files/*`, so you only need a Postgres database to run locally (e.g. `docker run -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres`). Without `APP_PASSWORD`, auth is disabled.

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Apply migrations, then build |
| `npm run typecheck` / `lint` / `format` | Code quality |
| `npm run db:generate` | Create a migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Browse the database with Drizzle Studio |

## Project layout

```
src/
  app/
    (library)/          authenticated app: library, favorites, albums, explore, photo viewer
    share/[slug]/       public read-only album pages
    login/              password sign-in
    api/upload/         Blob client-upload token endpoint (or local upload in dev)
    actions.ts          all mutations as Server Actions (auth-checked)
  components/           client UI: upload provider, justified grid, viewer, album controls
  db/                   Drizzle schema + client
  lib/                  queries, auth, storage, Claude analysis, EXIF processing
  proxy.ts              auth gate (Next 16's replacement for middleware)
drizzle/                SQL migrations
```

## Notes & ideas for next steps

- **Privacy:** Blob URLs are public but unguessable (random suffix). For stricter privacy, switch to private Blob access and serve images through an authenticated route.
- **HEIC** (iPhone default) isn't decoded by most browsers; export as JPEG or add server-side conversion.
- Possible additions: map view from GPS data, duplicate detection, semantic (embedding) search, multi-user auth (Auth.js / Clerk), video support.
