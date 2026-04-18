import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createClient, RedisClientType } from "redis";

export interface Candle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SymbolInfo {
  name: string;
  displayName: string;
  category: string;
  pipValue: number;
  minLots: number;
  maxLots: number;
  lotStep: number;
  spread: number;
}

export const SYMBOLS_CONFIG: SymbolInfo[] = [
  {
    name: "EURUSD",
    displayName: "EUR/USD",
    category: "forex",
    pipValue: 10,
    minLots: 0.01,
    maxLots: 100,
    lotStep: 0.01,
    spread: 0.00015,
  },
  {
    name: "GBPUSD",
    displayName: "GBP/USD",
    category: "forex",
    pipValue: 10,
    minLots: 0.01,
    maxLots: 100,
    lotStep: 0.01,
    spread: 0.0002,
  },
  {
    name: "USDJPY",
    displayName: "USD/JPY",
    category: "forex",
    pipValue: 9.1,
    minLots: 0.01,
    maxLots: 100,
    lotStep: 0.01,
    spread: 0.015,
  },
  {
    name: "USDCHF",
    displayName: "USD/CHF",
    category: "forex",
    pipValue: 10,
    minLots: 0.01,
    maxLots: 100,
    lotStep: 0.01,
    spread: 0.0002,
  },
  {
    name: "AUDUSD",
    displayName: "AUD/USD",
    category: "forex",
    pipValue: 10,
    minLots: 0.01,
    maxLots: 100,
    lotStep: 0.01,
    spread: 0.0002,
  },
  {
    name: "XAUUSD",
    displayName: "Gold",
    category: "metals",
    pipValue: 100,
    minLots: 0.01,
    maxLots: 50,
    lotStep: 0.01,
    spread: 0.3,
  },
  {
    name: "US30",
    displayName: "Dow Jones",
    category: "indices",
    pipValue: 1,
    minLots: 0.1,
    maxLots: 20,
    lotStep: 0.1,
    spread: 2,
  },
  {
    name: "NAS100",
    displayName: "NASDAQ 100",
    category: "indices",
    pipValue: 1,
    minLots: 0.1,
    maxLots: 20,
    lotStep: 0.1,
    spread: 1,
  },
  {
    name: "SPX500",
    displayName: "S&P 500",
    category: "indices",
    pipValue: 1,
    minLots: 0.1,
    maxLots: 20,
    lotStep: 0.1,
    spread: 1,
  },
];

@Injectable()
export class TwelveDataService {
  private readonly logger = new Logger(TwelveDataService.name);
  private redisClient: RedisClientType | null = null;
  private apiUsageToday = 0;
  private apiUsageMinute = 0;
  private lastResetDate: string = "";

  constructor(private configService: ConfigService) {
    this.connectRedis();
  }

  private async connectRedis(): Promise<void> {
    const redisUrl = this.configService.get<string>("UPSTASH_REDIS_URL");
    if (!redisUrl) return;

    try {
      this.redisClient = createClient({ url: redisUrl });
      await this.redisClient.connect();
    } catch (error) {
      this.logger.warn("Failed to connect to Redis", error);
    }
  }

  private async checkRateLimit(creditsNeeded: number): Promise<boolean> {
    const today = new Date().toISOString().split("T")[0];

    // Reset daily counter
    if (today !== this.lastResetDate) {
      this.lastResetDate = today;
      this.apiUsageToday = 0;
      this.apiUsageMinute = 0;
    }

    // Free tier: 800 credits/day, 8 credits/minute
    const dailyLimit = 800;
    const minuteLimit = 8;

    if (this.apiUsageToday + creditsNeeded > dailyLimit) {
      this.logger.warn("Daily API limit reached");
      return false;
    }

    if (this.apiUsageMinute + creditsNeeded > minuteLimit) {
      this.logger.warn("Minute API limit reached");
      return false;
    }

    this.apiUsageToday += creditsNeeded;
    this.apiUsageMinute += creditsNeeded;

    // Track in Upstash
    if (this.redisClient) {
      await this.redisClient.setEx(
        `api:twelvedata:count:${today}`,
        86400,
        String(this.apiUsageToday),
      );
    }

    return true;
  }

  async getCandles(
    symbol: string,
    interval: string = "1h",
    outputsize: number = 50,
  ): Promise<Candle[]> {
    const cacheKey = `candles:${symbol}:${interval}:${outputsize}`;

    // Check cache
    if (this.redisClient) {
      const cached = await this.redisClient.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    }

    // Check rate limit
    if (!(await this.checkRateLimit(5))) {
      throw new Error("Rate limit exceeded");
    }

    const apiKey = this.configService.get<string>("TWELVEDATA_API_KEY");
    if (!apiKey) {
      throw new Error("TWELVEDATA_API_KEY not configured");
    }

    const url = `https://api.twelvedata.com/time_series?symbol=${symbol}&interval=${interval}&outputsize=${outputsize}&apikey=${apiKey}`;

    try {
      const response = await fetch(url);
      const data = await response.json();

      if (data.code === 400 || data.code === 429) {
        throw new Error(data.message || "API error");
      }

      const candles: Candle[] = (data.values || []).map((v: any) => ({
        timestamp: new Date(v.datetime).getTime(),
        open: parseFloat(v.open),
        high: parseFloat(v.high),
        low: parseFloat(v.low),
        close: parseFloat(v.close),
        volume: parseInt(v.volume) || 0,
      }));

      // Cache for 60s
      if (this.redisClient) {
        await this.redisClient.setEx(cacheKey, 60, JSON.stringify(candles));
      }

      return candles;
    } catch (error) {
      this.logger.error(`Failed to fetch candles for ${symbol}`, error);
      throw error;
    }
  }

  async getQuote(
    symbol: string,
  ): Promise<{ bid: number; ask: number; spread: number }> {
    const cacheKey = `quote:${symbol}`;

    // Check cache
    if (this.redisClient) {
      const cached = await this.redisClient.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    }

    // Check rate limit
    if (!(await this.checkRateLimit(1))) {
      throw new Error("Rate limit exceeded");
    }

    const apiKey = this.configService.get<string>("TWELVEDATA_API_KEY");
    if (!apiKey) {
      throw new Error("TWELVEDATA_API_KEY not configured");
    }

    const url = `https://api.twelvedata.com/price?symbol=${symbol}&apikey=${apiKey}`;

    try {
      const response = await fetch(url);
      const data = await response.json();

      if (data.code) {
        throw new Error(data.message || "API error");
      }

      const midPrice = parseFloat(data.price);
      const symbolConfig = SYMBOLS_CONFIG.find(
        (s) => s.name === symbol || s.displayName === symbol,
      );
      const spread = symbolConfig?.spread || 0.0001;

      const quote = {
        bid: midPrice - spread / 2,
        ask: midPrice + spread / 2,
        spread,
      };

      // Cache for 10s
      if (this.redisClient) {
        await this.redisClient.setEx(cacheKey, 10, JSON.stringify(quote));
      }

      return quote;
    } catch (error) {
      this.logger.error(`Failed to fetch quote for ${symbol}`, error);
      throw error;
    }
  }

  getSymbolsInfo(): SymbolInfo[] {
    return SYMBOLS_CONFIG;
  }

  getSymbolInfo(symbol: string): SymbolInfo | undefined {
    return SYMBOLS_CONFIG.find(
      (s) => s.name === symbol || s.displayName === symbol,
    );
  }
}
