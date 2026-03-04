import { Test, TestingModule } from '@nestjs/testing';
import { TagService } from './tag.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TagService', () => {
  let service: TagService;
  let prisma: PrismaService;

  const mockPrismaService = {
    tag: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TagService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    })
      .setLogger({
        log: jest.fn(),
        error: jest.fn(),
        warn: jest.fn(),
        debug: jest.fn(),
        verbose: jest.fn(),
        fatal: jest.fn(),
      })
      .compile();

    service = module.get<TagService>(TagService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return all tags ordered by name', async () => {
      const mockTags = [
        { id: 'uuid-1', name: 'production' },
        { id: 'uuid-2', name: 'release-2024Q1' },
        { id: 'uuid-3', name: 'reviewed' },
      ];

      mockPrismaService.tag.findMany.mockResolvedValue(mockTags);

      const result = await service.findAll();

      expect(result).toEqual(mockTags);
      expect(prisma.tag.findMany).toHaveBeenCalledWith({
        orderBy: {
          name: 'asc',
        },
      });
    });

    it('should return empty array when no tags exist', async () => {
      mockPrismaService.tag.findMany.mockResolvedValue([]);

      const result = await service.findAll();

      expect(result).toEqual([]);
      expect(prisma.tag.findMany).toHaveBeenCalledWith({
        orderBy: {
          name: 'asc',
        },
      });
    });
  });

  describe('findOrCreate', () => {
    const tagName = 'production';
    const mockExistingTag = {
      id: 'uuid-1',
      name: 'production',
    };

    it('should return existing tag if it exists', async () => {
      mockPrismaService.tag.findUnique.mockResolvedValue(mockExistingTag);

      const result = await service.findOrCreate(tagName);

      expect(result).toEqual(mockExistingTag);
      expect(prisma.tag.findUnique).toHaveBeenCalledWith({
        where: { name: tagName },
      });
      expect(prisma.tag.create).not.toHaveBeenCalled();
    });

    it('should create new tag if it does not exist', async () => {
      const mockNewTag = {
        id: 'uuid-2',
        name: 'new-tag',
      };

      mockPrismaService.tag.findUnique.mockResolvedValue(null);
      mockPrismaService.tag.create.mockResolvedValue(mockNewTag);

      const result = await service.findOrCreate('new-tag');

      expect(result).toEqual(mockNewTag);
      expect(prisma.tag.findUnique).toHaveBeenCalledWith({
        where: { name: 'new-tag' },
      });
      expect(prisma.tag.create).toHaveBeenCalledWith({
        data: { name: 'new-tag' },
      });
    });

    it('should handle multiple calls for the same tag', async () => {
      mockPrismaService.tag.findUnique.mockResolvedValue(mockExistingTag);

      const result1 = await service.findOrCreate(tagName);
      const result2 = await service.findOrCreate(tagName);

      expect(result1).toEqual(mockExistingTag);
      expect(result2).toEqual(mockExistingTag);
      expect(prisma.tag.findUnique).toHaveBeenCalledTimes(2);
      expect(prisma.tag.create).not.toHaveBeenCalled();
    });
  });
});
