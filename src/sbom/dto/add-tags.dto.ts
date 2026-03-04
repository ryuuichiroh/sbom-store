import { IsArray, IsString, ArrayNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AddTagsDto {
  @ApiProperty({
    description: '追加するタグのリスト',
    type: [String],
    example: ['release-2024Q1', 'reviewed'],
  })
  @IsArray()
  @IsString({ each: true })
  @ArrayNotEmpty()
  tags: string[];
}
