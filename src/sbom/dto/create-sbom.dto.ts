import {
  IsNotEmpty,
  IsString,
  IsIn,
  IsObject,
  IsOptional,
  IsArray,
  Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSbomDto {
  @ApiProperty({
    description: 'SBOM の名前（製品名など）',
    example: 'my-application',
  })
  @IsNotEmpty()
  @IsString()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : (value as string),
  )
  @Matches(/\S/, { message: 'name must not be whitespace only' })
  name: string;

  @ApiProperty({
    description: 'SBOM のバージョン',
    example: '1.0.0',
  })
  @IsNotEmpty()
  @IsString()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : (value as string),
  )
  @Matches(/\S/, { message: 'version must not be whitespace only' })
  version: string;

  @ApiProperty({
    description: 'SBOM のフォーマット',
    enum: ['spdx', 'cyclonedx'],
    example: 'spdx',
  })
  @IsIn(['spdx', 'cyclonedx'])
  format: 'spdx' | 'cyclonedx';

  @ApiProperty({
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
  @IsObject()
  content: any;

  @ApiPropertyOptional({
    description: 'SBOM に付与するタグのリスト',
    type: [String],
    example: ['release-2024Q1', 'production'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}
