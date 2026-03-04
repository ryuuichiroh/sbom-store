import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Patch,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { SbomService } from './sbom.service';
import { CreateSbomDto } from './dto/create-sbom.dto';
import { UpdateSbomDto } from './dto/update-sbom.dto';
import { SearchSbomDto } from './dto/search-sbom.dto';
import { UpdateApprovalDto } from './dto/update-approval.dto';
import { AddTagsDto } from './dto/add-tags.dto';

@ApiTags('sboms')
@Controller('api/sboms')
@UsePipes(new ValidationPipe({ transform: true }))
export class SbomController {
  constructor(private readonly sbomService: SbomService) {}

  /**
   * POST /api/sboms
   * SBOM を新規作成します
   * Requirements: 6.1
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'SBOM の新規作成',
    description:
      '新しい SBOM を作成します。name と version の組み合わせは一意である必要があります。',
  })
  @ApiResponse({
    status: 201,
    description: 'SBOM が正常に作成されました',
    schema: {
      example: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'my-application',
        version: '1.0.0',
        format: 'spdx',
        content: { format: 'spdx', spdxVersion: 'SPDX-2.3' },
        approved: false,
        tags: [{ id: 'tag-id', name: 'production' }],
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: '入力バリデーションエラー',
    schema: {
      example: {
        statusCode: 400,
        message: 'Validation failed: name should not be empty',
      },
    },
  })
  @ApiResponse({
    status: 409,
    description: 'name と version の組み合わせが既に存在します',
    schema: {
      example: {
        statusCode: 409,
        message:
          "SBOM with name 'my-application' and version '1.0.0' already exists",
      },
    },
  })
  async create(@Body() createSbomDto: CreateSbomDto) {
    return this.sbomService.create(createSbomDto);
  }

  /**
   * GET /api/sboms
   * SBOM 一覧を取得します（ページネーション・フィルタリング対応）
   * Requirements: 6.2
   */
  @Get()
  @ApiOperation({
    summary: 'SBOM 一覧の取得',
    description:
      'SBOM の一覧を取得します。ページネーション、タグ、名前、承認状態でフィルタリングできます。',
  })
  @ApiResponse({
    status: 200,
    description: 'SBOM 一覧が正常に取得されました',
    schema: {
      example: {
        data: [
          {
            id: '123e4567-e89b-12d3-a456-426614174000',
            name: 'my-application',
            version: '1.0.0',
            format: 'spdx',
            content: { format: 'spdx' },
            approved: false,
            tags: [{ id: 'tag-id', name: 'production' }],
            createdAt: '2024-01-01T00:00:00.000Z',
            updatedAt: '2024-01-01T00:00:00.000Z',
          },
        ],
        total: 1,
      },
    },
  })
  async findAll(@Query() query: SearchSbomDto) {
    return this.sbomService.findAll(query);
  }

