import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from "@nestjs/common";
import { SupabaseAuthGuard, JwtPayload } from "./supabase-auth.guard";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class AdminGuard extends SupabaseAuthGuard {
  constructor(private prisma: PrismaService) {
    super(null as any); // Pass config service to parent
  }

  // We need to override to add admin check after auth
  async canActivate(context: ExecutionContext): Promise<boolean> {
    // First, call parent to verify JWT
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers["authorization"];

    if (!authHeader) {
      throw new ForbiddenException("No authorization header");
    }

    const bearerToken = authHeader.replace("Bearer ", "");

    if (!bearerToken) {
      throw new ForbiddenException("No token provided");
    }

    try {
      // Import ConfigService dynamically to avoid circular dependency
      const { ConfigService } = await import("@nestjs/config");
      const configService = new ConfigService();

      const secret = configService.get<string>("SUPABASE_JWT_SECRET");
      if (!secret) {
        throw new ForbiddenException("JWT secret not configured");
      }

      const jwt = await import("jsonwebtoken");
      const decoded = jwt.verify(bearerToken, secret) as JwtPayload;

      // Attach user to request
      request.user = {
        userId: decoded.sub,
        email: decoded.email,
        role: decoded.role || "user",
      };

      // After auth, check user has admin role in DB
      const user = await this.prisma.user.findUnique({
        where: { supabaseId: decoded.sub },
        select: { role: true },
      });

      if (!user || user.role !== "admin") {
        throw new ForbiddenException("Admin access required");
      }

      return true;
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw error;
      }
      throw new ForbiddenException("Invalid token or not an admin");
    }
  }
}
