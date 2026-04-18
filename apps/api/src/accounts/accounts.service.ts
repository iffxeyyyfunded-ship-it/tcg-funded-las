import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { PriceService } from "../market/price.service";

export interface TradingAccount {
  id: string;
  userId: string;
  accountType: string;
  phase: number;
  status: string;
  balance: number;
  initialBalance: number;
  currentEquity: number;
  currentProfit: number;
  dailyDrawdownLimit: number;
  totalDrawdownLimit: number;
  profitTarget: number;
  minTradingDays: number;
  currentDailyDD: number;
  currentTotalDD: number;
  scalingMultiplier: number;
  profitSplit: number;
  challengeStartDate: Date | null;
  challengeEndDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
  // Computed fields
  challengeProgressPercent?: number;
  daysRemaining?: number;
  openPositionsCount?: number;
}

export interface AccountProgress {
  profitProgress: {
    current: number;
    target: number;
    percentage: number;
  };
  dailyDD: {
    current: number;
    limit: number;
    percentage: number;
  };
  totalDD: {
    current: number;
    limit: number;
    percentage: number;
  };
  tradingDays: {
    completed: number;
    required: number;
  };
  daysRemaining: number;
  phase: number;
  status: string;
}

export interface AccountSummary {
  totalAccounts: number;
  activeAccounts: number;
  totalEquity: number;
  totalPnL: number;
  bestAccount: {
    id: string;
    profit: number;
  } | null;
}

export interface CreateAccountDto {
  accountType: string;
  accountSize: number;
}

const ACCOUNT_SIZES: Record<string, number> = {
  "10000": 10000,
  "25000": 25000,
  "50000": 50000,
  "100000": 100000,
  "200000": 200000,
  "500000": 500000,
};

const PROFIT_TARGETS: Record<string, { phase1: number; phase2: number }> = {
  ONE_STEP: { phase1: 10, phase2: 0 },
  TWO_STEP: { phase1: 8, phase2: 5 },
  INSTANT_FUNDED: { phase1: 0, phase2: 0 },
};

const MAX_DURATIONS: Record<string, number> = {
  ONE_STEP: 30,
  TWO_STEP: 90,
  INSTANT_FUNDED: 0,
};

@Injectable()
export class AccountsService {
  constructor(
    private prisma: PrismaService,
    private priceService: PriceService,
  ) {}

  async getAllAccounts(userId: string): Promise<TradingAccount[]> {
    const accounts = await this.prisma.tradingAccount.findMany({
      where: { user: { supabaseId: userId } },
      orderBy: { createdAt: "desc" },
    });

    return Promise.all(
      accounts.map(async (account) => {
        const openPositions = await this.prisma.trade.count({
          where: { accountId: account.id, status: "OPEN" },
        });

        return this.computeProgress({
          ...account,
          openPositionsCount: openPositions,
        });
      }),
    );
  }

  async getAccountDetail(
    userId: string,
    accountId: string,
  ): Promise<TradingAccount & { challengeRules: any; priceSnapshot: any }> {
    const account = await this.prisma.tradingAccount.findFirst({
      where: {
        id: accountId,
        user: { supabaseId: userId },
      },
      include: {
        user: {
          select: { email: true, fullName: true },
        },
      },
    });

    if (!account) {
      throw new ForbiddenException(
        "Account not found or does not belong to user",
      );
    }

    const openPositions = await this.prisma.trade.findMany({
      where: { accountId, status: "OPEN" },
    });

    const priceSnapshot: Record<string, any> = {};
    for (const pos of openPositions) {
      const price = this.priceService.getPrice(pos.symbol);
      if (price) {
        priceSnapshot[pos.symbol] = price;
      }
    }

    const challengeRules = {
      accountType: account.accountType,
      phase: account.phase,
      profitTarget: account.profitTarget,
      dailyDrawdownLimit: account.dailyDrawdownLimit,
      totalDrawdownLimit: account.totalDrawdownLimit,
      minTradingDays: account.minTradingDays,
      maxDuration: MAX_DURATIONS[account.accountType] || 30,
      profitSplit: account.profitSplit,
    };

    return {
      ...account,
      openPositionsCount: openPositions.length,
      challengeRules,
      priceSnapshot,
    };
  }

  async getProgress(accountId: string): Promise<AccountProgress> {
    const account = await this.prisma.tradingAccount.findUnique({
      where: { id: accountId },
      include: {
        dailySnapshots: {
          orderBy: { date: "desc" },
          take: 1,
        },
      },
    });

    if (!account) {
      throw new NotFoundException("Account not found");
    }

    return this.computeProgress(account);
  }

