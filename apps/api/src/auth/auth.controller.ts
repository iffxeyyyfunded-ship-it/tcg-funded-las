import {
  Controller,
  Post,
  Get,
  Put,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  NotImplementedException,
} from "@nestjs/common";
import { ApiTags, ApiOperation, ApiBearerAuth } from "@nestjs/swagger";
import { AuthService } from "./auth.service";
import { SupabaseAuthGuard } from "../common/guards/supabase-auth.guard";
import {
  CurrentUser,
  CurrentUserData,
} from "../common/decorators/current-user.decorator";
import { SyncProfileDto, UpdateProfileDto } from "./dto/profile.dto";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("sync-profile")
  @UseGuards(SupabaseAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Sync user profile from Supabase JWT" })
  @HttpCode(HttpStatus.OK)
  async syncProfile(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: SyncProfileDto,
  ) {
    return this.authService.syncProfile(user.userId, user.email, dto);
  }

  @Get("me")
  @UseGuards(SupabaseAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get current user profile" })
  async getMe(@CurrentUser() user: CurrentUserData) {
    return this.authService.getProfile(user.userId);
  }

  @Put("profile")
  @UseGuards(SupabaseAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Update user profile" })
  async updateProfile(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(user.userId, dto);
  }

  @Post("2fa/enable")
  @UseGuards(SupabaseAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Enable 2FA (stub for future)" })
  @HttpCode(HttpStatus.NOT_IMPLEMENTED)
  async enable2FA() {
    throw new NotImplementedException("2FA coming soon");
  }
}
