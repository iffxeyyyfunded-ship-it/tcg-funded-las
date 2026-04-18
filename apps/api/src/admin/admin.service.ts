import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";
import { NotificationsService } from "../notifications/notifications.service";

export interface AdminDashboard {
  totalUsers: number;
  newUsersToday: number;
  activeAccounts: number;
  totalChallenges: number;
  passRate: number;
  totalRevenue: number;
  pendingPayouts: { count: number; amount: number };
  pendingKyc: number;
  recentSignups: any[];
  recentPurchases: any[];
}

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  // --- USERS ---

  async getUsers(
    page: number = 1,
    limit: number = 25,
    search?: string,
    kycStatus?: string,
    country?: string,
  ) {
    const where: any = {};

    if (search) {
      where.OR = [
        { email: { contains: search } },
        { profile: { fullName: { contains: search } } },
      ];
    }

    if (kycStatus) {
      where.profile = { ...where.profile, kycStatus };
    }

    if (country) {
      where.profile = { ...where.profile, country };
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          profile: true,
          accounts: {
            select: { id: true, currentEquity: true, status: true },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      users: users.map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.profile?.fullName,
        kycStatus: u.profile?.kycStatus,
        country: u.profile?.country,
        accountCount: u.accounts.length,
        totalEquity: u.accounts.reduce((sum, a) => sum + a.currentEquity, 0),
        createdAt: u.createdAt,
      })),
      total,
      page,
      limit,
    };
  }

  async getUserDetail(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        accounts: {
          include: {
            trades: { take: 10, orderBy: { createdAt: "desc" } },
          },
        },
        notifications: { take: 10, orderBy: { createdAt: "desc" } },
      },
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    return user;
  }

  async updateKycStatus(
    userId: string,
    status: "approved" | "rejected",
    adminNote?: string,
    adminId?: string,
  ) {
    const profile = await this.prisma.profile.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });

    if (!profile) {
      throw new NotFoundException("Profile not found");
    }

    if (status === "rejected" && !adminNote) {
      throw new BadRequestException("adminNote required when rejecting");
    }

    await this.prisma.profile.update({
      where: { id: profile.id },
      data: { kycStatus: status },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        accountId: profile.id,
        action: "KYC_REVIEW",
        details: { status, adminNote, adminId },
      },
    });

    // Send notification and email
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (user) {
      if (status === "approved") {
        await this.notificationsService.sendNotification(
          user.supabaseId,
          "KYC Approved",
          "Your identity has been verified.",
        );
        await this.notificationsService.sendEmail(
          user.email,
          "KYC Approved",
          this.notificationsService.kycApprovedEmail(profile.fullName || "User")
            .html,
        );
      } else {
        await this.notificationsService.sendNotification(
          user.supabaseId,
          "KYC Rejected",
          `Reason: ${adminNote}`,
        );
        await this.notificationsService.sendEmail(
          user.email,
          "KYC Rejected",
          this.notificationsService.kycRejectedEmail(
            profile.fullName || "User",
            adminNote || "",
          ).html,
        );
      }
    }

    return { success: true };
  }

  async getKycQueue() {
    const pendingDocs = await this.prisma.profile.findMany({
      where: { kycStatus: "pending" },
      select: {
        id: true,
        fullName: true,
        email: true,
        country: true,
        kycStatus: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: "asc" },
    });

    return { documents: pendingDocs, total: pendingDocs.length };
  }

  async createAdminNote(userId: string, adminId: string, note: string) {
    return this.prisma.adminNote.create({
      data: { userId, adminId, note },
    });
  }

  async suspendUser(userId: string, adminId: string, reason: string) {
    // Set all active accounts to FAILED
    await this.prisma.tradingAccount.updateMany({
      where: {
        userId,
        status: { in: ["FUNDED", "CHALLENGE_PHASE1", "CHALLENGE_PHASE2"] },
      },
      data: { status: "FAILED" },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        accountId: userId,
        action: "USER_SUSPENDED",
        details: { reason, adminId },
      },
    });

    // Send notification
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (user) {
      await this.notificationsService.sendNotification(
        user.supabaseId,
        "Account Suspended",
        "Your account has been suspended. Contact support.",
      );
    }

    return { success: true };
  }

  // --- DASHBOARD ---

  async getDashboard(): Promise<AdminDashboard> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      totalUsers,
      newUsersToday,
      activeAccounts,
      totalChallenges,
      fundedAccounts,
      payments,
      pendingPayouts,
      pendingKyc,
      recentSignups,
      recentPurchases,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { createdAt: { gte: today } } }),
      this.prisma.tradingAccount.count({
        where: {
          status: { in: ["CHALLENGE_PHASE1", "CHALLENGE_PHASE2", "FUNDED"] },
        },
      }),
      this.prisma.tradingAccount.count(),
      this.prisma.tradingAccount.count({ where: { status: "FUNDED" } }),
      this.prisma.payment.aggregate({
        where: { status: "COMPLETED" },
        _sum: { amount: true },
      }),
      this.prisma.payout.aggregate({
        where: { status: "PENDING" },
        _sum: { amount: true },
        _count: true,
      }),
      this.prisma.profile.count({ where: { kycStatus: "pending" } }),
      this.prisma.profile.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        select: { id: true, fullName: true, email: true, createdAt: true },
      }),
      this.prisma.payment.findMany({
        take: 5,
        where: { status: "COMPLETED" },
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { profile: { select: { fullName: true } } } },
        },
      }),
    ]);

    const passRate =
      totalChallenges > 0 ? (fundedAccounts / totalChallenges) * 100 : 0;

    return {
      totalUsers,
      newUsersToday,
      activeAccounts,
      totalChallenges,
      passRate,
      totalRevenue: payments._sum.amount || 0,
      pendingPayouts: {
        count: pendingPayouts._count || 0,
        amount: pendingPayouts._sum.amount || 0,
      },
      pendingKyc,
      recentSignups,
      recentPurchases: recentPurchases.map((p) => ({
        id: p.id,
        amount: p.amount,
        createdAt: p.createdAt,
        userName: p.user?.profile?.fullName || "Unknown",
      })),
    };
  }

  // --- ACCOUNTS ---

  async getAccounts(
    page: number = 1,
    limit: number = 25,
    status?: string,
    accountType?: string,
    userId?: string,
    risk?: string,
  ) {
    const where: any = {};

    if (status) where.status = status;
    if (accountType) where.accountType = accountType;
    if (userId) where.userId = userId;

    let accounts = await this.prisma.tradingAccount.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: { profile: { select: { fullName: true, email: true } } },
        },
      },
    });

    // Risk filter
    if (risk === "at_risk") {
      accounts = accounts.filter(
        (a) => a.currentDailyDD > 3 || a.currentTotalDD > 7,
      );
    }

    return {
      accounts: accounts.map((a) => ({
        id: a.id,
        userId: a.userId,
        traderName: a.user?.profile?.fullName || "Unknown",
        email: a.user?.profile?.email,
        accountType: a.accountType,
        accountSize: a.initialBalance,
        status: a.status,
        equity: a.currentEquity,
        currentProfit: a.currentProfit,
        currentDailyDD: a.currentDailyDD,
        currentTotalDD: a.currentTotalDD,
        createdAt: a.createdAt,
      })),
      total: accounts.length,
      page,
      limit,
    };
  }

  async getAccountDetail(accountId: string) {
    const account = await this.prisma.tradingAccount.findUnique({
      where: { id: accountId },
      include: {
        user: { include: { profile: true } },
        trades: { take: 50, orderBy: { createdAt: "desc" } },
        dailySnapshots: { take: 30, orderBy: { date: "desc" } },
        ruleViolations: { orderBy: { createdAt: "desc" } },
        scalingEvaluations: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!account) {
      throw new NotFoundException("Account not found");
    }

    return account;
  }

  async updateAccountStatus(
    accountId: string,
    status: string,
    reason: string,
    adminId: string,
  ) {
    await this.prisma.tradingAccount.update({
      where: { id: accountId },
      data: { status: status as any },
    });

    await this.prisma.auditLog.create({
      data: {
        accountId,
        action: "STATUS_CHANGE",
        details: { newStatus: status, reason, adminId },
      },
    });

    // Send notification
    const account = await this.prisma.tradingAccount.findUnique({
      where: { id: accountId },
      include: { user: true },
    });

    if (account?.user) {
      await this.notificationsService.sendNotification(
        account.user.supabaseId,
        "Account Status Updated",
        `Your account status has been changed to ${status}.`,
      );
    }

    return { success: true };
  }

  async resetDailyDd(accountId: string, reason: string, adminId: string) {
    const account = await this.prisma.tradingAccount.findUnique({
      where: { id: accountId },
    });

    if (!account) {
      throw new NotFoundException("Account not found");
    }

    // Reset daily DD
    await this.prisma.tradingAccount.update({
      where: { id: accountId },
      data: { currentDailyDD: 0 },
    });

    // Update today's snapshot
    const today = new Date().toISOString().split("T")[0];
    await this.prisma.dailySnapshot.updateMany({
      where: { accountId, date: today },
      data: { openingBalance: account.currentEquity, currentDailyDD: 0 },
    });

    await this.prisma.auditLog.create({
      data: {
        accountId,
        action: "RESET_DAILY_DD",
        details: { reason, adminId },
      },
    });

    return { success: true };
  }

  async getRiskFlags() {
    const accounts = await this.prisma.tradingAccount.findMany({
      where: {
        status: { in: ["CHALLENGE_PHASE1", "CHALLENGE_PHASE2", "FUNDED"] },
      },
      include: {
        user: { select: { profile: { select: { fullName: true } } } },
      },
    });

    const riskAccounts = accounts
      .filter((a) => {
        const dailyRisk = a.dailyDrawdownLimit - a.currentDailyDD;
        const totalRisk = a.totalDrawdownLimit - a.currentTotalDD;
        return dailyRisk <= 1 || totalRisk <= 1;
      })
      .map((a) => {
        const dailyRisk = a.dailyDrawdownLimit - a.currentDailyDD;
        const totalRisk = a.totalDrawdownLimit - a.currentTotalDD;
        return {
          account: a,
          traderName: a.user?.profile?.fullName || "Unknown",
          currentDailyDD: a.currentDailyDD,
          dailyLimit: a.dailyDrawdownLimit,
          currentTotalDD: a.currentTotalDD,
          totalLimit: a.totalDrawdownLimit,
          riskLevel: dailyRisk <= 0 || totalRisk <= 0 ? "CRITICAL" : "HIGH",
        };
      })
      .sort((a, b) => (a.riskLevel === "CRITICAL" ? -1 : 1));

    return riskAccounts;
  }

  // --- PAYOUTS ---

  async getPayouts(page: number = 1, limit: number = 25, status?: string) {
    const where: any = status ? { status } : {};

    const [payouts, total] = await Promise.all([
      this.prisma.payout.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          account: {
            select: {
              accountType: true,
              initialBalance: true,
              profitSplit: true,
            },
          },
          user: {
            select: { profile: { select: { fullName: true, email: true } } },
          },
        },
      }),
      this.prisma.payout.count({ where }),
    ]);

    return {
      payouts: payouts.map((p) => ({
        id: p.id,
        traderName: p.user?.profile?.fullName || "Unknown",
        email: p.user?.profile?.email,
        accountType: p.account?.accountType,
        accountSize: p.account?.initialBalance,
        profitSplit: p.account?.profitSplit,
        amount: p.amount,
        method: p.paymentMethod,
        status: p.status,
        createdAt: p.createdAt,
      })),
      total,
      page,
      limit,
    };
  }

  async getPayoutDetail(payoutId: string) {
    const payout = await this.prisma.payout.findUnique({
      where: { id: payoutId },
      include: {
        account: true,
        user: { include: { profile: true, payouts: true } },
      },
    });

    if (!payout) {
      throw new NotFoundException("Payout not found");
    }

    return payout;
  }

  async processPayout(
    payoutId: string,
    status: "paid" | "rejected",
    txHash?: string,
    adminNote?: string,
    adminId?: string,
  ) {
    const payout = await this.prisma.payout.findUnique({
      where: { id: payoutId },
      include: { account: true },
    });

    if (!payout) {
      throw new NotFoundException("Payout not found");
    }

    if (
      status === "paid" &&
      payout.paymentMethod === "CRYPTO_USDT" &&
      !txHash
    ) {
      throw new BadRequestException("txHash required for crypto payouts");
    }

    if (status === "rejected" && !adminNote) {
      throw new BadRequestException("adminNote required when rejecting");
    }

    // Update payout
    await this.prisma.payout.update({
      where: { id: payoutId },
      data: {
        status: status === "paid" ? "PAID" : "REJECTED",
        txHash,
        adminNote,
        processedAt: new Date(),
      },
    });

    // If paid, update account profit
    if (status === "paid" && payout.account) {
      await this.prisma.tradingAccount.update({
        where: { id: payout.accountId },
        data: { currentProfit: { decrement: payout.amount } },
      });
    }

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        accountId: payoutId,
        action: status === "paid" ? "PAYOUT_PROCESSED" : "PAYOUT_REJECTED",
        details: { txHash, adminNote, adminId },
      },
    });

    // Send notification and email
    const user = await this.prisma.user.findUnique({
      where: { id: payout.userId },
    });
    if (user) {
      if (status === "paid") {
        await this.notificationsService.sendNotification(
          user.supabaseId,
          "Payout Processed",
          `Your $${payout.amount} payout has been processed.`,
        );
        await this.notificationsService.sendEmail(
          user.email,
          "Payout Processed",
          this.notificationsService.payoutProcessedEmail(
            user.profile?.fullName || "User",
            payout.amount,
            txHash,
          ).html,
        );
      } else {
        await this.notificationsService.sendNotification(
          user.supabaseId,
          "Payout Rejected",
          `Reason: ${adminNote}`,
        );
      }
    }

    return { success: true };
  }

  async getPayoutStats() {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [paidThisMonth, pending, byMethod] = await Promise.all([
      this.prisma.payout.aggregate({
        where: { status: "PAID", processedAt: { gte: monthStart } },
        _sum: { amount: true },
      }),
      this.prisma.payout.aggregate({
        where: { status: "PENDING" },
        _sum: { amount: true },
        _count: true,
      }),
      this.prisma.payout.groupBy({
        by: ["paymentMethod"],
        where: { status: "PENDING" },
        _count: true,
        _sum: { amount: true },
      }),
    ]);

    return {
      totalPaidThisMonth: paidThisMonth._sum.amount || 0,
      totalPendingAmount: pending._sum.amount || 0,
      totalPendingCount: pending._count || 0,
      avgProcessingHours: 24, // Stub
      byMethod: byMethod.reduce(
        (acc, m) => {
          acc[m.paymentMethod] = {
            count: m._count,
            amount: m._sum.amount || 0,
          };
          return acc;
        },
        {} as Record<string, { count: number; amount: number }>,
      ),
    };
  }

  // --- CONFIG ---

  async getPricingConfig() {
    return this.prisma.pricingConfig.findMany();
  }

  async updatePricingConfig(
    id: string,
    data: { priceUSD?: number; priceINR?: number; isActive?: boolean },
  ) {
    return this.prisma.pricingConfig.update({
      where: { id },
      data,
    });
  }

  async getChallengeConfig() {
    return this.prisma.challengeConfig.findMany();
  }

  async updateChallengeConfig(id: string, data: any) {
    return this.prisma.challengeConfig.update({
      where: { id },
      data,
    });
  }

  async createCoupon(
    code: string,
    discountPercent: number,
    maxUses: number,
    expiresAt?: Date,
  ) {
    return this.prisma.coupon.create({
      data: { code, discountPercent, maxUses, expiresAt, isActive: true },
    });
  }

  async getCoupons() {
    return this.prisma.coupon.findMany();
  }

  async deleteCoupon(id: string) {
    return this.prisma.coupon.update({
      where: { id },
      data: { isActive: false },
    });
  }
}
