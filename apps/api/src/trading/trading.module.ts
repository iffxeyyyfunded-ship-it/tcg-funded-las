import { Module } from "@nestjs/common";
import { TradingService } from "./trading.service";
import { RulesEngineService } from "./rules-engine.service";
import { PendingOrderProcessor } from "./pending-order.processor";
import { MarketModule } from "../market/market.module";
import { NotificationsModule } from "../notifications/notifications.module";

@Module({
  imports: [MarketModule, NotificationsModule],
  providers: [TradingService, RulesEngineService, PendingOrderProcessor],
  exports: [TradingService, RulesEngineService],
})
export class TradingModule {}
