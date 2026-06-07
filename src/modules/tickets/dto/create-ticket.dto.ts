import { IsEnum, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import {
  TicketCategory,
  TicketPriority,
} from '../../../generated/prisma/enums';

export class CreateTicketDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  subject!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  description!: string;

  @IsEnum(TicketCategory)
  category!: TicketCategory;

  @IsEnum(TicketPriority)
  priority!: TicketPriority;
}
