# TCG Funded - Prop Trading Platform

A full-stack trading platform for a prop trading firm where traders pass challenges to get funded with capital up to $200,000.

## 🏗️ Architecture

```
tcg last/
├── apps/
│   ├── api/          # NestJS Backend (Port 3001)
│   │   ├── src/
│   │   │   ├── admin/         # Admin CRUD operations
│   │   │   ├── auth/          # Supabase JWT auth
│   │   │   ├── market/        # TwelveData price feed
│   │   │   ├── trading/       # Order management system
│   │   │   ├── accounts/      # Challenge account management
│   │   │   ├── payments/      # Stripe + Razorpay
│   │   │   ├── payouts/       # Payout requests
│   │   │   ├── analytics/     # Performance tracking
│   │   │   ├── notifications/ # Email + in-app
│   │   │   ├── common/        # Guards, decorators
│   │   │   └── prisma/        # Database service
│   │   └── prisma/schema.prisma
│   │
│   └── web/          # Next.js 14 Frontend (Port 3000)
│       └── src/
│           ├── app/           # App Router pages
│           ├── components/    # UI components
│           ├── lib/           # Supabase & API clients
│           ├── stores/        # Zustand state
│           └── middleware.ts  # Auth protection
│
└── package.json      # Workspace config
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL database
- Supabase project
- TwelveData API key (for market data)
- Upstash Redis (optional, for caching)

### 1. Clone & Install

```bash
# Install root dependencies
npm install

# Install API dependencies
cd apps/api
npm install

# Install Web dependencies
cd apps/web
npm install
```

### 2. Environment Setup

**API (.env)**

```env
DATABASE_URL="postgresql://user:password@localhost:5432/tcg_trading"
SUPABASE_JWT_SECRET="your-supabase-jwt-secret"
TWELVEDATA_API_KEY="your-twelvedata-key"
UPSTASH_REDIS_URL="redis://..."
PORT=3001
NODE_ENV=development
```

**Web (.env.local)**

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1
```

### 3. Database Setup

```bash
cd apps/api
npx prisma generate
npx prisma db push
```

### 4. Run Development Servers

```bash
# Terminal 1 - API
npm run dev:api

# Terminal 2 - Web
npm run dev:web
```

- **API**: http://localhost:3001/api/v1
- **Swagger Docs**: http://localhost:3001/api/docs
- **Web**: http://localhost:3000

## 📡 API Endpoints

### Auth

| Method | Endpoint             | Description              |
| ------ | -------------------- | ------------------------ |
| POST   | `/auth/sync-profile` | Sync Supabase user to DB |
| GET    | `/auth/me`           | Get current user profile |
| PUT    | `/auth/profile`      | Update profile           |

### Market

| Method | Endpoint                 | Description             |
| ------ | ------------------------ | ----------------------- |
| GET    | `/market/prices`         | Get all symbol prices   |
| GET    | `/market/prices/:symbol` | Get single symbol price |
| GET    | `/market/candles`        | Get OHLCV data          |
| GET    | `/market/symbols`        | List available symbols  |

### Trading

| Method | Endpoint                        | Description        |
| ------ | ------------------------------- | ------------------ |
| POST   | `/trading/orders/market`        | Place market order |
| POST   | `/trading/orders/limit`         | Place limit order  |
| POST   | `/trading/orders/stop`          | Place stop order   |
| POST   | `/trading/positions/:id/close`  | Close position     |
| GET    | `/trading/positions/:accountId` | Get open positions |
| GET    | `/trading/history/:accountId`   | Trade history      |
| GET    | `/trading/pnl/:accountId`       | P&L summary        |

### Accounts

| Method | Endpoint                        | Description        |
| ------ | ------------------------------- | ------------------ |
| GET    | `/accounts`                     | List user accounts |
| GET    | `/accounts/summary`             | Account summary    |
| GET    | `/accounts/:id`                 | Account details    |
| GET    | `/accounts/:id/progress`        | Challenge progress |
| POST   | `/accounts/:id/start-challenge` | Start challenge    |

### Payments

| Method | Endpoint                          | Description            |
| ------ | --------------------------------- | ---------------------- |
| POST   | `/payments/stripe/create-session` | Create Stripe checkout |
| POST   | `/payments/stripe/webhook`        | Stripe webhook handler |
| POST   | `/payments/razorpay/create-order` | Create Razorpay order  |
| POST   | `/payments/razorpay/verify`       | Verify payment         |
| GET    | `/payments/history`               | Payment history        |

### Payouts

