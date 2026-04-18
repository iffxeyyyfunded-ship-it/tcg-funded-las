import { Module, Global } from "@nestjs/common";
import { MarketController } from "./market.controller";
import { PriceService } from "./price.service";
import { TwelveDataService } from "./twelvedata.service";

@Global()
@Module({
  controllers: [MarketController],
  providers: [PriceService, TwelveDataService],
  exports: [PriceService, TwelveDataService],
})
export class MarketModule {}
