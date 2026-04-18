# TCG Funded — Production Launch Checklist

## Pre-Deployment Verification

### Secrets & Keys

- [ ] No `.env` files committed to Git (`.gitignore` verified)
- [ ] `JWT_SECRET` is >= 64 random characters
- [ ] Stripe webhook secret set and verified (test with `stripe trigger`)
- [ ] Razorpay signature verification working (test with test order)
- [ ] All production keys are live keys (not test)

### Database

- [ ] RLS enabled on ALL tables in Supabase
- [ ] Prisma migrations deployed to production DB
- [ ] Database indexes created (verify with `EXPLAIN ANALYZE`)
- [ ] Daily backups enabled (Supabase free: 7 days of backups)

### API Security

- [ ] CORS only allows your Vercel domains (not `*`)
- [ ] Rate limiting active: ThrottlerModule (100 req/min)
- [ ] All admin routes protected by AdminGuard
- [ ] No sensitive data in `console.log` (`grep -r 'console.log' apps/api/src`)
- [ ] Health endpoint does NOT expose env vars or DB credentials

### Storage

- [ ] `kyc-documents` bucket is PRIVATE (not public)
- [ ] Storage policies restrict upload to own folder
- [ ] File type validation enforced (JPEG, PNG, PDF only)

### Frontend

- [ ] No secrets in `NEXT_PUBLIC_` vars (only publishable keys)
- [ ] Error boundaries on all top-level pages
- [ ] No API keys hardcoded in client-side code (grep check)

### Payments

- [ ] Stripe webhook signature verification: using `stripe.webhooks.constructEvent()`
- [ ] Razorpay HMAC signature verification active
- [ ] Test with Stripe test card before going live
- [ ] Webhook endpoints are NOT behind auth guards

---

## Performance Checklist

- [ ] `next/image` used for all images (not `<img>`)
- [ ] React Query `staleTime` set appropriately:
  - prices: 5000 (5s)
  - account: 30000 (30s)
  - trade history: 60000 (60s)
  - static configs: 300000 (5min)
- [ ] API responses for market data include `Cache-Control` headers
- [ ] All dashboard pages code-split (verify in Network tab)
- [ ] Largest Contentful Paint < 3s on 4G (test with Lighthouse)
- [ ] No blocking scripts in `<head>`

---

## Free Tier Limits Tracker

### Supabase

- [ ] Storage < 500MB (check: Dashboard → Storage → Usage)
- [ ] MAU < 50,000 (check: Dashboard → Auth → Users)
- [ ] Realtime connections < 200 concurrent (check: Dashboard → Realtime)

### Render

- [ ] Hours used < 750/month (check: Render Dashboard → Usage)
- [ ] UptimeRobot pinging keeps it awake

### Vercel

- [ ] Bandwidth < 100GB/month (check: Vercel → Usage)
- [ ] Function invocations < 100K/month

### Upstash Redis

- [ ] Commands < 10,000/day (check: Upstash console → Usage)
- [ ] If approaching limit: increase cache TTL, reduce polling frequency

### Resend

- [ ] Emails < 3,000/month (check: Resend dashboard → Logs)
- [ ] Daily tracker in Redis should catch this before Resend does

### TwelveData

- [ ] API credits < 800/day (tracked in Redis: `api:twelvedata:day:{date}`)
- [ ] WebSocket = 0 credits (only REST calls consume credits)

### Sentry

- [ ] Errors < 5,000/month (check: Sentry → Stats)
- [ ] `tracesSampleRate = 0.1` keeps transaction quota low

---

## Monitoring Setup

### Sentry Alerts (sentry.io → Alerts → Create Alert Rule)

- [ ] Issue alert: "First occurrence of new issue" → email notification
- [ ] Issue alert: "Issue seen >10 times in 1 hour" → email notification

### UptimeRobot (uptimerobot.com — free tier: 50 monitors, 5-min interval)

| Monitor    | Type    | URL                                           | Interval |
| ---------- | ------- | --------------------------------------------- | -------- |
| API Health | HTTP(S) | `https://your-api.onrender.com/api/v1/health` | 5 min    |
| Web App    | HTTP(S) | `https://app.tcgfunded.com`                   | 5 min    |
| Admin App  | HTTP(S) | `https://admin.tcgfunded.com`                 | 5 min    |

- [ ] Create public status page: "TCG Funded Status"

---

## Launch Day Sequence

Do these in order on launch day:

1. [ ] Deploy NestJS to Render (trigger manual deploy)
2. [ ] Verify API health: `curl https://api.onrender.com/api/v1/health`
3. [ ] Verify market prices loading: `GET /api/v1/market/prices`
4. [ ] Deploy apps/web to Vercel (trigger via git push)
5. [ ] Deploy apps/admin to Vercel (trigger via git push)
6. [ ] Complete the smoke test: `npm run smoke:prod`
7. [ ] Enable UptimeRobot monitors
8. [ ] Enable Sentry alerts
9. [ ] Test one real Razorpay payment (₹1 test amount if possible)
10. [ ] Post launch announcement 🚀

---

## Post-Launch (Week 1)

- [ ] Monitor Sentry for errors daily
- [ ] Check UptimeRobot for any downtime
- [ ] Verify Stripe webhooks are receiving events
- [ ] Check Resend email logs for delivery issues
- [ ] Review Upstash Redis usage
- [ ] Gather user feedback on UI/UX
- [ ] Monitor database query performance

---

## Rollback Plan

If critical issues arise:

1. **API Issues**: Revert to previous Render deployment
2. **Frontend Issues**: Vercel automatically rolls back on git revert
3. **Database Issues**: Supabase point-in-time recovery available
4. **Payment Issues**: Pause Stripe/Razorpay webhooks, investigate before re-enabling

**Emergency Contact**: support@tcgfunded.com
