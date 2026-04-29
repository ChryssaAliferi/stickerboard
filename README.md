# Stickerboard

A shared sticker board for ideas, retros, and brainstorms. Open a link, drop a sticker, react, drag — everyone sees it live.

![License: MIT](https://img.shields.io/badge/license-MIT-black) ![Stack](https://img.shields.io/badge/stack-Vite%20%C2%B7%20React%2019%20%C2%B7%20TS%20%C2%B7%20Supabase-blue)

> **Status:** v1 feature-complete (M0–M9). M10 deployment ships next. See [`PLAN.md`](./PLAN.md) for milestones.

---

## Features

- 🔗 **Open boards** — share a link, anyone with it can join (anonymous Supabase session, no signup)
- 🟨 **Stickers in 6 default categories** — Product Ideas, Improvements, Pain Points, Tech Debt, Questions, Risks (admin can add/rename/recolor/reorder)
- ⚡ **Real-time collaboration** — stickers, reactions, presence avatars, and lock state all sync live via Supabase Realtime
- 🎯 **Drag & drop** with `@dnd-kit` — reorder within a column, move between columns, touch + keyboard supported
- 👍 ❤️ 🚀 ❓ **Reactions** — toggle one of four types per sticker, counts update across clients
- 🛡 **Roles** — board creator is admin; admins moderate any sticker, manage categories and members, and lock the board
- 🔒 **Lock board** — admin toggle that disables non-admin writes; all clients see a "Locked" banner instantly
- 📥 **CSV export** — one click, UTF-8 with BOM, includes sticker content + reaction counts
- 📱 **Responsive** — desktop grid, mobile pill-tab layout
- 🔔 **Toasts + error boundary** — user-facing failure messages, route-level safety net

---

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | Vite + React 19 + TypeScript |
| Styling | Tailwind v4 (`@tailwindcss/vite` plugin) with locked design tokens |
| Routing | `react-router-dom` |
| Drag & Drop | `@dnd-kit/core` + `@dnd-kit/sortable` |
| Backend | Supabase (Postgres + Realtime + Auth + RLS) |
| Auth | Supabase Anonymous Sign-Ins |
| Export | `papaparse` (client-side CSV) |
| Hosting | Vercel (frontend) + Supabase (managed backend) |

Design source of truth: [`stickerboard.pen`](./stickerboard.pen) (Pencil).

---

## Quick start

### Prerequisites

- Node.js ≥ 20 (`node --version`)
- A Supabase project ([create one](https://supabase.com/dashboard/projects))
- The Supabase CLI: `brew install supabase/tap/supabase` (or [other install paths](https://supabase.com/docs/guides/cli))

### 1 · Clone and install

```bash
git clone https://github.com/ChryssaAliferi/stickerboard.git
cd stickerboard
npm install
```

### 2 · Configure Supabase

In your Supabase project dashboard:

- **Authentication → Providers → Anonymous Sign-Ins**: toggle on. (The app uses anonymous sessions for the open-link join flow.)
- Grab **Settings → API**: project URL and the **publishable key** (`sb_publishable_*`).

### 3 · Local env vars

```bash
cp .env.example .env.local
```

Fill in:

```
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
```

`.env.local` is gitignored. Real secrets must never be committed — see [open-source hygiene](#open-source-hygiene).

### 4 · Apply database migrations

```bash
# One-time setup
supabase login
supabase link --project-ref YOUR-PROJECT-REF

# Apply schema + RLS
supabase db push
```

This runs every file in `supabase/migrations/` in order. Result: `boards`, `categories`, `stickers`, `reactions`, `memberships` tables, RLS policies, triggers, and Realtime publication entries.

### 5 · Run

```bash
npm run dev
```

Open <http://localhost:5173>, name a board + yourself, hit **Create**. Open the same `/b/<slug>` URL in an incognito window to see realtime sync.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Type-check + build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | ESLint over `src/` |
| `npm run format` | Prettier write |
| `npm run format:check` | Prettier check (CI-friendly) |
| `./scripts/db-dump.sh` | Manual snapshot of the linked Supabase project |

---

## Project structure

```
.
├── src/
│   ├── App.tsx                     # Router + ToastProvider + ErrorBoundary
│   ├── main.tsx                    # Entry point
│   ├── index.css                   # Tailwind v4 @theme: design tokens
│   ├── components/                 # Sticker/Column/Modals/Toast/...
│   ├── hooks/                      # useAuth, useRealtime*, usePresence, ...
│   ├── lib/                        # supabase client + per-table helpers
│   └── routes/                     # Landing, Board, Admin
├── supabase/
│   ├── migrations/                 # ordered SQL — schema, RLS, triggers, realtime
│   └── config.toml                 # `supabase init` output
├── scripts/
│   └── db-dump.sh                  # ad-hoc backup
├── PLAN.md                         # roadmap + design tokens reference
├── stickerboard.pen                # Pencil designs (5 screens + components)
└── .env.example                    # env-var contract
```

---

## How it works

### Anonymous-link join flow

Visiting `/b/:slug` triggers an anonymous Supabase sign-in if no session exists, then ensures a `memberships` row exists for the visitor (role `user`). The board creator becomes `admin` automatically via a Postgres trigger (`handle_new_board`). Display name lives in `localStorage` and is mirrored onto `memberships.display_name` (RLS policy "rename self" + a trigger blocks self-promotion).

### Realtime

Each table is in the `supabase_realtime` publication and has `REPLICA IDENTITY FULL` (so DELETE events carry enough data for filter matching). The app subscribes per-board:

- `boards:{id}` — UPDATEs only (lock toggle)
- `stickers:{id}` — INSERT/UPDATE/DELETE filtered by `board_id`
- `reactions:{id}` — INSERT/DELETE filtered by `board_id` (denormalized column populated by trigger)
- `presence:{id}` — Supabase presence channel; `{ user_id, display_name, joined_at }`

Local state is never optimistically diverged from the server; mutations call the API and the realtime stream updates the UI. Drag-and-drop uses an optimistic in-memory reorder + parallel `UPDATE position` calls; if persistence fails, realtime reconciles back to truth.

### RLS model

- **Read**: open to anyone (slug is the secret).
- **Write**: only authenticated users; authors edit their own stickers/reactions; admins edit anything on their board.
- **Lock**: when `boards.is_locked = true`, only admins can mutate; helper `is_board_unlocked(board_id)` is referenced by sticker and reaction policies.

Everything is in `supabase/migrations/` — read the SQL for the source of truth.

---

## Deploy to Vercel

1. Push to GitHub (already done if you cloned this repo).
2. <https://vercel.com/new> → **Import** the repo.
3. Framework preset: **Vite**. Build command and output dir auto-detected.
4. **Environment Variables** — add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
5. **Deploy**.

The committed `vercel.json` rewrites all paths to `index.html` so client-side routing (`/b/:slug`, `/b/:slug/admin`) works on direct navigation.

---

## Open-source hygiene

This project is intended to be open source from day one. Some rules baked in:

- `.env.local` (and any `.env.*.local`, `*.pem`, `*.key`, `secrets/`) are gitignored.
- A `gitleaks` pre-commit hook scans every commit (your local clone may not have it; configure if you want the same safety).
- Server-only secrets (`SUPABASE_SECRET_KEY`, `DATABASE_URL`) must **never** appear in `VITE_*`-prefixed vars (Vite would inline them into the client bundle).
- The publishable key is designed to be public, but treat all keys as one-way doors — once committed, history is permanent.

---

## Roadmap & design

- [`PLAN.md`](./PLAN.md) — milestone-by-milestone roadmap (M0–M10) with locked design tokens.
- [`stickerboard.pen`](./stickerboard.pen) — Pencil source for all five screens. Source of truth for UI; the React code matches these mocks.

Stretch ideas (post-v1) live at the bottom of `PLAN.md`: comments, anonymous mode, templates, attachments, PDF export, Slack/Teams hooks.

---

## Contributing

PRs welcome. Quick rules:

1. Match the existing code style — `npm run lint && npm run format:check` should be clean.
2. Database changes go in a new ordered migration under `supabase/migrations/` and are pushed via `supabase db push`. Don't edit existing migration files.
3. Don't commit secrets. The gitleaks hook will yell, but please don't make it.
4. UI changes should match `stickerboard.pen` design tokens (colors, radii, shadow). Update the .pen file if the design needs to change.

---

## License

MIT — see [`LICENSE`](./LICENSE).
