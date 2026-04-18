import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { PrismaService } from "../prisma/prisma.service";
import { PriceService } from "../market/price.service";
import { TradingService } from "./trading.service";

@Injectable()
export class PendingOrderProcessor {
  private readonly logger = new Logger(PendingOrderProcessor.name);

  constructor(
    private prisma: PrismaService,
    private priceService: PriceService,
    private tradingService: TradingService,
  ) {}

  @Cron("*/5 * * * * *") // Every 5 seconds
  async processPendingOrders(): Promise<void> {
    const pendingOrders = await this.prisma.trade.findMany({
      where: { status: "PENDING" },
      include: { account: true },
    });

    for (const order of pendingOrders) {
      try {
        const currentPrice = this.priceService.getPrice(order.symbol);
        if (!currentPrice) continue;

        const shouldFill = this.shouldFillOrder(order, currentPrice);

        if (shouldFill) {
          await this.prisma.trade.update({
            where: { id: order.id },
            data: { status: "OPEN", openTime: new Date() },
          });
          this.logger.log(`Filled pending order ${order.id}`);
        }
      } catch (error) {
        this.logger.error(`Error processing pending order ${order.id}`, error);
      }
    }
  }

  private shouldFillOrder(order: any, currentPrice: any): boolean {
    const orderPrice = order.openPrice;

    if (order.direction === "buy") {
      // For buy orders, fill when price goes up to or above limit
      return currentPrice.ask >= orderPrice;
    } else {
      // For sell orders, fill when price goes down to or below limit
      return currentPrice.bid <= orderPrice;
    }
  }

  @Cron("*/5 * * * * *") // Every 5 seconds - check SL/TP
  async checkAutoClosePositions(): Promise<void> {
    const openTrades = await this.prisma.trade.findMany({
      where: { status: "OPEN" },
      include: { account: true },
    });

    for (const trade of openTrades) {
      try {
        const currentPrice = this.priceService.getPrice(trade.symbol);
        if (!currentPrice) continue;

        const shouldClose = this.shouldAutoClose(trade, currentPrice);

        if (shouldClose) {
          await this.tradingService.closePosition(
            trade.account.user.supabaseId,
            trade.id,
          );
          this.logger.log(`Auto-closed trade ${trade.id} due to SL/TP`);
        }
      } catch (error) {
        this.logger.error(
          `Error checking auto-close for trade ${trade.id}`,
          error,
        );
      }
    }
  }

  private shouldAutoClose(trade: any, currentPrice: any): boolean {
    const midPrice = (currentPrice.bid + currentPrice.ask) / 2;

    if (trade.sl && trade.direction === "buy") {
      if (currentPrice.bid <= trade.sl) return true;
    }
    if (trade.sl && trade.direction === "sell") {
      if (currentPrice.ask >= trade.sl) return true;
    }
    if (trade.tp && trade.direction === "buy") {
      if (currentPrice.ask >= trade.tp) return true;
    }
    if (trade.tp && trade.direction === "sell") {
      if (currentPrice.bid <= trade.tp) return true;
    }

    return false;
  }
}
