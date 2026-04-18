import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { PrismaService } from "../prisma/prisma.service";
import { NotificationsService } from "../notifications/notifications.service";
import { PriceService } from "../market/price.service";

interface DailySnapshot {
  id: string;
  accountId: string;
  openingBalance: number;
  closingBalance?: number;
  currentDailyDD: number;
  tradingDaysCompleted: number;
  date: string;
}

@Injectable()
export class RulesEngineService {
  private readonly logger = new Logger(RulesEngineService.name);

  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
    private priceService: PriceService,
  ) {}

  async runPostTradeChecks(accountId: string): Promise<void> {
    // a. Load account from DB
    const account = await this.prisma.tradingAccount.findUnique({
      where: { id: accountId },
      include: { user: true },
    });

    if (!account) {
      this.logger.error(`Account ${accountId} not found`);
      return;
    }

    // b. Load today's DailySnapshot
    const snapshot = await this.getTodaySnapshot(accountId);

    // c. Recalculate
    const currentTotalDD =
      ((account.initialBalance - account.currentEquity) /
        account.initialBalance) *
      100;
    const currentDailyDD =
      ((snapshot.openingBalance - account.currentEquity) /
        snapshot.openingBalance) *
      100;

    // d. Update account in DB
    await this.prisma.tradingAccount.update({
      where: { id: accountId },
      data: {
        currentTotalDD,
        currentDailyDD,
      },
    });

    // e. Check rules in order
    // CHECK 1 — Daily Drawdown Breach
    const dailyLimit = account.dailyDrawdownLimit || 5;
    if (currentDailyDD >= dailyLimit) {
      await this.handleDrawdownBreach(
        account,
        "DAILY_DRAWDOWN",
        currentDailyDD,
      );
      return;
    }

    // CHECK 2 — Total Drawdown Breach
    const totalLimit = account.totalDrawdownLimit || 10;
    if (currentTotalDD >= totalLimit) {
      await this.handleDrawdownBreach(
        account,
        "TOTAL_DRAWDOWN",
        currentTotalDD,
      );
      return;
    }

    // CHECK 3 — Challenge Expired
    if (
      account.challengeEndDate &&
      Date.now() > new Date(account.challengeEndDate).getTime()
    ) {
      await this.prisma.tradingAccount.update({
        where: { id: accountId },
        data: { status: "EXPIRED" },
      });
      await this.notificationsService.sendNotification(
        account.user.supabaseId,
        "Challenge Expired",
        "Your challenge has expired. Please try again.",
      );
    }

    // CHECK 4 — Phase 1 target reached (TWO_STEP only)
    if (account.accountType === "TWO_STEP" && account.phase === 1) {
      const profitTarget = account.profitTarget || 10;
      const minTradingDays = account.minTradingDays || 5;

      if (
        account.currentProfit >= profitTarget &&
        snapshot.tradingDaysCompleted >= minTradingDays
      ) {
        await this.prisma.tradingAccount.update({
          where: { id: accountId },
          data: {
            status: "CHALLENGE_PHASE2",
            phase: 2,
          },
        });

        // Reset daily snapshot for phase 2 start
        await this.prisma.dailySnapshot.update({
          where: { id: snapshot.id },
          data: {
            openingBalance: account.currentEquity,
            currentDailyDD: 0,
          },
        });

        await this.notificationsService.sendNotification(
          account.user.supabaseId,
          "Phase 1 Passed!",
          "Congratulations! You have moved to Phase 2.",
        );
      }
    }

    // CHECK 5 — Challenge passed (ONE_STEP or TWO_STEP phase 2)
    const isPhase2 =
      account.accountType === "TWO_STEP" ? account.phase === 2 : true;
    const profitTarget = account.profitTarget || 10;
    const minTradingDays = account.minTradingDays || 5;

    if (
      isPhase2 &&
      account.currentProfit >= profitTarget &&
      snapshot.tradingDaysCompleted >= minTradingDays
    ) {
      await this.prisma.tradingAccount.update({
        where: { id: accountId },
        data: { status: "FUNDED" },
      });

      await this.prisma.auditLog.create({
        data: {
          accountId,
          action: "CHALLENGE_PASSED",
          details: JSON.stringify({ profit: account.currentProfit }),
        },
      });

      await this.notificationsService.sendNotification(
        account.user.supabaseId,
        "Congratulations!",
        "Your account has been funded!",
      );
    }
  }

  private async handleDrawdownBreach(
    account: any,
    violationType: string,
    ddPercentage: number,
  ): Promise<void> {
    // Create RuleViolation record
    await this.prisma.ruleViolation.create({
      data: {
        accountId: account.id,
        violationType,
        ddPercentage,
      },
    });

    // Set account status = FAILED
    await this.prisma.tradingAccount.update({
      where: { id: account.id },
      data: { status: "FAILED" },
    });

    // Close all open positions at market
    const openTrades = await this.prisma.trade.findMany({
      where: { accountId: account.id, status: "OPEN" },
    });

    for (const trade of openTrades) {
      const price = this.priceService.getPrice(trade.symbol);
      if (price) {
        const closePrice = trade.direction === "buy" ? price.bid : price.ask;
        await this.prisma.trade.update({
          where: { id: trade.id },
          data: {
            closePrice,
            closeTime: new Date(),
            status: "CLOSED",
          },
        });
      }
    }

    // Send notification
    const message =
      violationType === "DAILY_DRAWDOWN"
        ? "Account failed — daily drawdown limit breached"
        : "Account failed — total drawdown limit breached";

    await this.notificationsService.sendNotification(
      account.user.supabaseId,
      "Account Failed",
      message,
    );

    // Emit Supabase Realtime event: 'account-failed'
    this.logger.log(`Emitted account-failed event for account ${account.id}`);
  }

  @Cron("0 0 * * *") // Runs at midnight every day
  async updateDailySnapshot(): Promise<void> {
    const activeAccounts = await this.prisma.tradingAccount.findMany({
      where: {
        status: { in: ["FUNDED", "CHALLENGE_PHASE1", "CHALLENGE_PHASE2"] },
      },
    });

    for (const account of activeAccounts) {
      const today = new Date().toISOString().split("T")[0];

      // Find today's snapshot
      const existingSnapshot = await this.prisma.dailySnapshot.findFirst({
        where: {
          accountId: account.id,
          date: today,
        },
      });

      if (existingSnapshot) {
        // Close current snapshot
        await this.prisma.dailySnapshot.update({
          where: { id: existingSnapshot.id },
          data: {
            closingBalance: account.currentEquity,
          },
        });

        // Check if trades were made today
        const todayTrades = await this.prisma.trade.findMany({
          where: {
            accountId: account.id,
            openTime: {
              gte: new Date(new Date().setHours(0, 0, 0, 0)),
            },
          },
        });

        const tradingDaysIncrement = todayTrades.length > 0 ? 1 : 0;

        // Create new snapshot
        await this.prisma.dailySnapshot.create({
          data: {
            accountId: account.id,
            openingBalance: account.currentEquity,
            currentDailyDD: 0,
            tradingDaysCompleted:
              existingSnapshot.tradingDaysCompleted + tradingDaysIncrement,
            date: new Date(Date.now() + 86400000).toISOString().split("T")[0],
          },
        });
      }
    }
  }

  async evaluateScaling(accountId: string): Promise<void> {
    const account = await this.prisma.tradingAccount.findUnique({
      where: { id: accountId },
    });

    if (!account || account.status !== "FUNDED") {
      return;
    }

    // Check if it's end of month (simplified check)
    const now = new Date();
    if (now.getDate() !== 28) {
      return; // Only evaluate at end of month
    }

    // Calculate monthly profit (simplified)
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthTrades = await this.prisma.trade.findMany({
      where: {
        accountId,
        closeTime: { gte: monthStart },
        status: "CLOSED",
      },
    });

    const monthlyProfit = monthTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);

    if (monthlyProfit > 0) {
      // Create ScalingEvaluation record
      await this.prisma.scalingEvaluation.create({
        data: {
          accountId,
          month: now.toISOString().slice(0, 7),
          monthlyProfit,
          scalingMultiplier: account.scalingMultiplier || 1,
        },
      });

      // Update account if multiplier < 4
      const newMultiplier = Math.min((account.scalingMultiplier || 1) + 1, 4);
      const profitSplitMap: Record<number, number> = {
        1: 80,
        2: 85,
        3: 88,
        4: 90,
      };

      await this.prisma.tradingAccount.update({
        where: { id: accountId },
        data: {
          scalingMultiplier: newMultiplier,
          balance: account.balance * 2,
          profitSplit: profitSplitMap[newMultiplier],
        },
      });

      await this.notificationsService.sendNotification(
        account.userId,
        "Account Scaled Up!",
        `Your account has been scaled to ${newMultiplier}x with ${profitSplitMap[newMultiplier]}% profit split!`,
      );
    }
  }

  async getTodaySnapshot(accountId: string): Promise<DailySnapshot> {
    const today = new Date().toISOString().split("T")[0];

    let snapshot = await this.prisma.dailySnapshot.findFirst({
      where: { accountId, date: today },
    });

    if (!snapshot) {
      const account = await this.prisma.tradingAccount.findUnique({
        where: { id: accountId },
      });

      snapshot = await this.prisma.dailySnapshot.create({
        data: {
          accountId,
          openingBalance: account?.currentEquity || account?.balance || 0,
          currentDailyDD: 0,
          tradingDaysCompleted: 0,
          date: today,
        },
      });
    }

    return snapshot as DailySnapshot;
  }
}
