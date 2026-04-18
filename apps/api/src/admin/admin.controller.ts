import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
} from "@nestjs/common";
import { ApiTags, ApiOperation, ApiBearerAuth } from "@nestjs/swagger";
import { AdminService } from "./admin.service";
import { AdminGuard } from "../common/guards/admin.guard";
import { SupabaseAuthGuard } from "../common/guards/supabase-auth.guard";
import {
  CurrentUser,
  CurrentUserData,
} from "../common/decorators/current-user.decorator";

@ApiTags("admin")
@Controller("admin")
@UseGuards(SupabaseAuthGuard, AdminGuard)
@ApiBearerAuth()
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  // Dashboard
  @Get("dashboard")
  @ApiOperation({ summary: "Get admin dashboard KPIs" })
  async getDashboard() {
    return this.adminService.getDashboard();
  }

  // Users
  @Get("users")
  @ApiOperation({ summary: "Get paginated user list" })
  async getUsers(
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 25,
    @Query("search") search?: string,
    @Query("kycStatus") kycStatus?: string,
    @Query("country") country?: string,
  ) {
    return this.adminService.getUsers(page, limit, search, kycStatus, country);
  }

  @Get("users/:id")
  @ApiOperation({ summary: "Get full user profile" })
  async getUserDetail(@Param("id") userId: string) {
    return this.adminService.getUserDetail(userId);
  }

  @Put("users/:id/kyc")
  @ApiOperation({ summary: "Update KYC status" })
  async updateKyc(
    @Param("id") userId: string,
    @Body() body: { status: "approved" | "rejected"; adminNote?: string },
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.adminService.updateKycStatus(
      userId,
      body.status,
      body.adminNote,
      user.userId,
    );
  }

  @Get("kyc/queue")
  @ApiOperation({ summary: "Get pending KYC queue" })
  async getKycQueue() {
    return this.adminService.getKycQueue();
  }

  @Post("users/:id/note")
  @ApiOperation({ summary: "Add admin note to user" })
  async addNote(
    @Param("id") userId: string,
    @Body() body: { note: string },
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.adminService.createAdminNote(userId, user.userId, body.note);
  }

  @Post("users/:id/suspend")
  @ApiOperation({ summary: "Suspend user" })
  async suspendUser(
    @Param("id") userId: string,
    @Body() body: { reason: string },
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.adminService.suspendUser(userId, user.userId, body.reason);
  }

  // Accounts
  @Get("accounts")
  @ApiOperation({ summary: "Get paginated accounts" })
  async getAccounts(
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 25,
    @Query("status") status?: string,
    @Query("accountType") accountType?: string,
    @Query("userId") userId?: string,
    @Query("risk") risk?: string,
  ) {
    return this.adminService.getAccounts(
      page,
      limit,
      status,
      accountType,
      userId,
      risk,
    );
  }

  @Get("accounts/:id")
  @ApiOperation({ summary: "Get full account detail" })
  async getAccountDetail(@Param("id") accountId: string) {
    return this.adminService.getAccountDetail(accountId);
  }

  @Put("accounts/:id/status")
  @ApiOperation({ summary: "Manually override account status" })
  async updateAccountStatus(
    @Param("id") accountId: string,
    @Body() body: { status: string; reason: string },
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.adminService.updateAccountStatus(
      accountId,
      body.status,
      body.reason,
      user.userId,
    );
  }

  @Post("accounts/:id/reset-daily-dd")
  @ApiOperation({ summary: "Reset daily drawdown" })
  async resetDailyDd(
    @Param("id") accountId: string,
    @Body() body: { reason: string },
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.adminService.resetDailyDd(accountId, body.reason, user.userId);
  }

  @Get("accounts/risk-flags")
  @ApiOperation({ summary: "Get accounts approaching drawdown breach" })
  async getRiskFlags() {
    return this.adminService.getRiskFlags();
  }

  // Payouts
  @Get("payouts")
  @ApiOperation({ summary: "Get paginated payouts" })
  async getPayouts(
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 25,
    @Query("status") status?: string,
  ) {
    return this.adminService.getPayouts(page, limit, status);
  }

  @Get("payouts/:id")
  @ApiOperation({ summary: "Get payout detail" })
  async getPayoutDetail(@Param("id") payoutId: string) {
    return this.adminService.getPayoutDetail(payoutId);
  }

  @Put("payouts/:id/process")
  @ApiOperation({ summary: "Process or reject payout" })
  async processPayout(
    @Param("id") payoutId: string,
    @Body()
    body: { status: "paid" | "rejected"; txHash?: string; adminNote?: string },
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.adminService.processPayout(
      payoutId,
      body.status,
      body.txHash,
      body.adminNote,
      user.userId,
    );
  }

  @Get("payouts/stats")
  @ApiOperation({ summary: "Get payout statistics" })
  async getPayoutStats() {
    return this.adminService.getPayoutStats();
  }

  // Config
  @Get("config/pricing")
  @ApiOperation({ summary: "Get pricing config" })
  async getPricingConfig() {
    return this.adminService.getPricingConfig();
  }

  @Put("config/pricing/:id")
  @ApiOperation({ summary: "Update pricing config" })
  async updatePricingConfig(
    @Param("id") id: string,
    @Body() body: { priceUSD?: number; priceINR?: number; isActive?: boolean },
  ) {
    return this.adminService.updatePricingConfig(id, body);
  }

  @Get("config/challenges")
  @ApiOperation({ summary: "Get challenge config" })
  async getChallengeConfig() {
    return this.adminService.getChallengeConfig();
  }

  @Put("config/challenges/:id")
  @ApiOperation({ summary: "Update challenge config" })
  async updateChallengeConfig(@Param("id") id: string, @Body() body: any) {
    return this.adminService.updateChallengeConfig(id, body);
  }

  @Post("coupons")
  @ApiOperation({ summary: "Create new coupon" })
  async createCoupon(
    @Body()
    body: {
      code: string;
      discountPercent: number;
      maxUses: number;
      expiresAt?: Date;
    },
  ) {
    return this.adminService.createCoupon(
      body.code,
      body.discountPercent,
      body.maxUses,
      body.expiresAt,
    );
  }

  @Get("coupons")
  @ApiOperation({ summary: "Get all coupons" })
  async getCoupons() {
    return this.adminService.getCoupons();
  }

  @Delete("coupons/:id")
  @ApiOperation({ summary: "Soft delete coupon" })
  async deleteCoupon(@Param("id") id: string) {
    return this.adminService.deleteCoupon(id);
  }
}
