import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Tag } from '@prisma/client';

@Injectable()
export class TagService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 全タグ一覧を取得
   * Requirements: 3.3
   */
  async findAll(): Promise<Tag[]> {
    return this.prisma.tag.findMany({
      orderBy: {
        name: 'asc',
      },
    });
  }

  /**
   * タグを取得または作成
   * 存在する場合は既存のタグを返し、存在しない場合は新規作成
   * Requirements: 3.3
   */
  async findOrCreate(name: string): Promise<Tag> {
    // まず既存のタグを検索
    let tag = await this.prisma.tag.findUnique({
      where: { name },
    });

    // 存在しない場合は新規作成
    if (!tag) {
      tag = await this.prisma.tag.create({
        data: { name },
      });
    }

    return tag;
  }
}
