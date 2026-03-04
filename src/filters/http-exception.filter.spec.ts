import { HttpExceptionFilter } from './http-exception.filter';
import {
  ArgumentsHost,
  HttpException,
  HttpStatus,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;
  let mockResponse: any;
  let mockArgumentsHost: ArgumentsHost;

  beforeEach(() => {
    filter = new HttpExceptionFilter();

    // モックレスポンスオブジェクト
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };

    // モック ArgumentsHost
    mockArgumentsHost = {
      switchToHttp: jest.fn().mockReturnValue({
        getResponse: jest.fn().mockReturnValue(mockResponse),
      }),
    } as any;
  });

  describe('Standard HTTP exceptions', () => {
    it('should handle 400 Bad Request with validation errors', () => {
      const exception = new BadRequestException(
        'Validation failed: name should not be empty',
      );

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
      expect(mockResponse.json).toHaveBeenCalledWith({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Validation failed: name should not be empty',
      });
    });

    it('should handle 404 Not Found', () => {
      const exception = new NotFoundException(
        'SBOM not found: name=example, version=1.0.0',
      );

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
      expect(mockResponse.json).toHaveBeenCalledWith({
        statusCode: HttpStatus.NOT_FOUND,
        message: 'SBOM not found: name=example, version=1.0.0',
      });
    });

    it('should handle 409 Conflict', () => {
      const exception = new ConflictException(
        "SBOM with name 'example' and version '1.0.0' already exists",
      );

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
      expect(mockResponse.json).toHaveBeenCalledWith({
        statusCode: HttpStatus.CONFLICT,
        message: "SBOM with name 'example' and version '1.0.0' already exists",
      });
    });

    it('should handle 500 Internal Server Error', () => {
      const exception = new HttpException(
        'Internal server error',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
      expect(mockResponse.json).toHaveBeenCalledWith({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Internal server error',
      });
    });
  });

  describe('Custom error responses with approvedConflict flag', () => {
    it('should include approvedConflict flag for approved SBOM update rejection', () => {
      const exception = new ForbiddenException({
        statusCode: 403,
        message:
          'この SBOM は承認済みのため更新できません。別の名前またはバージョンで保存してください。',
        approvedConflict: true,
      });

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
      expect(mockResponse.json).toHaveBeenCalledWith({
        statusCode: HttpStatus.FORBIDDEN,
        message:
          'この SBOM は承認済みのため更新できません。別の名前またはバージョンで保存してください。',
        approvedConflict: true,
      });
    });

    it('should include approvedConflict flag for approved SBOM deletion rejection', () => {
      const exception = new ForbiddenException({
        statusCode: 403,
        message:
          'この SBOM は承認済みのため削除できません。別の名前またはバージョンで保存してください。',
        approvedConflict: true,
      });

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
      expect(mockResponse.json).toHaveBeenCalledWith({
        statusCode: HttpStatus.FORBIDDEN,
        message:
          'この SBOM は承認済みのため削除できません。別の名前またはバージョンで保存してください。',
        approvedConflict: true,
      });
    });

    it('should not include approvedConflict flag for regular 403 errors', () => {
      const exception = new ForbiddenException('Access denied');

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
      expect(mockResponse.json).toHaveBeenCalledWith({
        statusCode: HttpStatus.FORBIDDEN,
        message: 'Access denied',
      });
      expect(mockResponse.json).not.toHaveBeenCalledWith(
        expect.objectContaining({ approvedConflict: expect.anything() }),
      );
    });
  });

  describe('Error response format', () => {
    it('should always include statusCode and message', () => {
      const exception = new NotFoundException('Resource not found');

      filter.catch(exception, mockArgumentsHost);

      const responseCall = mockResponse.json.mock.calls[0][0];
      expect(responseCall).toHaveProperty('statusCode');
      expect(responseCall).toHaveProperty('message');
    });

    it('should handle exception with object response', () => {
      const exception = new HttpException(
        {
          statusCode: 400,
          message: 'Custom error message',
        },
        HttpStatus.BAD_REQUEST,
      );

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
      expect(mockResponse.json).toHaveBeenCalledWith({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Custom error message',
      });
    });
  });
});
