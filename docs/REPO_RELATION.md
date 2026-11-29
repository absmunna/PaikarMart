# PaikarMart vs PaikarMart-web

| Repo | Role |
|---|---|
| **absmunna/PaikarMart** | **Live production monorepo** (this repo). Frontend + backend + rules. Vercel + Render deploy from here. |
| **absmunna/PaikarMart-web** | Sibling / migration sandbox. Earlier V2 layout + catalog experiments. **Not** a git submodule of runtime. |

## Rules

1. Production code lives in `apps/` of **PaikarMart**.  
2. Do not require cloning PaikarMart-web to build or deploy PaikarMart.  
3. Optional: copy selected UI/catalog ideas from PaikarMart-web into PaikarMart via PR — not via submodule.  
4. `.gitmodules` entry for PaikarMart-web was removed (path was never checked in).

## Deploy source of truth

```
PaikarMart main
  → Vercel  (apps/frontend)
  → Render  (apps/backend → server.js)
```
