import { IsString, IsOptional, IsEmail, MaxLength } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class SyncProfileDto {
  @ApiPropertyOptional({ description: "User full name" })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  fullName?: string;

  @ApiPropertyOptional({ description: "Phone number" })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string;

  @ApiPropertyOptional({ description: "Country code" })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  country?: string;
}

export class UpdateProfileDto {
  @ApiProperty({ description: "User full name" })
  @IsString()
  @MaxLength(255)
  fullName: string;

  @ApiProperty({ description: "Phone number" })
  @IsString()
  @MaxLength(50)
  phone: string;

  @ApiProperty({ description: "Country code" })
  @IsString()
  @MaxLength(10)
  country: string;
}
