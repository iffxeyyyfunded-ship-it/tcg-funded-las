import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  UseGuards,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from "@nestjs/swagger";
import { AccountsService } from "./accounts.service";
import { SupabaseAuthGuard } from "../common/guards/supabase-auth.guard";
import {
  CurrentUser,
  CurrentUserData,
} from "../common/decorators/current-user.decorator";

@ApiTags("accounts")
@Controller("accounts")
@UseGuards(SupabaseAuthGuard)
@ApiBearerAuth()
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Get()
  @ApiOperation({ summary: "Get all trading accounts for current user" })
  async getAllAccounts(@CurrentUser() user: CurrentUserData) {
    return this.accountsService.getAllAccounts(user.userId);
  }

  @Get("summary")
  @ApiOperation({ summary: "Get aggregated account summary" })
  async getSummary(@CurrentUser() user: CurrentUserData) {
    return this.accountsService.getSummary(user.userId);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get account detail with challenge rules" })
  async getAccountDetail(
    @CurrentUser() user: CurrentUserData,
    @Param("id") accountId: string,
  ) {
    return this.accountsService.getAccountDetail(user.userId, accountId);
  }

  @Get(":id/progress")
  @ApiOperation({ summary: "Get challenge progress breakdown" })
  async getProgress(@Param("id") accountId: string) {
    return this.accountsService.getProgress(accountId);
  }

  @Post(":id/start-challenge")
  @ApiOperation({ summary: "Start challenge timer" })
  async startChallenge(
    @CurrentUser() user: CurrentUserData,
    @Param("id") accountId: string,
  ) {
    return this.accountsService.startChallenge(user.userId, accountId);
  }
}
