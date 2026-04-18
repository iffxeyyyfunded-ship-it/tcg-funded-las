import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
  Global,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import WebSocket from "ws";
import { createClient, RedisClientType } from "redis";

export interface Price {
  symbol: string;
  bid: number;
  ask: number;
  spread: number;
  timestamp: number;
}

const SUPPORTED_SYMBOLS = [
  "EUR/USD",
  "GBP/USD",
  "USD/JPY",
  "USD/CHF",
  "AUD/USD",
  "XAU/USD",
  "US30",
  "IXIC",
  "SPX",
];

const SPREAD_CONFIG: Record<string, number> = {
  "EUR/USD": 0.00015, // 1.5 pips
  "GBP/USD": 0.0002, // 2 pips
  "USD/JPY": 0.015, // 1.5 pips
  "USD/CHF": 0.0002, // 2 pips
  "AUD/USD": 0.0002, // 2 pips
  "XAU/USD": 0.3, // $0.30 for gold
  US30: 2, // 2 points
  IXIC: 1, // 1 point
  SPX: 1, // 1 point
};

@Injectable()
@Global()
export class PriceService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PriceService.name);
  private prices = new Map<string, Price>();
  private ws: WebSocket | null = null;
  private redisClient: RedisClientType | null = null;
  private reconnectAttempts = 0;
  private maxReconnectDelay = 30000;
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private syncInterval: NodeJS.Timeout | null = null;
  private restFallbackInterval: NodeJS.Timeout | null = null;
  private isConnected = false;

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    await this.connectWebSocket();
    await this.connectRedis();
    this.startSyncInterval();
    this.startRestFallback();
  }

  async onModuleDestroy() {
    this.stopHeartbeat();
    this.stopSyncInterval();
    this.stopRestFallback();
    this.closeWebSocket();
    if (this.redisClient) {
      await this.redisClient.quit();
    }
  }

  private async connectWebSocket(): Promise<void> {
    const apiKey = this.configService.get<string>("TWELVEDATA_API_KEY");
    if (!apiKey) {
      this.logger.warn("TWELVEDATA_API_KEY not configured, using mock prices");
      this.initializeMockPrices();
      return;
    }

    const url = `wss://ws.twelvedata.com/v1/quotes/price?apikey=${apiKey}`;

    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(url);

      this.ws.on("open", () => {
        this.logger.log("WebSocket connected");
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.subscribeToSymbols();
        this.startHeartbeat();
        resolve();
      });

      this.ws.on("message", (data: WebSocket.Data) => {
        this.handleMessage(data.toString());
      });

      this.ws.on("close", () => {
        this.logger.warn("WebSocket disconnected");
        this.isConnected = false;
        this.stopHeartbeat();
        this.scheduleReconnect();
      });

      this.ws.on("error", (error) => {
        this.logger.error("WebSocket error", error);
        reject(error);
      });
    });
  }

  private subscribeToSymbols(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const symbols = SUPPORTED_SYMBOLS.join(",");
    const message = JSON.stringify({
      action: "subscribe",
      params: { symbols },
    });

    this.ws.send(message);
    this.logger.log(`Subscribed to symbols: ${symbols}`);
  }

  private handleMessage(data: string): void {
    try {
      const message = JSON.parse(data);

      if (message.type === "subscribe" || message.type === "unsubscribe") {
        return; // Subscription confirmation
      }

      if (message.symbol && message.price) {
        const symbol = message.symbol;
        const midPrice = parseFloat(message.price);
        const spread = SPREAD_CONFIG[symbol] || 0.0001;

        const price: Price = {
          symbol,
          bid: midPrice - spread / 2,
          ask: midPrice + spread / 2,
          spread,
          timestamp: Date.now(),
        };

        this.prices.set(symbol, price);
      }
    } catch (error) {
      this.logger.error("Failed to parse WebSocket message", error);
    }
  }

  private scheduleReconnect(): void {
    const delay = Math.min(
      1000 * Math.pow(2, this.reconnectAttempts),
      this.maxReconnectDelay,
    );
    this.reconnectAttempts++;

    this.logger.log(
      `Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`,
    );

    setTimeout(() => {
      this.connectWebSocket().catch((err) => {
        this.logger.error("Reconnect failed", err);
      });
    }, delay);
  }

  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.ping();
      }
    }, 30000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  private closeWebSocket(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private async connectRedis(): Promise<void> {
    const redisUrl = this.configService.get<string>("UPSTASH_REDIS_URL");
    if (!redisUrl) {
      this.logger.warn("UPSTASH_REDIS_URL not configured, skipping Redis sync");
      return;
    }

    try {
      this.redisClient = createClient({ url: redisUrl });
      await this.redisClient.connect();
      this.logger.log("Connected to Upstash Redis");
    } catch (error) {
      this.logger.warn(
        "Failed to connect to Redis, graceful degradation",
        error,
      );
      this.redisClient = null;
    }
  }

  private startSyncInterval(): void {
    // Every 5s, write all prices to Redis with 10s TTL
    this.syncInterval = setInterval(async () => {
      if (!this.redisClient) return;

      try {
        for (const [symbol, price] of this.prices.entries()) {
          const key = `price:${symbol}`;
          await this.redisClient.setEx(key, 10, JSON.stringify(price));
        }
      } catch (error) {
        this.logger.error("Failed to sync prices to Redis", error);
      }
    }, 5000);
  }

  private stopSyncInterval(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  private startRestFallback(): void {
    // Every 60s, fetch latest prices via TwelveData REST API
    this.restFallbackInterval = setInterval(async () => {
      if (this.isConnected) return; // Only use REST when WS is disconnected
      await this.fetchRestPrices();
    }, 60000);
  }

  private stopRestFallback(): void {
    if (this.restFallbackInterval) {
      clearInterval(this.restFallbackInterval);
      this.restFallbackInterval = null;
    }
  }

  private async fetchRestPrices(): Promise<void> {
    const apiKey = this.configService.get<string>("TWELVEDATA_API_KEY");
    if (!apiKey) return;

    const symbols = SUPPORTED_SYMBOLS.join(",");
    const url = `https://api.twelvedata.com/price?symbol=${symbols}&apikey=${apiKey}`;

    try {
      const response = await fetch(url);
      const data = await response.json();

      if (data.data && Array.isArray(data.data)) {
        for (const item of data.data) {
          if (item.symbol && item.price) {
            const symbol = item.symbol;
            const midPrice = parseFloat(item.price);
            const spread = SPREAD_CONFIG[symbol] || 0.0001;

            const price: Price = {
              symbol,
              bid: midPrice - spread / 2,
              ask: midPrice + spread / 2,
              spread,
              timestamp: Date.now(),
            };

            this.prices.set(symbol, price);
          }
        }
        this.logger.log("Updated prices from REST API");
      }
    } catch (error) {
      this.logger.error("Failed to fetch REST prices", error);
    }
  }

  private initializeMockPrices(): void {
    // Initialize with mock prices for development
    const mockPrices: Record<string, number> = {
      "EUR/USD": 1.085,
      "GBP/USD": 1.265,
      "USD/JPY": 149.5,
      "USD/CHF": 0.882,
      "AUD/USD": 0.658,
      "XAU/USD": 2025.0,
      US30: 38500,
      IXIC: 15600,
      SPX: 4900,
    };

    for (const [symbol, price] of Object.entries(mockPrices)) {
      const spread = SPREAD_CONFIG[symbol] || 0.0001;
      this.prices.set(symbol, {
        symbol,
        bid: price - spread / 2,
        ask: price + spread / 2,
        spread,
        timestamp: Date.now(),
      });
    }
  }

  // Public methods
  getPrice(symbol: string): Price | null {
    return this.prices.get(symbol) || null;
  }

  getAllPrices(): Map<string, Price> {
    return new Map(this.prices);
  }

  getSymbols(): string[] {
    return [...SUPPORTED_SYMBOLS];
  }
}
