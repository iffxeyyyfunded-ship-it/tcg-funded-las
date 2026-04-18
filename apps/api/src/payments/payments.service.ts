import { Injectable, BadRequestException, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";
import { AccountsService } from "../accounts/accounts.service";
import { NotificationsService } from "../notifications/notifications.service";

export interface CreatePaymentSessionDto {
  accountType: string;
  accountSize: string;
  couponCode?: string;
}

export interface PricingConfig {
  id: string;
  accountType: string;
  accountSize: number;
  priceUSD: number;
  priceINR: number;
  isActive: boolean;
}

const VALID_ACCOUNT_TYPES = ["ONE_STEP", "TWO_STEP", "INSTANT_FUNDED"];
const VALID_ACCOUNT_SIZES = [
  "10000",
  "25000",
  "50000",
  "100000",
  "200000",
  "500000",
];

const DEFAULT_PRICING: Record<
  string,
  Record<string, { usd: number; inr: number }>
> = {
  ONE_STEP: {
    "10000": { usd: 99, inr: 8200 },
    "25000": { usd: 199, inr: 16500 },
    "50000": { usd: 299, inr: 24900 },
    "100000": { usd: 499, inr: 41500 },
    "200000": { usd: 799, inr: 66500 },
    "500000": { usd: 1499, inr: 124900 },
  },
  TWO_STEP: {
    "10000": { usd: 49, inr: 4100 },
    "25000": { usd: 99, inr: 8200 },
    "50000": { usd: 149, inr: 12400 },
    "100000": { usd: 249, inr: 20700 },
    "200000": { usd: 399, inr: 33200 },
    "500000": { usd: 749, inr: 62400 },
  },
  INSTANT_FUNDED: {
    "10000": { usd: 199, inr: 16500 },
    "25000": { usd: 399, inr: 33200 },
    "50000": { usd: 599, inr: 49900 },
    "100000": { usd: 999, inr: 83200 },
    "200000": { usd: 1599, inr: 133200 },
    "500000": { usd: 2999, inr: 249900 },
  },
};

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
    private accountsService: AccountsService,
    private notificationsService: NotificationsService,
  ) {}

  async createStripeSession(userId: string, dto: CreatePaymentSessionDto) {
    // Validate input
    if (!VALID_ACCOUNT_TYPES.includes(dto.accountType)) {
      throw new BadRequestException("Invalid account type");
    }
    if (!VALID_ACCOUNT_SIZES.includes(dto.accountSize)) {
      throw new BadRequestException("Invalid account size");
    }

    const accountSize = parseInt(dto.accountSize);
    let priceUSD =
      DEFAULT_PRICING[dto.accountType]?.[dto.accountSize]?.usd || 299;
    let couponDiscount = 0;

    // Validate and apply coupon
    if (dto.couponCode) {
      const coupon = await this.verifyCoupon(dto.couponCode);
      if (coupon) {
        couponDiscount = (priceUSD * coupon.discountPercent) / 100;
        priceUSD = priceUSD - couponDiscount;
      }
    }

    const finalPrice = Math.round(priceUSD * 100); // cents

    // Create Stripe checkout session
    const stripe = require("stripe")(
      this.configService.get("STRIPE_SECRET_KEY"),
    );

    const appUrl = this.configService.get("APP_URL") || "http://localhost:3000";

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: `TCG Funded — ${dto.accountType} $${accountSize}`,
            },
            unit_amount: finalPrice,
          },
          quantity: 1,
        },
      ],
      success_url: `${appUrl}/challenge/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/challenge/purchase?cancelled=true`,
      metadata: {
        userId,
        accountType: dto.accountType,
        accountSize: dto.accountSize,
        couponCode: dto.couponCode || "",
      },
    });

    // Create AccountPurchase record
    await this.prisma.payment.create({
      data: {
        userId:
          (await this.prisma.user.findUnique({ where: { supabaseId: userId } }))
            ?.id || "",
        amount: finalPrice / 100,
        currency: "USD",
        status: "PENDING",
        paymentMethod: "stripe",
        paymentIntentId: session.id,
        metadata: {
          accountType: dto.accountType,
          accountSize,
          couponCode: dto.couponCode,
        },
      },
    });

    return { sessionId: session.id, url: session.url };
  }

  async handleStripeWebhook(payload: Buffer, signature: string) {
    const stripe = require("stripe")(
      this.configService.get("STRIPE_SECRET_KEY"),
    );
    const webhookSecret = this.configService.get("STRIPE_WEBHOOK_SECRET");

    let event;
    try {
      event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    } catch (err) {
      throw new BadRequestException(`Webhook signature verification failed`);
    }

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        const { userId, accountType, accountSize, couponCode } =
          session.metadata;

        // Update payment status
        await this.prisma.payment.updateMany({
          where: { paymentIntentId: session.id },
          data: { status: "COMPLETED" },
        });

        // Create trading account
        const account = await this.accountsService.createAccount(
          userId,
          accountType,
          parseInt(accountSize),
        );

        // Increment coupon usage
        if (couponCode) {
          await this.prisma.coupon.updateMany({
            where: { code: couponCode },
            data: { usedCount: { increment: 1 } },
          });
        }

        // Send confirmation email
        const user = await this.prisma.user.findUnique({
          where: { supabaseId: userId },
        });
        if (user) {
          await this.notificationsService.sendEmail(
            user.email,
            "Purchase Confirmed",
            `<h1>Welcome to TCG Funded!</h1><p>Your ${accountType} ${accountSize} account is ready.</p>`,
          );
        }

        this.logger.log(
          `Payment completed for user ${userId}, account created: ${account.id}`,
        );
        break;
      }

      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object;
        await this.prisma.payment.updateMany({
          where: { paymentIntentId: paymentIntent.id },
          data: { status: "FAILED" },
        });
        break;
      }
    }

    return { received: true };
  }

  async createRazorpayOrder(userId: string, dto: CreatePaymentSessionDto) {
    if (!VALID_ACCOUNT_TYPES.includes(dto.accountType)) {
      throw new BadRequestException("Invalid account type");
    }
    if (!VALID_ACCOUNT_SIZES.includes(dto.accountSize)) {
      throw new BadRequestException("Invalid account size");
    }

    const accountSize = parseInt(dto.accountSize);
    let priceINR =
      DEFAULT_PRICING[dto.accountType]?.[dto.accountSize]?.inr || 24900;
    let couponDiscount = 0;

    if (dto.couponCode) {
      const coupon = await this.verifyCoupon(dto.couponCode);
      if (coupon) {
        // Convert USD discount to INR
        const usdDiscount =
          (DEFAULT_PRICING[dto.accountType]?.[dto.accountSize]?.usd || 299) *
          (coupon.discountPercent / 100);
        couponDiscount = Math.round(usdDiscount * 82); // approximate rate
        priceINR = priceINR - couponDiscount;
      }
    }

    const Razorpay = require("razorpay");
    const instance = new Razorpay({
      key_id: this.configService.get("RAZORPAY_KEY_ID"),
      key_secret: this.configService.get("RAZORPAY_KEY_SECRET"),
    });

    const order = await instance.orders.create({
      amount: priceINR * 100, // paise
      currency: "INR",
      receipt: `tcg_${Date.now()}`,
      notes: {
        userId,
        accountType: dto.accountType,
        accountSize: dto.accountSize,
      },
    });

    // Create payment record
    const user = await this.prisma.user.findUnique({
      where: { supabaseId: userId },
    });
    await this.prisma.payment.create({
      data: {
        userId: user?.id || "",
        amount: priceINR / 100,
        currency: "INR",
        status: "PENDING",
        paymentMethod: "razorpay",
        paymentIntentId: order.id,
        metadata: {
          accountType: dto.accountType,
          accountSize,
          couponCode: dto.couponCode,
        },
      },
    });

    return {
      orderId: order.id,
      amount: order.amount,
      currency: "INR",
      keyId: this.configService.get("RAZORPAY_KEY_ID"),
    };
  }

  async verifyRazorpayPayment(
    userId: string,
    razorpayOrderId: string,
    razorpayPaymentId: string,
    razorpaySignature: string,
  ) {
    const crypto = require("crypto");
    const expectedSignature = crypto
      .createHmac("sha256", this.configService.get("RAZORPAY_KEY_SECRET"))
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest("hex");

    if (expectedSignature !== razorpaySignature) {
      throw new BadRequestException("Invalid signature");
    }

    // Find payment
    const payment = await this.prisma.payment.findFirst({
      where: { paymentIntentId: razorpayOrderId },
    });

    if (!payment) {
      throw new BadRequestException("Payment not found");
    }

    const metadata = payment.metadata as any;

    // Update payment status
    await this.prisma.payment.update({
      where: { id: payment.id },
      data: { status: "COMPLETED" },
    });

    // Create account
    const account = await this.accountsService.createAccount(
      userId,
      metadata.accountType,
      metadata.accountSize,
    );

    // Increment coupon
    if (metadata.couponCode) {
      await this.prisma.coupon.updateMany({
        where: { code: metadata.couponCode },
        data: { usedCount: { increment: 1 } },
      });
    }

    // Send email
    const user = await this.prisma.user.findUnique({
      where: { supabaseId: userId },
    });
    if (user) {
      await this.notificationsService.sendEmail(
        user.email,
        "Purchase Confirmed",
        `<h1>Welcome to TCG Funded!</h1><p>Your ${metadata.accountType} ${metadata.accountSize} account is ready.</p>`,
      );
    }

    return { success: true, accountId: account.id };
  }

  async verifyCoupon(
    code: string,
  ): Promise<{ code: string; discountPercent: number } | null> {
    const coupon = await this.prisma.coupon.findUnique({
      where: { code },
    });

    if (!coupon) return null;
    if (!coupon.isActive) return null;
    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date())
      return null;
    if (coupon.usedCount >= coupon.maxUses) return null;

    return { code: coupon.code, discountPercent: coupon.discountPercent };
  }

  async getPaymentHistory(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { supabaseId: userId },
    });

    if (!user) return [];

    return this.prisma.payment.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });
  }
}
