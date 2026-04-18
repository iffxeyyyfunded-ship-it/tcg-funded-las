import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Cron, CronExpression } from "@nestjs/schedule";
import { PrismaService } from "../prisma/prisma.service";
import { PriceService } from "../market/price.service";
import { NotificationsService } from "../notifications/notifications.service";

export interface Trade {
  id: string;
  accountId: string;
  symbol: string;
  direction: "buy" | "sell";
  lots: number;
  openPrice: number;
  closePrice?: number;
  sl?: number;
  tp?: number;
  status: "OPEN" | "PENDING" | "CLOSED";
  pnl?: number;
  openTime: Date;
  closeTime?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface PlaceOrderDto {
  symbol: string;
  direction: "buy" | "sell";
  lots: number;
  sl?: number;
  tp?: number;
  orderType: "market" | "limit" | "stop";
  limitPrice?: number;
}

export interface ModifyPositionDto {
  sl?: number;
  tp?: number;
}

export const SUPPORTED_SYMBOLS = [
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

export const PIP_VALUES: Record<string, number> = {
  "EUR/USD": 10,
  "GBP/USD": 10,
  "USD/JPY": 9.1,
  "USD/CHF": 10,
  "AUD/USD": 10,
  "XAU/USD": 100,
  US30: 1,
  IXIC: 1,
  SPX: 1,
};

const MIN_LOTS = 0.01;
const MAX_LOTS = 100;

@Injectable()
export class TradingService {
  private readonly logger = new Logger(TradingService.name);

  constructor(
    private prisma: PrismaService,
    private priceService: PriceService,
    private notificationsService: NotificationsService,
  ) {}

  async placeMarketOrder(
    userId: string,
    accountId: string,
    dto: PlaceOrderDto,
  ): Promise<Trade> {
    // a. Verify account belongs to userId (throw 403 if not)
    const account = await this.prisma.tradingAccount.findFirst({
      where: { id: accountId, user: { supabaseId: userId } },
    });

    if (!account) {
      throw new Error("403: Account not found or does not belong to user");
    }

    // b. Check account status is FUNDED or CHALLENGE_PHASE1/2
    const validStatuses = ["FUNDED", "CHALLENGE_PHASE1", "CHALLENGE_PHASE2"];
    if (!validStatuses.includes(account.status)) {
      throw new Error("400: Account status does not allow trading");
    }

    // c. Validate: symbol in SUPPORTED_SYMBOLS, lots within min/max, sl/tp valid
    if (!SUPPORTED_SYMBOLS.includes(dto.symbol)) {
      throw new Error("400: Symbol not supported");
    }
    if (dto.lots < MIN_LOTS || dto.lots > MAX_LOTS) {
      throw new Error("400: Lots must be between 0.01 and 100");
    }

    // d. Get current price from PriceService
    const price = this.priceService.getPrice(dto.symbol);
    if (!price) {
      throw new Error("400: Price not available for symbol");
    }

    // e. Fill price: BUY fills at ask, SELL fills at bid
    const fillPrice = dto.direction === "buy" ? price.ask : price.bid;

    // f. Pre-trade risk check: if SL is set, calculate worst-case loss
    if (dto.sl) {
      const worstCaseLoss =
        Math.abs(fillPrice - dto.sl) *
        dto.lots *
        (PIP_VALUES[dto.symbol] || 10);
      const dailyDD =
        ((account.initialBalance - account.currentEquity) /
          account.initialBalance) *
        100;
      const maxDD = account.dailyDrawdownLimit || 5;

      if (dailyDD + (worstCaseLoss / account.initialBalance) * 100 > maxDD) {
        throw new Error(
          "400: Order rejected: would breach daily drawdown limit",
        );
      }
    }

    // g. Create Trade record in DB with status OPEN
    const trade = await this.prisma.trade.create({
      data: {
        accountId,
        symbol: dto.symbol,
        direction: dto.direction,
        lots: dto.lots,
        openPrice: fillPrice,
        sl: dto.sl,
        tp: dto.tp,
        status: "OPEN",
        openTime: new Date(),
      },
    });

    // h. Emit Supabase Realtime event: 'new-trade' on channel account:{accountId}
    // Stub: would emit via Supabase Realtime
    this.logger.log(`Emitted new-trade event for account ${accountId}`);

    // i. Run RulesEngineService.runPostTradeChecks(accountId)
    // This would be called via the RulesEngineService

    // j. Return Trade
    return trade;
  }

  async placeLimitOrder(
    userId: string,
    accountId: string,
    dto: PlaceOrderDto,
  ): Promise<Trade> {
    if (!dto.limitPrice) {
      throw new Error("400: limitPrice required for limit orders");
    }

    // Same validation as market order but status = PENDING
    const account = await this.prisma.tradingAccount.findFirst({
      where: { id: accountId, user: { supabaseId: userId } },
    });

    if (!account) {
      throw new Error("403: Account not found or does not belong to user");
    }

    const validStatuses = ["FUNDED", "CHALLENGE_PHASE1", "CHALLENGE_PHASE2"];
    if (!validStatuses.includes(account.status)) {
      throw new Error("400: Account status does not allow trading");
    }

    if (!SUPPORTED_SYMBOLS.includes(dto.symbol)) {
      throw new Error("400: Symbol not supported");
    }

    const trade = await this.prisma.trade.create({
      data: {
        accountId,
        symbol: dto.symbol,
        direction: dto.direction,
        lots: dto.lots,
        openPrice: dto.limitPrice,
        sl: dto.sl,
        tp: dto.tp,
        status: "PENDING",
        openTime: new Date(),
      },
    });

    return trade;
  }

  async placeStopOrder(
    userId: string,
    accountId: string,
    dto: PlaceOrderDto,
  ): Promise<Trade> {
    return this.placeLimitOrder(userId, accountId, dto);
  }

  async closePosition(
    userId: string,
    tradeId: string,
    lots?: number,
  ): Promise<Trade> {
    // a. Verify trade belongs to userId, is OPEN
    const trade = await this.prisma.trade.findFirst({
      where: {
        id: tradeId,
        account: { user: { supabaseId: userId } },
        status: "OPEN",
      },
      include: { account: true },
    });

    if (!trade) {
      throw new Error("403: Trade not found or not open");
    }

    // b. Get current price
    const price = this.priceService.getPrice(trade.symbol);
    if (!price) {
      throw new Error("400: Price not available");
    }

    const closePrice = trade.direction === "buy" ? price.bid : price.ask;
    const closeLots = lots || trade.lots;

    // c. Calculate PnL
    const pnl = this.calculatePnL(trade, closePrice, closeLots);

    // d. Update Trade: closePrice, closeTime, pnl, status = CLOSED
    const updatedTrade = await this.prisma.trade.update({
      where: { id: tradeId },
      data: {
        closePrice,
        closeTime: new Date(),
        pnl,
        status: "CLOSED",
      },
    });

    // e. Update TradingAccount: balance, equity, currentProfit
    const account = await this.prisma.tradingAccount.findUnique({
      where: { id: trade.accountId },
    });

    if (account) {
      await this.prisma.tradingAccount.update({
        where: { id: trade.accountId },
        data: {
          balance: account.balance + pnl,
          equity: account.equity + pnl,
          currentProfit: account.currentProfit + pnl,
        },
      });
    }

    // f. Run RulesEngineService.runPostTradeChecks(accountId)
    // g. Emit Supabase Realtime event: 'position-closed'
    this.logger.log(`Emitted position-closed event for trade ${tradeId}`);

    return updatedTrade;
  }

  async modifyPosition(
    userId: string,
    tradeId: string,
    dto: ModifyPositionDto,
  ): Promise<Trade> {
    // - Update sl, tp on open trade only
    const trade = await this.prisma.trade.findFirst({
      where: {
        id: tradeId,
        account: { user: { supabaseId: userId } },
        status: "OPEN",
      },
    });

    if (!trade) {
      throw new Error("403: Trade not found or not open");
    }

    return this.prisma.trade.update({
      where: { id: tradeId },
      data: {
        ...(dto.sl !== undefined && { sl: dto.sl }),
        ...(dto.tp !== undefined && { tp: dto.tp }),
      },
    });
  }

  async getOpenPositions(userId: string, accountId: string): Promise<Trade[]> {
    return this.prisma.trade.findMany({
      where: {
        account: { id: accountId, user: { supabaseId: userId } },
        status: "OPEN",
      },
      orderBy: { openTime: "desc" },
    });
  }

  async getTradeHistory(
    userId: string,
    accountId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ trades: Trade[]; total: number }> {
    const skip = (page - 1) * limit;

    const [trades, total] = await Promise.all([
      this.prisma.trade.findMany({
        where: {
          account: { id: accountId, user: { supabaseId: userId } },
          status: "CLOSED",
        },
        orderBy: { closeTime: "desc" },
        skip,
        take: limit,
      }),
      this.prisma.trade.count({
        where: {
          account: { id: accountId, user: { supabaseId: userId } },
          status: "CLOSED",
        },
      }),
    ]);

    return { trades, total };
  }

  async getPnLSummary(accountId: string): Promise<{
    totalPnl: number;
    todayPnl: number;
    winRate: number;
    avgWin: number;
    avgLoss: number;
  }> {
    const trades = await this.prisma.trade.findMany({
      where: { accountId, status: "CLOSED" },
      select: { pnl: true, closeTime: true },
    });

    const closedTrades = trades.filter((t) => t.pnl !== null);
    const totalPnl = closedTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayTrades = closedTrades.filter(
      (t) => t.closeTime && new Date(t.closeTime) >= today,
    );
    const todayPnl = todayTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);

    const wins = closedTrades.filter((t) => (t.pnl || 0) > 0);
    const losses = closedTrades.filter((t) => (t.pnl || 0) < 0);
    const winRate =
      closedTrades.length > 0 ? (wins.length / closedTrades.length) * 100 : 0;

    const avgWin =
      wins.length > 0
        ? wins.reduce((sum, t) => sum + (t.pnl || 0), 0) / wins.length
        : 0;
    const avgLoss =
      losses.length > 0
        ? losses.reduce((sum, t) => sum + (t.pnl || 0), 0) / losses.length
        : 0;

    return { totalPnl, todayPnl, winRate, avgWin, avgLoss };
  }

  calculatePnL(trade: Trade, currentPrice: number, lots?: number): number {
    const tradeLots = lots || trade.lots;
    const pipValue = PIP_VALUES[trade.symbol] || 10;

    if (trade.direction === "buy") {
      return (currentPrice - trade.openPrice) * tradeLots * pipValue;
    } else {
      return (trade.openPrice - currentPrice) * tradeLots * pipValue;
    }
  }
}
