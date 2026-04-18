import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class ReferralsService {
  constructor(private prisma: PrismaService) {}

  async getMyReferralCode(userId: string) {
    const profile = await this.prisma.profile.findFirst({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException("Profile not found");
    }

    const referrals = await this.prisma.referral.findMany({
      where: { referrerId: profile.id },
    });

    const converted = referrals.filter((r) => r.status === "CONVERTED");
    const pending = referrals.filter((r) => r.status === "PENDING");
    const totalEarned = converted.reduce((sum, r) => sum + r.rewardAmount, 0);

    return {
      referralCode: profile.referralCode,
      referralLink: `https://app.tcgfunded.com/auth/signup?ref=${profile.referralCode}`,
      stats: {
        totalReferrals: referrals.length,
        converted: converted.length,
        pendingReward: pending.length,
        totalEarned,
      },
    };
  }

  async applyReferralCode(userId: string, code: string) {
    // Check if user already has a referral
    const existingReferral = await this.prisma.referral.findFirst({
      where: { referredId: userId },
    });

    if (existingReferral) {
      throw new BadRequestException("You have already applied a referral code");
    }

    // Find the referrer
    const referrerProfile = await this.prisma.profile.findFirst({
      where: { referralCode: code },
    });

    if (!referrerProfile) {
      throw new NotFoundException("Invalid referral code");
    }

    // Can't refer yourself
    if (referrerProfile.userId === userId) {
      throw new BadRequestException("You cannot use your own referral code");
    }

    // Create referral record
    const referral = await this.prisma.referral.create({
      data: {
        referrerId: referrerProfile.id,
        referredId: userId,
        code,
        status: "PENDING",
      },
    });

    return {
      success: true,
      referrerName: referrerProfile.fullName
        ? referrerProfile.fullName.slice(0, 2) + "***"
        : "User",
    };
  }

  async getReferralHistory(userId: string) {
    const profile = await this.prisma.profile.findFirst({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException("Profile not found");
    }

    const referrals = await this.prisma.referral.findMany({
      where: { referrerId: profile.id },
      include: {
        referred: {
          select: {
            fullName: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return referrals.map((r) => ({
      referredName: r.referred.fullName
        ? r.referred.fullName.slice(0, 3) + "***"
        : "User",
      joinedDate: r.referred.createdAt,
      status: r.status,
      rewardAmount: r.rewardAmount,
    }));
  }

  async processReferralReward(userId: string, purchaseAmount: number) {
    const referral = await this.prisma.referral.findFirst({
      where: { referredId: userId, status: "PENDING" },
      include: { referrer: true },
    });

    if (!referral) return null;

    const rewardAmount = purchaseAmount * 0.1; // 10% reward

    await this.prisma.referral.update({
      where: { id: referral.id },
      data: {
        status: "CONVERTED",
        convertedAt: new Date(),
        rewardAmount,
      },
    });

    await this.prisma.profile.update({
      where: { id: referral.referrerId },
      data: {
        referralBalance: { increment: rewardAmount },
      },
    });

    return {
      referrerId: referral.referrerId,
      rewardAmount,
    };
  }

  async applyReferralCredit(userId: string, purchaseAmount: number) {
    const profile = await this.prisma.profile.findFirst({
      where: { userId },
    });

    if (!profile || profile.referralBalance <= 0) {
      return { applied: 0, remainingBalance: 0 };
    }

    // Max 50% discount
    const maxDiscount = purchaseAmount * 0.5;
    const applied = Math.min(profile.referralBalance, maxDiscount);

    await this.prisma.profile.update({
      where: { id: profile.id },
      data: {
        referralBalance: { decrement: applied },
      },
    });

    return {
      applied,
      remainingBalance: profile.referralBalance - applied,
    };
  }
}
