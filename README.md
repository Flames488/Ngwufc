# NGWU FC

Browser-first, mobile-first top-down small-sided football game inspired by Ngwu FC.

## Project Structure

- `client/` — React + TypeScript + Vite frontend with Phaser local and online match views, touch controls, and guest play.
- `server/` — Node.js TypeScript HTTP API and Socket.IO server for private server-authoritative 4v4 rooms.
- `packages/game-core/` — Shared Phaser-independent gameplay simulation and client/server room protocol.
- `docs/` — Architecture notes, load-testing plan, and project documentation.
- `docs/NGWU_FC_Master_Game_Brief_3D_Player_Updated.pdf` and
  `docs/NGWU_FC_Stage_Execution_Guide_3D_Player_Updated.pdf` — Current source-of-truth brief and execution guide.

## Windows Setup & Commands

Run from `C:\Users\USER\OneDrive\Desktop\Ngwu_FC_Game`:

```powershell
npm install
npm run typecheck
npm test
npm run build
```

Start both `client` and `server` in development:

```powershell
npm run dev
```

Private online matches require the server and a reachable `CLIENT_ORIGIN`. Create
a room from the game lobby and share its six-character code. Room and match state
are in memory and disappear when the server restarts.

Or run them individually:

```powershell
npm run build --workspace=@ngwu/game-core
npm --workspace=client run dev
npm --workspace=server run dev
```

## Environment Variables

Do not commit `.env` files or secrets. Use the safe templates:
- `client/.env.example`
- `server/.env.example`

## Deployment

The Vercel frontend project should use the repository root; `vercel.json` builds
the shared game core and client, then publishes `client/dist`. The Render server
can use the repository-root build (`npm install && npm run build`) and start
command `node server/dist/index.js`. Production client requests default to
`https://ngwufc.onrender.com`; set `VITE_SERVER_URL` in Vercel only to override
that API/socket origin. The server allows `https://ngwufc.vercel.app` in
production by default; set `CLIENT_ORIGIN` on Render as well if using another
frontend domain.
