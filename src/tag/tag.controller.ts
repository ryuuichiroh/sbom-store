import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { TagService } from './tag.service';

@ApiTags('tags')
@Controller('api/tags')
export class TagController {
  constructor(private readonly tagService: TagService) {}

  /**
   * GET /api/tags
   * 全タグ一覧を取得します
   * Requirements: 6.9
   */
  @Get()
  @ApiOperation({
    summary: '全タグ一覧の取得',
    description: 'システムに登録されているすべてのタグを取得します。',
  })
  @ApiResponse({
    status: 200,
    description: 'タグ一覧が正常に取得されました',
    schema: {
      example: [
        {
          id: '123e4567-e89b-12d3-a456-426614174000',
          name: 'production',
        },
        {
          id: '123e4567-e89b-12d3-a456-426614174001',
          name: 'release-2024Q1',
        },
      ],
    },
  })
  async findAll() {
    return this.tagService.findAll();
  }
}
