# LinkVault — Private URL Shortener

## Environment Variables (add in Vercel)

| Key | Value |
|-----|-------|
| `UPSTASH_REDIS_REST_URL` | From Upstash dashboard |
| `UPSTASH_REDIS_REST_TOKEN` | From Upstash dashboard |
| `NEXT_PUBLIC_APP_URL` | https://yourdomain.com |
| `SUPER_ADMIN_EMAIL` | your email |
| `SUPER_ADMIN_PASSWORD` | your password |

## First Login
Use `SUPER_ADMIN_EMAIL` + `SUPER_ADMIN_PASSWORD` from env vars.

## After Deploying
1. Login → Domains → Add your domain (e.g. `accountsdpt.online`)
2. In Vercel → Project → Settings → Domains → add same domain
3. Update DNS at Namecheap (A record `@` → `76.76.21.21`)
4. Now create links using your domain!

## Features
- Multi-user (admin / member roles)
- Multiple custom domains
- Link expiry by date + time
- Click limit expiry
- Password protected links
- Per-link analytics (30-day chart + referrers)
- QR code generator
- UTM parameter builder
- Smart slug suggestions + random generator
- Tags + notes
- Enable / disable links
- Beautiful dark UI
