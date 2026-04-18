import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { createClient, RedisClientType } from "redis";

@Injectable()
export class AnalyticsService {
  private redisClient: RedisClientType | null = null;

  constructor(private prisma: PrismaService) {
    this.connectRedis();
  }

  private async connectRedis() {
    try {
      const { ConfigService } = await import("@nestjs/config");
      const configService = new ConfigService();
      const redisUrl = configService.get<string>("UPSTASH_REDIS_URL");

      if (redisUrl) {
        this.redisClient = createClient({ url: redisUrl });
        await this.redisClient.connect();
      }
    } catch (error) {
      console.warn("Redis not connected, skipping cache");
    }
  }

  async getEquityCurve(accountId: string, days: number = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const snapshots = await this.prisma.dailySnapshot.findMany({
      where: {
        accountId,
        date: { gte: startDate.toISOString().split("T")[0] },
      },
      orderBy: { date: "asc" },
    });

    return snapshots.map((s) => ({
      date: s.date,
      equity: s.closingBalance || s.openingBalance,
      balance: s.openingBalance,
      dailyPnl: s.closingBalance ? s.closingBalance - s.openingBalance : 0,
    }));
  }

  async getStats(accountId: string) {
    const cacheKey = `stats:${accountId}`;

    // Check cache
    if (this.redisClient) {
      const cached = await this.redisClient.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    }

    const trades = await this.prisma.trade.findMany({
      where: { accountId, status: "CLOSED" },
    });

    const winningTrades = trades.filter((t) => (t.pnl || 0) > 0);
    const losingTrades = trades.filter((t) => (t.pnl || 0) < 0);

    const totalTrades = trades.length;
    const winRate =
      totalTrades > 0 ? (winningTrades.length / totalTrades) * 100 : 0;

    const grossWin = winningTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
    const grossLoss = Math.abs(
      losingTrades.reduce((sum, t) => sum + (t.pnl || 0), 0),
    );
    const profitFactor =
      grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 999 : 0;

    const avgWin =
      winningTrades.length > 0 ? grossWin / winningTrades.length : 0;
    const avgLoss =
      losingTrades.length > 0 ? grossLoss / losingTrades.length : 0;

    // Calculate max drawdown
    let maxDrawdown = 0;
    let peak = 0;
    for (const trade of trades.sort(
      (a, b) =>
        new Date(a.closeTime!).getTime() - new Date(b.closeTime!).getTime(),
    )) {
      peak += trade.pnl || 0;
      const dd = peak > 0 ? Math.abs(Math.min(0, peak)) / peak : 0;
      maxDrawdown = Math.max(maxDrawdown, dd);
    }

    // Best/worst trades
    const bestTrade = trades.reduce(
      (best, t) => (!best || (t.pnl || 0) > (best.pnl || 0) ? t : best),
      null as any,
    );
    const worstTrade = trades.reduce(
      (worst, t) => (!worst || (t.pnl || 0) < (worst.pnl || 0) ? t : worst),
      null as any,
    );

    // Average hold time
    let avgHoldTime = 0;
    const tradesWithTimes = trades.filter((t) => t.openTime && t.closeTime);
    if (tradesWithTimes.length > 0) {
      const totalMinutes = tradesWithTimes.reduce((sum, t) => {
        const diff =
          new Date(t.closeTime!).getTime() - new Date(t.openTime).getTime();
        return sum + diff / (1000 * 60);
      }, 0);
      avgHoldTime = totalMinutes / tradesWithTimes.length;
    }

    // Most traded symbol
    const symbolCounts: Record<string, number> = {};
    for (const trade of trades) {
      symbolCounts[trade.symbol] = (symbolCounts[trade.symbol] || 0) + 1;
    }
    const mostTradedSymbol =
      Object.entries(symbolCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "N/A";

    // Trading days count
    const tradingDays = new Set(
      trades.map((t) => new Date(t.openTime).toISOString().split("T")[0]),
    ).size;

    const stats = {
      totalTrades,
      winningTrades: winningTrades.length,
      losingTrades: losingTrades.length,
      winRate,
      avgWin,
      avgLoss,
      profitFactor,
      maxDrawdown: maxDrawdown * 100,
      bestTrade: bestTrade?.pnl || 0,
      worstTrade: worstTrade?.pnl || 0,
      avgHoldTime: Math.round(avgHoldTime),
      mostTradedSymbol,
      tradingDaysCount: tradingDays,
    };

    // Cache for 5 minutes
    if (this.redisClient) {
      await this.redisClient.setEx(cacheKey, 300, JSON.stringify(stats));
    }

    return stats;
  }

  async getHeatmap(accountId: string) {
    const trades = await this.prisma.trade.findMany({
      where: { accountId, status: "CLOSED" },
      select: { openTime: true, pnl: true },
    });

    // Initialize 7 days x 24 hours grid
    const heatmap: Record<string, { trades: number; avgPnl: number }> = {};

    for (let day = 0; day < 7; day++) {
      for (let hour = 0; hour < 24; hour++) {
        heatmap[`${day}-${hour}`] = { trades: 0, avgPnl: 0 };
      }
    }

    const hourPnl: Record<string, { total: number; count: number }> = {};

    for (const trade of trades) {
      if (!trade.openTime) continue;
      const date = new Date(trade.openTime);
      const day = date.getDay(); // 0 = Sunday
      const hour = date.getHours();

      // Only weekdays
      if (day >= 1 && day <= 5) {
        const key = `${day}-${hour}`;
        if (!hourPnl[key]) {
          hourPnl[key] = { total: 0, count: 0 };
        }
        hourPnl[key].total += trade.pnl || 0;
        hourPnl[key].count++;
      }
    }

    // Calculate averages
    for (const [key, data] of Object.entries(hourPnl)) {
      heatmap[key] = {
        trades: data.count,
        avgPnl: data.count > 0 ? data.total / data.count : 0,
      };
    }

    return heatmap;
  }

  async getSymbolBreakdown(accountId: string) {
    const trades = await this.prisma.trade.findMany({
      where: { accountId, status: "CLOSED" },
    });

    const symbolData: Record<
      string,
      { trades: number; totalPnl: number; wins: number }
    > = {};

    for (const trade of trades) {
      if (!symbolData[trade.symbol]) {
        symbolData[trade.symbol] = { trades: 0, totalPnl: 0, wins: 0 };
      }
      symbolData[trade.symbol].trades++;
      symbolData[trade.symbol].totalPnl += trade.pnl || 0;
      if ((trade.pnl || 0) > 0) {
        symbolData[trade.symbol].wins++;
      }
    }

    return Object.entries(symbolData)
      .map(([symbol, data]) => ({
        symbol,
        trades: data.trades,
        totalPnl: data.totalPnl,
        winRate: data.trades > 0 ? (data.wins / data.trades) * 100 : 0,
      }))
      .sort((a, b) => b.totalPnl - a.totalPnl);
  }

  async invalidateCache(accountId: string) {
    if (this.redisClient) {
      await this.redisClient.del(`stats:${accountId}`);
    }
  }
}
