import { IsOptional, IsIn, IsObject, IsArray, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateSbomDto {
  @ApiPropertyOptional({
    description: 'SBOM のフォーマット',
    enum: ['spdx', 'cyclonedx'],
    example: 'spdx',
  })
  @IsOptional()
  @IsIn(['spdx', 'cyclonedx'])
  format?: 'spdx' | 'cyclonedx';

  @ApiPropertyOptional({
    description: 'SBOM の内容（UnifiedSBOM 形式の JSON オブジェクト）',
    example: {
      format: 'spdx',
      spdxVersion: 'SPDX-2.3',
      dataLicense: 'CC0-1.0',
      SPDXID: 'SPDXRef-DOCUMENT',
      name: 'my-application',
      documentNamespace: 'https://example.com/my-application-1.0.0',
      creationInfo: {
        created: '2024-01-01T00:00:00Z',
        creators: ['Tool: sbom-editor'],
      },
      packages: [],
    },
  })
  @IsOptional()
  @IsObject()
  content?: any;

  @ApiPropertyOptional({
    description: 'タグの配列',
    example: ['tag1', 'tag2'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}
