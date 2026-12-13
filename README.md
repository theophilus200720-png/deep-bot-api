# Deep AI API

Next.js API on Vercel. Endpoints: `/api/health`, `/api/chat`, `/api/research`, `/api/find`, `/api/validate`, `/api/audit`.

## Run locally
```
npm install
cp .env.example .env.local     # fill in the keys
npm run build                  # must pass before you push
npm run dev
```

## Keys you need
- ANTHROPIC_API_KEY  (console.anthropic.com)
- TAVILY_API_KEY     (tavily.com, free tier available)
- API_KEYS           (you make this up: a long random string clients send as `Authorization: Bearer <key>`)
- Optional: PAGESPEED_API_KEY, JINA_API_KEY, ANTHROPIC_MODEL

## Deploy
1. Push this folder to a GitHub repo (repo root = this folder).
2. vercel.com -> Add New Project -> import the repo (framework: Next.js, leave defaults).
3. Settings -> Environment Variables: add every key above, then redeploy.
4. Test: open https://YOUR-APP.vercel.app/api/health

## Test with curl
```
curl https://YOUR-APP.vercel.app/api/health

curl -N -X POST https://YOUR-APP.vercel.app/api/chat \
  -H "Authorization: Bearer YOUR_API_KEY" -H "content-type: application/json" \
  -d '{"messages":[{"role":"user","content":"Hello"}]}'

curl -X POST https://YOUR-APP.vercel.app/api/research \
  -H "Authorization: Bearer YOUR_API_KEY" -H "content-type: application/json" \
  -d '{"query":"best free email marketing tools for small stores","depth":"quick"}'

curl -X POST https://YOUR-APP.vercel.app/api/audit \
  -H "Authorization: Bearer YOUR_API_KEY" -H "content-type: application/json" \
  -d '{"url":"example.com"}'
```
