import { Controller, Get, Put, Param, Query, UseGuards } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiBearerAuth } from "@nestjs/swagger";
import { NotificationsService } from "./notifications.service";
import { SupabaseAuthGuard } from "../common/guards/supabase-auth.guard";
import {
  CurrentUser,
  CurrentUserData,
} from "../common/decorators/current-user.decorator";
import { PrismaService } from "../prisma/prisma.service";

@ApiTags("notifications")
@Controller("notifications")
@UseGuards(SupabaseAuthGuard)
@ApiBearerAuth()
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @ApiOperation({ summary: "Get user notifications" })
  async getNotifications(
    @CurrentUser() user: CurrentUserData,
    @Query("unreadOnly") unreadOnly?: boolean,
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 20,
  ) {
    const dbUser = await this.prisma.user.findUnique({
      where: { supabaseId: user.userId },
    });

    if (!dbUser) return { notifications: [], total: 0 };

    const where: any = { userId: dbUser.id };
    if (unreadOnly === true) {
      where.read = false;
    }

    const [notifications, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
    ]);

    return { notifications, total, page, limit };
  }

  @Put(":id/read")
  @ApiOperation({ summary: "Mark notification as read" })
  async markRead(
    @CurrentUser() user: CurrentUserData,
    @Param("id") notificationId: string,
  ) {
    const dbUser = await this.prisma.user.findUnique({
      where: { supabaseId: user.userId },
    });

    if (!dbUser) return { success: false };

    await this.prisma.notification.updateMany({
      where: { id: notificationId, userId: dbUser.id },
      data: { read: true },
    });

    return { success: true };
  }

  @Put("read-all")
  @ApiOperation({ summary: "Mark all notifications as read" })
  async markAllRead(@CurrentUser() user: CurrentUserData) {
    const dbUser = await this.prisma.user.findUnique({
      where: { supabaseId: user.userId },
    });

    if (!dbUser) return { success: false };

    await this.prisma.notification.updateMany({
      where: { userId: dbUser.id, read: false },
      data: { read: true },
    });

    return { success: true };
  }

  @Get("count")
  @ApiOperation({ summary: "Get unread notification count" })
  async getUnreadCount(@CurrentUser() user: CurrentUserData) {
    const dbUser = await this.prisma.user.findUnique({
      where: { supabaseId: user.userId },
    });

    if (!dbUser) return { unread: 0 };

    const count = await this.prisma.notification.count({
      where: { userId: dbUser.id, read: false },
    });

    return { unread: count };
  }
}
