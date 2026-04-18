import {
  Controller,
  Get,
  Param,
  Query,
  NotFoundException,
} from "@nestjs/common";
import { ApiTags, ApiOperation, ApiQuery } from "@nestjs/swagger";
import { PriceService } from "./price.service";
import { TwelveDataService, SYMBOLS_CONFIG } from "./twelvedata.service";

@ApiTags("market")
@Controller("market")
export class MarketController {
  constructor(
    private readonly priceService: PriceService,
    private readonly twelveDataService: TwelveDataService,
  ) {}

  @Get("prices")
  @ApiOperation({ summary: "Get all current prices" })
  getAllPrices() {
    const prices = this.priceService.getAllPrices();
    const result: Record<string, any> = {};

    for (const [symbol, price] of prices.entries()) {
      result[symbol] = {
        bid: price.bid,
        ask: price.ask,
        spread: price.spread,
        timestamp: price.timestamp,
      };
    }

    return result;
  }

  @Get("prices/:symbol")
  @ApiOperation({ summary: "Get price for a single symbol" })
  getPrice(@Param("symbol") symbol: string) {
    const price = this.priceService.getPrice(symbol);

    if (!price) {
      throw new NotFoundException(`Symbol ${symbol} not supported`);
    }

    return price;
  }

  @Get("candles")
  @ApiOperation({ summary: "Get OHLCV candles for a symbol" })
  @ApiQuery({ name: "symbol", required: true })
  @ApiQuery({
    name: "interval",
    required: false,
    enum: ["1min", "5min", "15min", "1h", "4h", "1day"],
  })
  @ApiQuery({ name: "outputsize", required: false, type: Number })
  async getCandles(
    @Query("symbol") symbol: string,
    @Query("interval") interval: string = "1h",
    @Query("outputsize") outputsize: number = 50,
  ) {
    if (outputsize > 500) outputsize = 500;

    const candles = await this.twelveDataService.getCandles(
      symbol,
      interval,
      outputsize,
    );
    return candles;
  }

  @Get("symbols")
  @ApiOperation({ summary: "Get all supported symbols with metadata" })
  getSymbols() {
    return SYMBOLS_CONFIG.map((symbol) => ({
      name: symbol.name,
      displayName: symbol.displayName,
      category: symbol.category,
      pipValue: symbol.pipValue,
      minLots: symbol.minLots,
      maxLots: symbol.maxLots,
      lotStep: symbol.lotStep,
      spread: symbol.spread,
    }));
  }

  @Get("symbol/:symbol/info")
  @ApiOperation({ summary: "Get detailed symbol info with current price" })
  getSymbolInfo(@Param("symbol") symbol: string) {
    const symbolInfo = SYMBOLS_CONFIG.find(
      (s) => s.name === symbol || s.displayName === symbol,
    );

    if (!symbolInfo) {
      throw new NotFoundException(`Symbol ${symbol} not found`);
    }

    const price = this.priceService.getPrice(symbolInfo.displayName);

    // Determine session status (simplified)
    const now = new Date();
    const hour = now.getUTCHours();
    const isMarketOpen = hour >= 8 && hour < 22; // Simplified market hours

    return {
      ...symbolInfo,
      currentPrice: price
        ? {
            bid: price.bid,
            ask: price.ask,
            spread: price.spread,
            timestamp: price.timestamp,
          }
        : null,
      sessionStatus: isMarketOpen ? "open" : "closed",
    };
  }
}
