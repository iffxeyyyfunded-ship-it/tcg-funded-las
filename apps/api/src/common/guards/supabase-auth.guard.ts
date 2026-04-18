import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as jwt from "jsonwebtoken";

export interface JwtPayload {
  sub: string;
  email: string;
  role?: string;
  [key: string]: unknown;
}

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  constructor(private configService: ConfigService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers["authorization"];

    if (!authHeader) {
      throw new UnauthorizedException("No authorization header");
    }

    const bearerToken = authHeader.replace("Bearer ", "");

    if (!bearerToken) {
      throw new UnauthorizedException("No token provided");
    }

    try {
      const secret = this.configService.get<string>("SUPABASE_JWT_SECRET");
      if (!secret) {
        throw new UnauthorizedException("JWT secret not configured");
      }

      const decoded = jwt.verify(bearerToken, secret) as JwtPayload;

      // Decode payload: { sub: userId, email, role }
      request.user = {
        userId: decoded.sub,
        email: decoded.email,
        role: decoded.role || "user",
      };

      return true;
    } catch (error) {
      throw new UnauthorizedException("Invalid token");
    }
  }
}