  /**
   * GET /api/sboms/:name/:version
   * 特定の SBOM を取得します
   * Requirements: 6.3
   */
  @Get(':name/:version')
  @ApiOperation({
    summary: '特定の SBOM の取得',
    description: 'name と version を指定して特定の SBOM を取得します。',
  })
  @ApiParam({
    name: 'name',
    description: 'SBOM の名前',
    example: 'my-application',
  })
  @ApiParam({
    name: 'version',
    description: 'SBOM のバージョン',
    example: '1.0.0',
  })
  @ApiResponse({
    status: 200,
    description: 'SBOM が正常に取得されました',
    schema: {
      example: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'my-application',
        version: '1.0.0',
        format: 'spdx',
        content: { format: 'spdx', spdxVersion: 'SPDX-2.3' },
        approved: false,
        tags: [{ id: 'tag-id', name: 'production' }],
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: '指定された SBOM が見つかりません',
    schema: {
      example: {
        statusCode: 404,
        message: 'SBOM not found: name=my-application, version=1.0.0',
      },
    },
  })
  async findOne(
    @Param('name') name: string,
    @Param('version') version: string,
  ) {
    return this.sbomService.findOne(name, version);
  }

  /**
   * PUT /api/sboms/:name/:version
   * SBOM を更新します（未承認の SBOM のみ）
   * Requirements: 6.4
   */
  @Put(':name/:version')
  @ApiOperation({
    summary: 'SBOM の更新',
    description: 'SBOM の内容を更新します。承認済みの SBOM は更新できません。',
  })
  @ApiParam({
    name: 'name',
    description: 'SBOM の名前',
    example: 'my-application',
  })
  @ApiParam({
    name: 'version',
    description: 'SBOM のバージョン',
    example: '1.0.0',
  })
  @ApiResponse({
    status: 200,
    description: 'SBOM が正常に更新されました',
    schema: {
      example: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'my-application',
        version: '1.0.0',
        format: 'cyclonedx',
        content: { format: 'cyclonedx' },
        approved: false,
        tags: [],
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T01:00:00.000Z',
      },
    },
  })
  @ApiResponse({
    status: 403,
    description: '承認済みの SBOM は更新できません',
    schema: {
      example: {
        statusCode: 403,
        message:
          'この SBOM は承認済みのため更新できません。別の名前またはバージョンで保存してください。',
        approvedConflict: true,
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: '指定された SBOM が見つかりません',
    schema: {
      example: {
        statusCode: 404,
        message: 'SBOM not found: name=my-application, version=1.0.0',
      },
    },
  })
  async update(
    @Param('name') name: string,
    @Param('version') version: string,
    @Body() updateSbomDto: UpdateSbomDto,
  ) {
    return this.sbomService.update(name, version, updateSbomDto);
  }

  /**
   * DELETE /api/sboms/:name/:version
   * SBOM を削除します（未承認の SBOM のみ）
   * Requirements: 6.5
   */
  @Delete(':name/:version')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'SBOM の削除',
    description: 'SBOM を削除します。承認済みの SBOM は削除できません。',
  })
  @ApiParam({
    name: 'name',
    description: 'SBOM の名前',
    example: 'my-application',
  })
  @ApiParam({
    name: 'version',
    description: 'SBOM のバージョン',
    example: '1.0.0',
  })
  @ApiResponse({
    status: 204,
    description: 'SBOM が正常に削除されました',
  })
  @ApiResponse({
    status: 403,
    description: '承認済みの SBOM は削除できません',
    schema: {
      example: {
        statusCode: 403,
        message:
          'この SBOM は承認済みのため削除できません。別の名前またはバージョンで保存してください。',
        approvedConflict: true,
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: '指定された SBOM が見つかりません',
    schema: {
      example: {
        statusCode: 404,
        message: 'SBOM not found: name=my-application, version=1.0.0',
      },
    },
  })
  async remove(@Param('name') name: string, @Param('version') version: string) {
    await this.sbomService.remove(name, version);
  }

  /**
   * PATCH /api/sboms/:name/:version/approve
   * 承認ステータスを変更します
   * Requirements: 6.6
   */
  @Patch(':name/:version/approve')
  @ApiOperation({
    summary: '承認ステータスの変更',
    description:
      'SBOM の承認ステータスを変更します。承認済みの SBOM でも変更可能です。',
  })
  @ApiParam({
    name: 'name',
    description: 'SBOM の名前',
    example: 'my-application',
  })
  @ApiParam({
    name: 'version',
    description: 'SBOM のバージョン',
    example: '1.0.0',
  })
  @ApiResponse({
    status: 200,
    description: '承認ステータスが正常に変更されました',
    schema: {
      example: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'my-application',
        version: '1.0.0',
        format: 'spdx',
        content: { format: 'spdx' },
        approved: true,
        tags: [],
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: '指定された SBOM が見つかりません',
    schema: {
      example: {
        statusCode: 404,
        message: 'SBOM not found: name=my-application, version=1.0.0',
      },
    },
  })
  async updateApprovalStatus(
    @Param('name') name: string,
    @Param('version') version: string,
    @Body() updateApprovalDto: UpdateApprovalDto,
  ) {
    return this.sbomService.updateApprovalStatus(
      name,
      version,
      updateApprovalDto.approved,
    );
  }

  /**
   * POST /api/sboms/:name/:version/tags
   * SBOM にタグを追加します
   * Requirements: 6.7
   */
  @Post(':name/:version/tags')
  @ApiOperation({
    summary: 'タグの追加',
    description:
      'SBOM にタグを追加します。存在しないタグは自動的に作成されます。',
  })
  @ApiParam({
    name: 'name',
    description: 'SBOM の名前',
    example: 'my-application',
  })
  @ApiParam({
    name: 'version',
    description: 'SBOM のバージョン',
    example: '1.0.0',
  })
  @ApiResponse({
    status: 200,
    description: 'タグが正常に追加されました',
    schema: {
      example: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'my-application',
        version: '1.0.0',
        format: 'spdx',
        content: { format: 'spdx' },
        approved: false,
        tags: [
          { id: 'tag-id-1', name: 'production' },
          { id: 'tag-id-2', name: 'release-2024Q1' },
        ],
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: '指定された SBOM が見つかりません',
    schema: {
      example: {
        statusCode: 404,
        message: 'SBOM not found: name=my-application, version=1.0.0',
      },
    },
  })
  async addTags(
    @Param('name') name: string,
    @Param('version') version: string,
    @Body() addTagsDto: AddTagsDto,
  ) {
    return this.sbomService.addTags(name, version, addTagsDto.tags);
  }

  /**
   * DELETE /api/sboms/:name/:version/tags/:tagName
   * SBOM からタグを削除します
   * Requirements: 6.8
   */
  @Delete(':name/:version/tags/:tagName')
  @ApiOperation({
    summary: 'タグの削除',
    description: 'SBOM からタグを削除します。',
  })
  @ApiParam({
    name: 'name',
    description: 'SBOM の名前',
    example: 'my-application',
  })
  @ApiParam({
    name: 'version',
    description: 'SBOM のバージョン',
    example: '1.0.0',
  })
  @ApiParam({
    name: 'tagName',
    description: '削除するタグの名前',
    example: 'production',
  })
  @ApiResponse({
    status: 200,
    description: 'タグが正常に削除されました',
    schema: {
      example: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'my-application',
        version: '1.0.0',
        format: 'spdx',
        content: { format: 'spdx' },
        approved: false,
        tags: [],
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: '指定された SBOM が見つかりません',
    schema: {
      example: {
        statusCode: 404,
        message: 'SBOM not found: name=my-application, version=1.0.0',
      },
    },
  })
  async removeTag(
    @Param('name') name: string,
    @Param('version') version: string,
    @Param('tagName') tagName: string,
  ) {
    return this.sbomService.removeTag(name, version, tagName);
  }
}