| Method | Endpoint                       | Description           |
| ------ | ------------------------------ | --------------------- |
| POST   | `/payouts/request`             | Request payout        |
| GET    | `/payouts`                     | List payouts          |
| GET    | `/payouts/:id`                 | Payout details        |
| DELETE | `/payouts/:id`                 | Cancel pending payout |
| GET    | `/payouts/eligible/:accountId` | Eligible amount       |

### Analytics

| Method | Endpoint                                 | Description        |
| ------ | ---------------------------------------- | ------------------ |
| GET    | `/analytics/:accountId/equity-curve`     | Equity curve data  |
| GET    | `/analytics/:accountId/stats`            | Trading statistics |
| GET    | `/analytics/:accountId/heatmap`          | Daily heatmap      |
| GET    | `/analytics/:accountId/symbol-breakdown` | By-symbol P&L      |

### Notifications

| Method | Endpoint                  | Description        |
| ------ | ------------------------- | ------------------ |
| GET    | `/notifications`          | List notifications |
| PUT    | `/notifications/:id/read` | Mark as read       |
| PUT    | `/notifications/read-all` | Mark all read      |
| GET    | `/notifications/count`    | Unread count       |

### Admin

| Method | Endpoint                     | Description       |
| ------ | ---------------------------- | ----------------- |
| GET    | `/admin/dashboard`           | Dashboard KPIs    |
| GET    | `/admin/users`               | User list         |
| PUT    | `/admin/users/:id/kyc`       | Update KYC status |
| GET    | `/admin/accounts`            | Account list      |
| PUT    | `/admin/accounts/:id/status` | Update status     |
| GET    | `/admin/payouts`             | Payout list       |
| PUT    | `/admin/payouts/:id/process` | Process payout    |
| GET    | `/admin/config/pricing`      | Pricing config    |
| POST   | `/admin/coupons`             | Create coupon     |

## 🛠️ Technology Stack

### Backend

- **NestJS 10.3** - Node.js framework
- **Prisma 5.8** - ORM with PostgreSQL
- **Supabase JWT** - Authentication
- **TwelveData** - Real-time market data
- **Redis (Upstash)** - Caching & rate limiting
- **Stripe + Razorpay** - Payment processing
- **class-validator** - DTO validation

### Frontend

- **Next.js 14** - React framework (App Router)
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Zustand** - State management
- **React Query** - Server state
- **Supabase SSR** - Auth helpers
- **lightweight-charts** - Trading charts
- **Recharts** - Analytics charts
- **React Hot Toast** - Notifications

## 📊 Challenge Rules

| Parameter        | Value      |
| ---------------- | ---------- |
| Daily Drawdown   | 5%         |
| Total Drawdown   | 10%        |
| Profit Target    | 5%         |
| Min Trading Days | 5          |
| Profit Split     | 80% trader |

## 🔐 Security

- JWT token validation via Supabase
- Rate limiting (100 req/min)
- Input validation with class-validator
- CORS restricted to localhost
- Admin role-based access control

## 📁 Project Structure

```
apps/api/src/
├── main.ts                 # Bootstrap
├── app.module.ts           # Root module
├── prisma/
│   ├── prisma.service.ts   # DB client
│   └── prisma.module.ts    # Global module
├── common/
│   ├── guards/
│   │   ├── supabase-auth.guard.ts
│   │   └── admin.guard.ts
│   └── decorators/
│       └── current-user.decorator.ts
├── auth/
│   ├── auth.module.ts
│   ├── auth.service.ts
│   ├── auth.controller.ts
│   └── dto/profile.dto.ts
├── market/
│   ├── market.module.ts
│   ├── market.controller.ts
│   ├── price.service.ts    # WebSocket price feed
│   └── twelvedata.service.ts
├── trading/
│   ├── trading.module.ts
│   ├── trading.service.ts  # Order execution
│   ├── rules-engine.service.ts
│   └── pending-order.processor.ts
├── accounts/
├── payments/
├── payouts/
├── analytics/
├── notifications/
└── admin/

apps/web/src/
├── app/
│   ├── page.tsx            # Landing page
│   ├── layout.tsx          # Root layout
│   ├── auth/               # Auth pages
│   ├── dashboard/          # Protected pages
│   └── challenge/          # Purchase flow
├── components/
│   ├── providers.tsx       # React Query
│   ├── auth-provider.tsx   # Supabase auth
│   ├── trading-chart.tsx   # Lightweight-charts
│   ├── order-ticket.tsx    # Order form
│   └── open-positions.tsx  # Positions list
├── lib/
│   ├── supabase.ts         # Supabase client
│   └── api.ts              # API client
├── stores/
│   ├── auth.ts
│   ├── account.ts
│   ├── price.ts
│   └── notification.ts
└── middleware.ts           # Route protection
```

## 📝 License

MIT License
