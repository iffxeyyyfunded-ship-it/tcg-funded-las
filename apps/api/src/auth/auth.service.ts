import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { SyncProfileDto, UpdateProfileDto } from "./dto/profile.dto";
import { NotificationsService } from "../notifications/notifications.service";

export interface UserProfile {
  id: string;
  supabaseId: string;
  email: string;
  fullName?: string;
  phone?: string;
  country?: string;
  kycStatus: string;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  async syncProfile(
    supabaseId: string,
    email: string,
    dto: SyncProfileDto,
  ): Promise<UserProfile> {
    // Find or create Profile in DB using supabaseId from JWT
    let profile = await this.prisma.profile.findUnique({
      where: { supabaseId },
    });

    if (!profile) {
      // First time: create profile
      profile = await this.prisma.profile.create({
        data: {
          supabaseId,
          email,
          fullName: dto.fullName,
          phone: dto.phone,
          country: dto.country,
          kycStatus: "PENDING",
        },
      });

      // Send welcome email via Resend
      await this.notificationsService.sendWelcomeEmail(email, dto.fullName);
    } else {
      // Update if provided
      profile = await this.prisma.profile.update({
        where: { id: profile.id },
        data: {
          ...(dto.fullName && { fullName: dto.fullName }),
          ...(dto.phone && { phone: dto.phone }),
          ...(dto.country && { country: dto.country }),
        },
      });
    }

    return this.mapToUserProfile(profile);
  }

  async getProfile(
    supabaseId: string,
  ): Promise<
    UserProfile & { accountCount: number; notificationCount: number }
  > {
    const profile = await this.prisma.profile.findUnique({
      where: { supabaseId },
      include: {
        accounts: {
          select: { id: true },
        },
        notifications: {
          where: { read: false },
          select: { id: true },
        },
      },
    });

    if (!profile) {
      throw new Error("Profile not found");
    }

    return {
      ...this.mapToUserProfile(profile),
      accountCount: profile.accounts.length,
      notificationCount: profile.notifications.length,
    };
  }

  async updateProfile(
    supabaseId: string,
    dto: UpdateProfileDto,
  ): Promise<UserProfile> {
    const profile = await this.prisma.profile.update({
      where: { supabaseId },
      data: {
        fullName: dto.fullName,
        phone: dto.phone,
        country: dto.country,
      },
    });

    return this.mapToUserProfile(profile);
  }

  private mapToUserProfile(profile: any): UserProfile {
    return {
      id: profile.id,
      supabaseId: profile.supabaseId,
      email: profile.email,
      fullName: profile.fullName,
      phone: profile.phone,
      country: profile.country,
      kycStatus: profile.kycStatus,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    };
  }
}
