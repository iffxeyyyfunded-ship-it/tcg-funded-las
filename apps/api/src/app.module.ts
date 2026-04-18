import { Module, Global } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ThrottlerModule } from "@nestjs/throttler";
import { ScheduleModule } from "@nestjs/schedule";
import { PrismaModule } from "./prisma/prisma.module";
import { AuthModule } from "./auth/auth.module";
import { TradingModule } from "./trading/trading.module";
import { MarketModule } from "./market/market.module";
import { AccountsModule } from "./accounts/accounts.module";
import { PaymentsModule } from "./payments/payments.module";
import { PayoutsModule } from "./payouts/payouts.module";
import { AnalyticsModule } from "./analytics/analytics.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { AdminModule } from "./admin/admin.module";

@Module({
  imports: [
    // ConfigModule (global, loads .env)
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ".env",
    }),
    // ThrottlerModule (rate limiting: 100 req/min per IP)
    ThrottlerModule.forRoot([
      {
        name: "short",
        ttl: 60000,
        limit: 100,
      },
    ]),
    // ScheduleModule for cron jobs
    ScheduleModule.forRoot(),
    // PrismaModule (global)
    PrismaModule,
    // Feature modules
    AuthModule,
    TradingModule,
    MarketModule,
    AccountsModule,
    PaymentsModule,
    PayoutsModule,
    AnalyticsModule,
    NotificationsModule,
    AdminModule,
  ],
})
export class AppModule {}
