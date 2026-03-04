import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { Prisma } from '@prisma/client';

/**
 * Prisma エラーを HTTP エラーレスポンスに変換するカスタム例外フィルタ
 *
 * 対応する Prisma エラーコード:
 * - P2002: Unique constraint violation → 409 Conflict
 * - P2025: Record not found → 404 Not Found
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status: HttpStatus;
    let message: string;

    switch (exception.code) {
      case 'P2002':
        // Unique constraint violation
        status = HttpStatus.CONFLICT;
        message = this.getUniqueConstraintMessage(exception);
        this.logger.warn(`Unique constraint violation: ${message}`);
        break;

      case 'P2025':
        // Record not found
        status = HttpStatus.NOT_FOUND;
        message = 'SBOM not found';
        this.logger.warn(`Record not found: ${exception.message}`);
        break;

      default:
        // その他の Prisma エラーは 500 Internal Server Error として扱う
        status = HttpStatus.INTERNAL_SERVER_ERROR;
        message = 'Internal server error';
        this.logger.error(
          `Unhandled Prisma error: ${exception.code} - ${exception.message}`,
          exception.stack,
        );
        break;
    }

    response.status(status).json({
      statusCode: status,
      message,
    });
  }

  /**
   * P2002 エラーから適切なエラーメッセージを生成
   */
  private getUniqueConstraintMessage(
    exception: Prisma.PrismaClientKnownRequestError,
  ): string {
    // meta.target に制約違反したフィールド名が含まれる
    const target = exception.meta?.target as string[] | undefined;

    if (target && target.includes('name') && target.includes('version')) {
      return 'SBOM with this name and version combination already exists';
    }

    if (target && target.includes('name')) {
      return 'A record with this name already exists';
    }

    return 'Unique constraint violation';
  }
}
