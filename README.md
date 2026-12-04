# NGWU FC

Browser-first, mobile-first top-down small-sided football game inspired by Ngwu FC.

## Project Structure

- `client/` — React + TypeScript + Vite frontend (`Phaser` pitch, local controls, and player entity foundations are implemented; `socket.io-client` is deferred to Stage 10).
- `server/` — Node.js TypeScript backend using Node's built-in `node:http` module for the Stage 3 session API (`socket.io` deferred to Stage 10).
- `docs/` — Architecture notes and undecided rule tracking.
- `NGWU_FC_Master_Game_Brief_Gemini_Edition.pdf` & `NGWU_FC_Gemini_CLI_Stage_Execution_Guide.pdf` — Source-of-truth project documentation.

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

Or run them individually:

```powershell
npm --workspace=client run dev
npm --workspace=server run dev
```

## Environment Variables

Do not commit `.env` files or secrets. Use the safe templates:
- `client/.env.example`
- `server/.env.example`
