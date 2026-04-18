import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";
import { createClient, RedisClientType } from "redis";

export type NotificationType = "general" | "trade" | "account" | "payment";

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private redisClient: RedisClientType | null = null;

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
  ) {
    this.connectRedis();
  }

  private async connectRedis() {
    try {
      const redisUrl = this.configService.get<string>("UPSTASH_REDIS_URL");
      if (redisUrl) {
        this.redisClient = createClient({ url: redisUrl });
        await this.redisClient.connect();
      }
    } catch (error) {
      this.logger.warn("Redis not connected, skipping email rate limit");
    }
  }

  async sendNotification(
    userId: string,
    title: string,
    message: string,
    type: NotificationType = "general",
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { supabaseId: userId },
    });

    if (!user) return;

    // Create notification record
    const profile = await this.prisma.profile.findUnique({
      where: { supabaseId: userId },
    });

    await this.prisma.notification.create({
      data: {
        userId: user.id,
        profileId: profile?.id,
        title,
        message,
        type,
      },
    });

    // Broadcast via Supabase Realtime (stub)
    this.logger.log(`Notification sent to user ${userId}: ${title}`);
  }

  async sendEmail(
    to: string,
    subject: string,
    htmlBody: string,
  ): Promise<void> {
    // Check rate limit
    const today = new Date().toISOString().split("T")[0];
    const key = `email:count:${today}`;

    let count = 0;
    if (this.redisClient) {
      const cached = await this.redisClient.get(key);
      count = parseInt(cached || "0");
    }

    if (count > 90) {
      this.logger.warn(`Email rate limit reached for ${today}, skipping email`);
      return;
    }

    // Use Resend (stub)
    this.logger.log(`[Email] Sending to ${to}: ${subject}`);

    if (this.redisClient) {
      await this.redisClient.setEx(key, 86400, String(count + 1));
    }
  }

  async sendWelcomeEmail(email: string, name?: string): Promise<void> {
    const { subject, html } = this.welcomeEmail(name);
    await this.sendEmail(email, subject, html);
  }

  // Email templates
  welcomeEmail(name?: string): { subject: string; html: string } {
    return {
      subject: "Welcome to TCG Funded!",
      html: `<h1>Welcome${name ? `, ${name}` : ""}!</h1><p>Thank you for joining TCG Funded.</p>`,
    };
  }

  purchaseConfirmationEmail(
    name: string,
    accountType: string,
    accountSize: string,
    amount: number,
  ): { subject: string; html: string } {
    return {
      subject: "Purchase Confirmed - TCG Funded",
      html: `<h1>Purchase Confirmed!</h1><p>Your ${accountType} $${accountSize} account ($${amount}) is ready.</p>`,
    };
  }

  phase1PassedEmail(name: string): { subject: string; html: string } {
    return {
      subject: "Phase 1 Passed! - TCG Funded",
      html: `<h1>Congratulations!</h1><p>You've passed Phase 1 and are now in Phase 2.</p>`,
    };
  }

  accountFundedEmail(
    name: string,
    profitSplit: number,
  ): { subject: string; html: string } {
    return {
      subject: "Account Funded! - TCG Funded",
      html: `<h1>You're Funded!</h1><p>Your account is now funded with ${profitSplit}% profit split.</p>`,
    };
  }

  payoutRequestedEmail(
    name: string,
    amount: number,
    method: string,
  ): { subject: string; html: string } {
    return {
      subject: "Payout Request Received - TCG Funded",
      html: `<h1>Payout Requested</h1><p>Your $${amount} payout request via ${method} has been received.</p>`,
    };
  }

  payoutProcessedEmail(
    name: string,
    amount: number,
    txHash?: string,
  ): { subject: string; html: string } {
    return {
      subject: "Payout Processed - TCG Funded",
      html: `<h1>Payout Processed</h1><p>Your $${amount} payout has been processed.${txHash ? ` Tx: ${txHash}` : ""}</p>`,
    };
  }

  kycApprovedEmail(name: string): { subject: string; html: string } {
    return {
      subject: "KYC Approved - TCG Funded",
      html: `<h1>Identity Verified</h1><p>Your identity has been verified. You can now request payouts.</p>`,
    };
  }

  kycRejectedEmail(
    name: string,
    reason: string,
  ): { subject: string; html: string } {
    return {
      subject: "KYC Rejected - TCG Funded",
      html: `<h1>Verification Failed</h1><p>Your KYC was rejected. Reason: ${reason}</p>`,
    };
  }
}
