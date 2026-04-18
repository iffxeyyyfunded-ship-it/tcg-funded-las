import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";
import { NotificationsService } from "../notifications/notifications.service";

export interface RequestPayoutDto {
  accountId: string;
  amount: number;
  method: "CRYPTO_USDT" | "BANK_WIRE" | "UPI";
  walletAddress?: string;
  bankDetails?: {
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
    accountHolderName?: string;
    upiId?: string;
  };
}

export interface EligibleAmount {
  totalProfit: number;
  profitSplit: number;
  eligibleAmount: number;
  pendingPayouts: number;
  availableAmount: number;
}

const MIN_PAYOUT_AMOUNT = 100;

@Injectable()
export class PayoutsService {
  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  async requestPayout(userId: string, dto: RequestPayoutDto) {
    // Verify account belongs to user
    const account = await this.prisma.tradingAccount.findFirst({
      where: {
        id: dto.accountId,
        user: { supabaseId: userId },
      },
    });

    if (!account) {
      throw new ForbiddenException(
        "Account not found or does not belong to user",
      );
    }

    // Check account status is FUNDED
    if (account.status !== "FUNDED") {
      throw new BadRequestException("Only funded accounts can request payouts");
    }

    // Calculate eligible amount
    const eligibleAmount = (account.currentProfit * account.profitSplit) / 100;

    if (dto.amount > eligibleAmount) {
      throw new BadRequestException("Amount exceeds eligible profit");
    }

    if (dto.amount < MIN_PAYOUT_AMOUNT) {
      throw new BadRequestException(`Minimum payout is $${MIN_PAYOUT_AMOUNT}`);
    }

    // Check for pending payout
    const pendingPayout = await this.prisma.payout.findFirst({
      where: {
        accountId: dto.accountId,
        status: "PENDING",
      },
    });

    if (pendingPayout) {
      throw new BadRequestException(
        "A payout is already pending for this account",
      );
    }

    // Validate method-specific fields
    if (dto.method === "CRYPTO_USDT" && !dto.walletAddress) {
      throw new BadRequestException(
        "Wallet address required for crypto payouts",
      );
    }

    if (dto.method === "BANK_WIRE") {
      const bd = dto.bankDetails;
      if (
        !bd?.bankName ||
        !bd?.accountNumber ||
        !bd?.ifscCode ||
        !bd?.accountHolderName
      ) {
        throw new BadRequestException(
          "All bank details are required for wire transfers",
        );
      }
    }

    if (dto.method === "UPI" && !dto.bankDetails?.upiId) {
      throw new BadRequestException("UPI ID is required for UPI payouts");
    }

    // Create payout record
    const payout = await this.prisma.payout.create({
      data: {
        userId:
          (await this.prisma.user.findUnique({ where: { supabaseId: userId } }))
            ?.id || "",
        accountId: dto.accountId,
        amount: dto.amount,
        currency: "USD",
        status: "PENDING",
        paymentMethod: dto.method,
        walletAddress: dto.walletAddress,
      },
    });

    // Send email to admin
    const adminEmail =
      this.configService.get("ADMIN_EMAIL") || "admin@tcgfunded.com";
    await this.notificationsService.sendEmail(
      adminEmail,
      "New Payout Request",
      `<p>User ${userId} requested $${dto.amount} via ${dto.method}</p>`,
    );

    // Send in-app notification to user
    await this.notificationsService.sendNotification(
      userId,
      "Payout Request Submitted",
      "Your payout request has been submitted. We will process it soon.",
    );

    return payout;
  }

  async getUserPayouts(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { supabaseId: userId },
    });

    if (!user) return [];

    return this.prisma.payout.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });
  }

  async getPayoutDetail(userId: string, payoutId: string) {
    const user = await this.prisma.user.findUnique({
      where: { supabaseId: userId },
    });

    const payout = await this.prisma.payout.findFirst({
      where: { id: payoutId, userId: user?.id },
      include: {
        account: true,
      },
    });

    if (!payout) {
      throw new ForbiddenException("Payout not found");
    }

    return payout;
  }

  async cancelPayout(userId: string, payoutId: string) {
    const user = await this.prisma.user.findUnique({
      where: { supabaseId: userId },
    });

    const payout = await this.prisma.payout.findFirst({
      where: { id: payoutId, userId: user?.id },
    });

    if (!payout) {
      throw new ForbiddenException("Payout not found");
    }

    if (payout.status !== "PENDING") {
      throw new BadRequestException("Only pending payouts can be cancelled");
    }

    return this.prisma.payout.update({
      where: { id: payoutId },
      data: {
        status: "REJECTED",
        adminNote: "Cancelled by trader",
      },
    });
  }

  async getEligibleAmount(
    userId: string,
    accountId: string,
  ): Promise<EligibleAmount> {
    const account = await this.prisma.tradingAccount.findFirst({
      where: {
        id: accountId,
        user: { supabaseId: userId },
      },
    });

    if (!account) {
      throw new ForbiddenException("Account not found");
    }

    const totalProfit = account.currentProfit;
    const profitSplit = account.profitSplit;
    const eligibleAmount = (totalProfit * profitSplit) / 100;

    const pendingPayouts = await this.prisma.payout.aggregate({
      where: {
        accountId,
        status: "PENDING",
      },
      _sum: {
        amount: true,
      },
    });

    const pendingSum = pendingPayouts._sum.amount || 0;
    const availableAmount = Math.max(0, eligibleAmount - pendingSum);

    return {
      totalProfit,
      profitSplit,
      eligibleAmount,
      pendingPayouts: pendingSum,
      availableAmount,
    };
  }
}
