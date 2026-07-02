<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/bb29eb71-e340-4d5c-8d1f-003ac271a388

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Create `.env.local` from `.env.example` and set `AI_PROXY_API_KEY`
3. Run secure mode (recommended):
   `npm run dev:secure`

### Security Notes

- API key is now server-side only via `server/ai-proxy.mjs`
- Frontend no longer injects `GEMINI_API_KEY` / `API_KEY` into bundle
- Vite dev server forwards `/api/*` requests to local AI proxy
- `.env.local` is ignored by git (`*.local` in `.gitignore`)
