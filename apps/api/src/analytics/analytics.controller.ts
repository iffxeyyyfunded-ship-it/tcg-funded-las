import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiBearerAuth } from "@nestjs/swagger";
import { AnalyticsService } from "./analytics.service";
import { SupabaseAuthGuard } from "../common/guards/supabase-auth.guard";
import {
  CurrentUser,
  CurrentUserData,
} from "../common/decorators/current-user.decorator";

@ApiTags("analytics")
@Controller("analytics")
@UseGuards(SupabaseAuthGuard)
@ApiBearerAuth()
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get(":accountId/equity-curve")
  @ApiOperation({ summary: "Get equity curve data" })
  async getEquityCurve(
    @Param("accountId") accountId: string,
    @Query("days") days: number = 30,
  ) {
    return this.analyticsService.getEquityCurve(accountId, Math.min(days, 365));
  }

  @Get(":accountId/stats")
  @ApiOperation({ summary: "Get comprehensive trading stats" })
  async getStats(@Param("accountId") accountId: string) {
    return this.analyticsService.getStats(accountId);
  }

  @Get(":accountId/heatmap")
  @ApiOperation({ summary: "Get trading heatmap data" })
  async getHeatmap(@Param("accountId") accountId: string) {
    return this.analyticsService.getHeatmap(accountId);
  }

  @Get(":accountId/symbol-breakdown")
  @ApiOperation({ summary: "Get PnL breakdown by symbol" })
  async getSymbolBreakdown(@Param("accountId") accountId: string) {
    return this.analyticsService.getSymbolBreakdown(accountId);
  }
}
