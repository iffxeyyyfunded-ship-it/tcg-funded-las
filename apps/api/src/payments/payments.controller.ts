import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  RawBodyRequest,
  Req,
  Headers,
} from "@nestjs/common";
import { ApiTags, ApiOperation, ApiBearerAuth } from "@nestjs/swagger";
import { PaymentsService } from "./payments.service";
import { SupabaseAuthGuard } from "../common/guards/supabase-auth.guard";
import {
  CurrentUser,
  CurrentUserData,
} from "../common/decorators/current-user.decorator";

@ApiTags("payments")
@Controller("payments")
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post("stripe/create-session")
  @UseGuards(SupabaseAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Create Stripe checkout session" })
  async createStripeSession(
    @CurrentUser() user: CurrentUserData,
    @Body()
    body: { accountType: string; accountSize: string; couponCode?: string },
  ) {
    return this.paymentsService.createStripeSession(user.userId, body);
  }

  @Post("stripe/webhook")
  @ApiOperation({ summary: "Stripe webhook handler" })
  async handleStripeWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers("stripe-signature") signature: string,
  ) {
    return this.paymentsService.handleStripeWebhook(req.rawBody, signature);
  }

  @Post("razorpay/create-order")
  @UseGuards(SupabaseAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Create Razorpay order" })
  async createRazorpayOrder(
    @CurrentUser() user: CurrentUserData,
    @Body()
    body: { accountType: string; accountSize: string; couponCode?: string },
  ) {
    return this.paymentsService.createRazorpayOrder(user.userId, body);
  }

  @Post("razorpay/verify")
  @UseGuards(SupabaseAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Verify and complete Razorpay payment" })
  async verifyRazorpay(
    @CurrentUser() user: CurrentUserData,
    @Body()
    body: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    },
  ) {
    return this.paymentsService.verifyRazorpayPayment(
      user.userId,
      body.razorpayOrderId,
      body.razorpayPaymentId,
      body.razorpaySignature,
    );
  }

  @Get("history")
  @UseGuards(SupabaseAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get payment history" })
  async getPaymentHistory(@CurrentUser() user: CurrentUserData) {
    return this.paymentsService.getPaymentHistory(user.userId);
  }
}