  computeProgress(account: any): AccountProgress {
    const profitTarget = account.profitTarget || 10;
    const currentProfit = account.currentProfit || 0;
    const profitPercentage =
      profitTarget > 0 ? (currentProfit / profitTarget) * 100 : 0;

    let daysRemaining = 0;
    if (account.challengeEndDate) {
      const endDate = new Date(account.challengeEndDate);
      const now = new Date();
      daysRemaining = Math.max(
        0,
        Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)),
      );
    }

    const dailyDD = account.currentDailyDD || 0;
    const dailyLimit = account.dailyDrawdownLimit || 5;
    const totalDD = account.currentTotalDD || 0;
    const totalLimit = account.totalDrawdownLimit || 10;

    const latestSnapshot = account.dailySnapshots?.[0];
    const tradingDaysCompleted = latestSnapshot?.tradingDaysCompleted || 0;

    return {
      profitProgress: {
        current: currentProfit,
        target: profitTarget,
        percentage: Math.min(100, profitPercentage),
      },
      dailyDD: {
        current: dailyDD,
        limit: dailyLimit,
        percentage: dailyLimit > 0 ? (dailyDD / dailyLimit) * 100 : 0,
      },
      totalDD: {
        current: totalDD,
        limit: totalLimit,
        percentage: totalLimit > 0 ? (totalDD / totalLimit) * 100 : 0,
      },
      tradingDays: {
        completed: tradingDaysCompleted,
        required: account.minTradingDays || 5,
      },
      daysRemaining,
      phase: account.phase || 1,
      status: account.status || "PENDING",
    };
  }

  async startChallenge(
    userId: string,
    accountId: string,
  ): Promise<TradingAccount> {
    const account = await this.prisma.tradingAccount.findFirst({
      where: {
        id: accountId,
        user: { supabaseId: userId },
      },
    });

    if (!account) {
      throw new ForbiddenException(
        "Account not found or does not belong to user",
      );
    }

    if (account.challengeStartDate) {
      throw new BadRequestException("Challenge already started");
    }

    const maxDuration = MAX_DURATIONS[account.accountType] || 30;
    const startDate = new Date();
    const endDate = new Date(
      startDate.getTime() + maxDuration * 24 * 60 * 60 * 1000,
    );

    return this.prisma.tradingAccount.update({
      where: { id: accountId },
      data: {
        challengeStartDate: startDate,
        challengeEndDate: endDate,
        status:
          account.accountType === "INSTANT_FUNDED"
            ? "FUNDED"
            : "CHALLENGE_PHASE1",
      },
    });
  }

  async createAccount(
    userId: string,
    accountType: string,
    accountSize: number,
  ): Promise<TradingAccount> {
    const user = await this.prisma.user.findUnique({
      where: { supabaseId: userId },
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    const profile = await this.prisma.profile.findUnique({
      where: { supabaseId: userId },
    });

    const profitTargets = PROFIT_TARGETS[accountType] || {
      phase1: 10,
      phase2: 0,
    };
    const maxDuration = MAX_DURATIONS[accountType] || 30;

    const startDate = new Date();
    const endDate = new Date(
      startDate.getTime() + maxDuration * 24 * 60 * 60 * 1000,
    );

    const account = await this.prisma.tradingAccount.create({
      data: {
        userId: user.id,
        profileId: profile?.id,
        accountType,
        phase: 1,
        status: accountType === "INSTANT_FUNDED" ? "FUNDED" : "PENDING",
        balance: accountSize,
        initialBalance: accountSize,
        currentEquity: accountSize,
        currentProfit: 0,
        profitTarget: profitTargets.phase1,
        dailyDrawdownLimit: 5,
        totalDrawdownLimit: 10,
        minTradingDays: 5,
        currentDailyDD: 0,
        currentTotalDD: 0,
        scalingMultiplier: 1,
        profitSplit: accountType === "INSTANT_FUNDED" ? 75 : 80,
        challengeStartDate: accountType === "INSTANT_FUNDED" ? startDate : null,
        challengeEndDate: accountType === "INSTANT_FUNDED" ? null : endDate,
      },
    });

    return account;
  }

  async getSummary(userId: string): Promise<AccountSummary> {
    const accounts = await this.prisma.tradingAccount.findMany({
      where: { user: { supabaseId: userId } },
      select: {
        id: true,
        status: true,
        currentEquity: true,
        currentProfit: true,
      },
    });

    const activeStatuses = ["FUNDED", "CHALLENGE_PHASE1", "CHALLENGE_PHASE2"];
    const activeAccounts = accounts.filter((a) =>
      activeStatuses.includes(a.status),
    );

    const totalEquity = activeAccounts.reduce(
      (sum, a) => sum + a.currentEquity,
      0,
    );
    const totalPnL = activeAccounts.reduce(
      (sum, a) => sum + a.currentProfit,
      0,
    );

    let bestAccount = null;
    if (activeAccounts.length > 0) {
      const sorted = [...activeAccounts].sort(
        (a, b) => b.currentProfit - a.currentProfit,
      );
      bestAccount = {
        id: sorted[0].id,
        profit: sorted[0].currentProfit,
      };
    }

    return {
      totalAccounts: accounts.length,
      activeAccounts: activeAccounts.length,
      totalEquity,
      totalPnL,
      bestAccount,
    };
  }
}

class BadRequestException extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BadRequestException";
  }
}
