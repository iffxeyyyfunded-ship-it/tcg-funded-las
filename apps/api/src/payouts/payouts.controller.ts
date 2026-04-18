import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
} from "@nestjs/common";
import { ApiTags, ApiOperation, ApiBearerAuth } from "@nestjs/swagger";
import { PayoutsService } from "./payouts.service";
import { SupabaseAuthGuard } from "../common/guards/supabase-auth.guard";
import {
  CurrentUser,
  CurrentUserData,
} from "../common/decorators/current-user.decorator";

@ApiTags("payouts")
@Controller("payouts")
@UseGuards(SupabaseAuthGuard)
@ApiBearerAuth()
export class PayoutsController {
  constructor(private readonly payoutsService: PayoutsService) {}

  @Post("request")
  @ApiOperation({ summary: "Request a payout" })
  async requestPayout(
    @CurrentUser() user: CurrentUserData,
    @Body()
    body: {
      accountId: string;
      amount: number;
      method: "CRYPTO_USDT" | "BANK_WIRE" | "UPI";
      walletAddress?: string;
      bankDetails?: any;
    },
  ) {
    return this.payoutsService.requestPayout(user.userId, body);
  }

  @Get()
  @ApiOperation({ summary: "Get all payouts for current user" })
  async getPayouts(@CurrentUser() user: CurrentUserData) {
    return this.payoutsService.getUserPayouts(user.userId);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get payout detail" })
  async getPayoutDetail(
    @CurrentUser() user: CurrentUserData,
    @Param("id") payoutId: string,
  ) {
    return this.payoutsService.getPayoutDetail(user.userId, payoutId);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Cancel pending payout" })
  async cancelPayout(
    @CurrentUser() user: CurrentUserData,
    @Param("id") payoutId: string,
  ) {
    return this.payoutsService.cancelPayout(user.userId, payoutId);
  }

  @Get("eligible/:accountId")
  @ApiOperation({ summary: "Get eligible payout amount for account" })
  async getEligibleAmount(
    @CurrentUser() user: CurrentUserData,
    @Param("accountId") accountId: string,
  ) {
    return this.payoutsService.getEligibleAmount(user.userId, accountId);
  }
}
