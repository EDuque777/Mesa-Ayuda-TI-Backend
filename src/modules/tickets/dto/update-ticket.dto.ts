import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  TicketCategory,
  TicketPriority,
} from '../../../generated/prisma/enums';

export class UpdateTicketDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  subject?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsEnum(TicketCategory)
  category?: TicketCategory;

  @IsOptional()
  @IsEnum(TicketPriority)
  priority?: TicketPriority;
}
