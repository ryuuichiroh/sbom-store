import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

/**
 * HTTP 例外を標準化されたエラーレスポンスに変換するカスタム例外フィルタ
 *
 * エラーレスポンス形式:
 * {
 *   statusCode: number,
 *   message: string,
 *   approvedConflict?: boolean
 * }
 */
@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    // エラーレスポンスの構築
    let errorResponse: {
      statusCode: number;
      message: string;
      approvedConflict?: boolean;
    };

    if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      // カスタムレスポンスオブジェクトの場合（approvedConflict フラグを含む可能性がある）
      const customResponse = exceptionResponse as Record<string, unknown>;

      errorResponse = {
        statusCode: status,
        message:
          typeof customResponse.message === 'string'
            ? customResponse.message
            : exception.message,
      };

      // approvedConflict フラグが存在する場合は追加
      if (customResponse.approvedConflict === true) {
        errorResponse.approvedConflict = true;
      }
    } else {
      // 文字列メッセージの場合
      errorResponse = {
        statusCode: status,
        message: exceptionResponse,
      };
    }

    // ログ出力
    if (status >= 500) {
      this.logger.error(
        `HTTP ${status} Error: ${errorResponse.message}`,
        exception.stack,
      );
    } else {
      this.logger.warn(`HTTP ${status} Error: ${errorResponse.message}`);
    }

    response.status(status).json(errorResponse);
  }
}
