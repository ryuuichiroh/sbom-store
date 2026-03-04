import {
  Injectable,
  ConflictException,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSbomDto } from './dto/create-sbom.dto';
import { UpdateSbomDto } from './dto/update-sbom.dto';
import { SearchSbomDto } from './dto/search-sbom.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class SbomService {
  private readonly logger = new Logger(SbomService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * SBOM を作成します
   * - name+version の重複チェック（Prisma の unique 制約で自動実施）
   * - Prisma P2002 エラーを 409 Conflict に変換
   * - タグの自動作成と関連付け
   * - デフォルトで approved=false
   */
  async create(dto: CreateSbomDto) {
    try {
      // タグの処理: connectOrCreate を使用してタグを自動作成
      const tagConnections = dto.tags
        ? dto.tags.map((tagName) => ({
            tag: {
              connectOrCreate: {
                where: { name: tagName },
                create: { name: tagName },
              },
            },
          }))
        : [];

      // SBOM を作成
      const sbom = await this.prisma.sbom.create({
        data: {
          name: dto.name,
          version: dto.version,
          format: dto.format,
          content: dto.content as Prisma.JsonObject,
          approved: false, // デフォルトで未承認
          tags: {
            create: tagConnections,
          },
        },
        include: {
          tags: {
            include: {
              tag: true,
            },
          },
        },
      });

      this.logger.log(`SBOM created: name=${dto.name}, version=${dto.version}`);

      // タグを文字列配列に変換
      return {
        ...sbom,
        tags: sbom.tags.map((t) => t.tag.name),
      };
    } catch (error: unknown) {
      // Prisma P2002 エラー（unique constraint violation）を 409 Conflict に変換
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        this.logger.warn(
          `Duplicate SBOM creation attempt: name=${dto.name}, version=${dto.version}`,
        );
        throw new ConflictException(
          `SBOM with name '${dto.name}' and version '${dto.version}' already exists`,
        );
      }

      // その他のエラーはそのまま再スロー
      const err = error instanceof Error ? error : new Error(String(error));
      this.logger.error(`Failed to create SBOM: ${err.message}`, err.stack);
      throw error;
    }
  }

  /**
   * name と version で SBOM を取得します
   * - 存在しない場合は 404 Not Found エラー
   * - Prisma P2025 エラーを 404 に変換
   */
  async findOne(name: string, version: string) {
    try {
      const sbom = await this.prisma.sbom.findUnique({
        where: {
          name_version: {
            name,
            version,
          },
        },
        include: {
          tags: {
            include: {
              tag: true,
            },
          },
        },
      });

      if (!sbom) {
        this.logger.warn(`SBOM not found: name=${name}, version=${version}`);
        throw new NotFoundException(
          `SBOM not found: name=${name}, version=${version}`,
        );
      }

      this.logger.log(`SBOM retrieved: name=${name}, version=${version}`);

      // タグを文字列配列に変換
      return {
        ...sbom,
        tags: sbom.tags.map((t) => t.tag.name),
      };
    } catch (error: unknown) {
      // Prisma P2025 エラー（record not found）を 404 Not Found に変換
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2025'
      ) {
        this.logger.warn(`SBOM not found: name=${name}, version=${version}`);
        throw new NotFoundException(
          `SBOM not found: name=${name}, version=${version}`,
        );
      }

      // NotFoundException はそのまま再スロー
      if (error instanceof NotFoundException) {
        throw error;
      }

      // その他のエラーはそのまま再スロー
      const err = error instanceof Error ? error : new Error(String(error));
      this.logger.error(`Failed to retrieve SBOM: ${err.message}`, err.stack);
      throw error;
    }
  }

  /**
   * SBOM 一覧を取得します（ページネーション・フィルタリング対応）
   * - ページネーション: page, limit
   * - タグフィルタリング: tag（完全一致）
   * - 名前部分一致検索: name（case-insensitive）
   * - 承認状態フィルタリング: approved
   * - 複数フィルタの組み合わせ対応
   */
  async findAll(query: SearchSbomDto) {
    const { page = 1, limit = 20, tag, name, approved } = query;

    // Prisma where 条件の構築
    const where: Prisma.SbomWhereInput = {};

    // タグフィルタリング
    if (tag) {
      where.tags = {
        some: {
          tag: {
            name: tag,
          },
        },
      };
    }

    // 名前部分一致検索（case-insensitive）
    if (name) {
      where.name = {
        contains: name,
        mode: 'insensitive',
      };
    }

    // 承認状態フィルタリング
    if (approved !== undefined) {
      where.approved = approved;
    }

    // ページネーション計算
    const skip = (page - 1) * limit;

    try {
      // 並列実行: データ取得と総件数取得
      const [data, total] = await Promise.all([
        this.prisma.sbom.findMany({
          where,
          skip,
          take: limit,
          include: {
            tags: {
              include: {
                tag: true,
              },
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
        }),
        this.prisma.sbom.count({ where }),
      ]);

      this.logger.log(
        `SBOM list retrieved: page=${page}, limit=${limit}, total=${total}, filters=${JSON.stringify({ tag, name, approved })}`,
      );

      // タグを文字列配列に変換
      const formattedData = data.map((sbom) => ({
        ...sbom,
        tags: sbom.tags.map((t) => t.tag.name),
      }));

      return { data: formattedData, total };
    } catch (error: unknown) {
      const err = error instanceof Error ? error : new Error(String(error));
      this.logger.error(
        `Failed to retrieve SBOM list: ${err.message}`,
        err.stack,
      );
      throw error;
    }
  }

  /**
   * SBOM を更新します
   * - 承認済み SBOM のチェック
   * - 承認済みの場合は 403 Forbidden エラー (approvedConflict: true)
   * - updatedAt は Prisma が自動更新
   */
  async update(name: string, version: string, dto: UpdateSbomDto) {
    try {
      // まず SBOM を取得して承認状態をチェック
      const existingSbom = await this.findOne(name, version);

      // 承認済み SBOM の更新を拒否
      if (existingSbom.approved) {
        this.logger.warn(
          `Update rejected for approved SBOM: name=${name}, version=${version}`,
        );
        throw new ForbiddenException({
          statusCode: 403,
          message:
            'この SBOM は承認済みのため更新できません。別の名前またはバージョンで保存してください。',
          approvedConflict: true,
        });
      }

      // 更新データの構築
      const updateData: Prisma.SbomUpdateInput = {};
      if (dto.format !== undefined) {
        updateData.format = dto.format;
      }
      if (dto.content !== undefined) {
        updateData.content = dto.content as Prisma.JsonObject;
      }
      // タグの更新: 既存のタグ関連を削除して新しいタグを設定
      if (dto.tags !== undefined) {
        updateData.tags = {
          deleteMany: {},
          create: dto.tags.map((tagName) => ({
            tag: {
              connectOrCreate: {
                where: { name: tagName },
                create: { name: tagName },
              },
            },
          })),
        };
      }

      // SBOM を更新（updatedAt は自動更新）
      const updatedSbom = await this.prisma.sbom.update({
        where: {
          name_version: {
            name,
            version,
          },
        },
        data: updateData,
        include: {
          tags: {
            include: {
              tag: true,
            },
          },
        },
      });

      this.logger.log(`SBOM updated: name=${name}, version=${version}`);

      // タグを文字列配列に変換
      return {
        ...updatedSbom,
        tags: updatedSbom.tags.map((t) => t.tag.name),
      };
    } catch (error: unknown) {
      // ForbiddenException はそのまま再スロー
      if (error instanceof ForbiddenException) {
        throw error;
      }

      // NotFoundException はそのまま再スロー（findOne から）
      if (error instanceof NotFoundException) {
        throw error;
      }

      // Prisma P2025 エラー（record not found）を 404 Not Found に変換
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2025'
      ) {
        this.logger.warn(`SBOM not found: name=${name}, version=${version}`);
        throw new NotFoundException(
          `SBOM not found: name=${name}, version=${version}`,
        );
      }

      // その他のエラーはそのまま再スロー
      const err = error instanceof Error ? error : new Error(String(error));
      this.logger.error(`Failed to update SBOM: ${err.message}`, err.stack);
      throw error;
    }
  }

  /**
   * SBOM を削除します
   * - 承認済み SBOM のチェック
   * - 承認済みの場合は 403 Forbidden エラー (approvedConflict: true)
   * - タグ関連は Cascade で自動削除
   */
  async remove(name: string, version: string) {
    try {
      // まず SBOM を取得して承認状態をチェック
      const existingSbom = await this.findOne(name, version);

      // 承認済み SBOM の削除を拒否
      if (existingSbom.approved) {
        this.logger.warn(
          `Delete rejected for approved SBOM: name=${name}, version=${version}`,
        );
        throw new ForbiddenException({
          statusCode: 403,
          message:
            'この SBOM は承認済みのため削除できません。別の名前またはバージョンで保存してください。',
          approvedConflict: true,
        });
      }

      // SBOM を削除（タグ関連は Cascade で自動削除）
      await this.prisma.sbom.delete({
        where: {
          name_version: {
            name,
            version,
          },
        },
      });

      this.logger.log(`SBOM deleted: name=${name}, version=${version}`);
    } catch (error: unknown) {
      // ForbiddenException はそのまま再スロー
      if (error instanceof ForbiddenException) {
        throw error;
      }

      // NotFoundException はそのまま再スロー（findOne から）
      if (error instanceof NotFoundException) {
        throw error;
      }

      // Prisma P2025 エラー（record not found）を 404 Not Found に変換
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2025'
      ) {
        this.logger.warn(`SBOM not found: name=${name}, version=${version}`);
        throw new NotFoundException(
          `SBOM not found: name=${name}, version=${version}`,
        );
      }

      // その他のエラーはそのまま再スロー
      const err = error instanceof Error ? error : new Error(String(error));
      this.logger.error(`Failed to delete SBOM: ${err.message}`, err.stack);
      throw error;
    }
  }

  /**
   * 承認ステータスを変更します
   * - 承認済み SBOM でも変更可能（承認解除が可能）
   * - updatedAt は Prisma が自動更新
   */
  async updateApprovalStatus(name: string, version: string, approved: boolean) {
    try {
      // SBOM の存在確認（存在しない場合は 404 エラー）
      await this.findOne(name, version);

      // 承認ステータスを更新
      const updatedSbom = await this.prisma.sbom.update({
        where: {
          name_version: {
            name,
            version,
          },
        },
        data: {
          approved,
        },
        include: {
          tags: {
            include: {
              tag: true,
            },
          },
        },
      });

      this.logger.log(
        `SBOM approval status updated: name=${name}, version=${version}, approved=${approved}`,
      );

      // タグを文字列配列に変換
      return {
        ...updatedSbom,
        tags: updatedSbom.tags.map((t) => t.tag.name),
      };
    } catch (error: unknown) {
      // NotFoundException はそのまま再スロー（findOne から）
      if (error instanceof NotFoundException) {
        throw error;
      }

      // Prisma P2025 エラー（record not found）を 404 Not Found に変換
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2025'
      ) {
        this.logger.warn(`SBOM not found: name=${name}, version=${version}`);
        throw new NotFoundException(
          `SBOM not found: name=${name}, version=${version}`,
        );
      }

      // その他のエラーはそのまま再スロー
      const err = error instanceof Error ? error : new Error(String(error));
      this.logger.error(
        `Failed to update approval status: ${err.message}`,
        err.stack,
      );
      throw error;
    }
  }

  /**
   * SBOM に複数のタグを一括追加します
   * - タグが存在しない場合は自動作成
   * - 既に関連付けられているタグは無視（重複エラーを回避）
   */
  async addTags(name: string, version: string, tags: string[]) {
    try {
      // SBOM の存在確認（存在しない場合は 404 エラー）
      const existingSbom = await this.findOne(name, version);

      // 重複を除去
      const uniqueTags = [...new Set(tags)];

      // トランザクションで各タグを処理
      await this.prisma.$transaction(async (tx) => {
        for (const tagName of uniqueTags) {
          // タグを取得または作成
          const tag = await tx.tag.upsert({
            where: { name: tagName },
            create: { name: tagName },
            update: {},
          });

          // SbomTag の関連を作成（既に存在する場合はスキップ）
          try {
            await tx.sbomTag.create({
              data: {
                sbomId: existingSbom.id,
                tagId: tag.id,
              },
            });
          } catch (error: unknown) {
            // P2002 (unique constraint violation) は無視
            if (
              !(
                typeof error === 'object' &&
                error !== null &&
                'code' in error &&
                error.code === 'P2002'
              )
            ) {
              throw error;
            }
          }
        }
      });

      this.logger.log(
        `Tags added to SBOM: name=${name}, version=${version}, tags=${uniqueTags.join(', ')}`,
      );

      // 更新後の SBOM を返す
      return this.findOne(name, version);
    } catch (error: unknown) {
      // NotFoundException はそのまま再スロー（findOne から）
      if (error instanceof NotFoundException) {
        throw error;
      }

      // その他のエラーはそのまま再スロー
      const err = error instanceof Error ? error : new Error(String(error));
      this.logger.error(`Failed to add tags: ${err.message}`, err.stack);
      throw error;
    }
  }

  /**
   * SBOM から指定されたタグを削除します
   * - タグとの関連付けのみを削除（タグ自体は削除しない）
   * - 存在しないタグの場合は何もしない
   */
  async removeTag(name: string, version: string, tagName: string) {
    try {
      // SBOM の存在確認（存在しない場合は 404 エラー）
      await this.findOne(name, version);

      // タグを検索
      const tag = await this.prisma.tag.findUnique({
        where: { name: tagName },
      });

      // タグが存在しない場合は何もしない
      if (!tag) {
        this.logger.warn(
          `Tag not found, nothing to remove: name=${name}, version=${version}, tag=${tagName}`,
        );
        return this.findOne(name, version);
      }

      // タグとの関連付けを削除
      await this.prisma.sbomTag.deleteMany({
        where: {
          sbom: {
            name,
            version,
          },
          tagId: tag.id,
        },
      });

      this.logger.log(
        `Tag removed from SBOM: name=${name}, version=${version}, tag=${tagName}`,
      );

      // 更新後の SBOM を返す
      return this.findOne(name, version);
    } catch (error: unknown) {
      // NotFoundException はそのまま再スロー（findOne から）
      if (error instanceof NotFoundException) {
        throw error;
      }

      // その他のエラーはそのまま再スロー
      const err = error instanceof Error ? error : new Error(String(error));
      this.logger.error(`Failed to remove tag: ${err.message}`, err.stack);
      throw error;
    }
  }
}
