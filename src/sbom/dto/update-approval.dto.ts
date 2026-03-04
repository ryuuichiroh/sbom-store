import { IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateApprovalDto {
  @ApiProperty({
    description: '承認状態（true: 承認済み、false: 未承認）',
    example: true,
  })
  @IsBoolean()
  approved: boolean;
}
