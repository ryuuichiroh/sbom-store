import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { SbomService } from './sbom.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSbomDto } from './dto/create-sbom.dto';
import { UpdateSbomDto } from './dto/update-sbom.dto';

describe('SbomService', () => {
  let service: SbomService;
  let prisma: PrismaService;

  const mockPrismaService = {
    sbom: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SbomService,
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

    service = module.get<SbomService>(SbomService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const validDto: CreateSbomDto = {
      name: 'test-sbom',
      version: '1.0.0',
      format: 'spdx',
      content: { spdxVersion: 'SPDX-2.3' },
    };

    const mockCreatedSbom = {
      id: 'uuid-123',
      name: 'test-sbom',
      version: '1.0.0',
      format: 'spdx',
      content: { spdxVersion: 'SPDX-2.3' },
      approved: false,
      tags: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should create a new SBOM without tags', async () => {
      mockPrismaService.sbom.create.mockResolvedValue(mockCreatedSbom);

      const result = await service.create(validDto);

      expect(result).toEqual(mockCreatedSbom);
      expect(prisma.sbom.create).toHaveBeenCalledWith({
        data: {
          name: validDto.name,
          version: validDto.version,
          format: validDto.format,
          content: validDto.content,
          approved: false,
          tags: {
            create: [],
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
    });

    it('should create a new SBOM with tags using connectOrCreate', async () => {
      const dtoWithTags: CreateSbomDto = {
        ...validDto,
        tags: ['release', 'production'],
      };

      const mockSbomWithTags = {
        ...mockCreatedSbom,
        tags: [
          {
            sbomId: 'uuid-123',
            tagId: 'tag-1',
            tag: { id: 'tag-1', name: 'release' },
          },
          {
            sbomId: 'uuid-123',
            tagId: 'tag-2',
            tag: { id: 'tag-2', name: 'production' },
          },
        ],
      };

      mockPrismaService.sbom.create.mockResolvedValue(mockSbomWithTags);

      const expectedResult = {
        ...mockCreatedSbom,
        tags: ['release', 'production'],
      };

      const result = await service.create(dtoWithTags);

      expect(result).toEqual(expectedResult);
      expect(prisma.sbom.create).toHaveBeenCalledWith({
        data: {
          name: dtoWithTags.name,
          version: dtoWithTags.version,
          format: dtoWithTags.format,
          content: dtoWithTags.content,
          approved: false,
          tags: {
            create: [
              {
                tag: {
                  connectOrCreate: {
                    where: { name: 'release' },
                    create: { name: 'release' },
                  },
                },
              },
              {
                tag: {
                  connectOrCreate: {
                    where: { name: 'production' },
                    create: { name: 'production' },
                  },
                },
              },
            ],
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
    });

    it('should set approved to false by default', async () => {
      mockPrismaService.sbom.create.mockResolvedValue(mockCreatedSbom);

      await service.create(validDto);

      expect(prisma.sbom.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            approved: false,
          }),
        }),
      );
    });

    it('should throw ConflictException when name+version already exists (P2002)', async () => {
      const prismaError = {
        code: 'P2002',
        meta: { target: ['name', 'version'] },
        message: 'Unique constraint failed',
      };

      mockPrismaService.sbom.create.mockRejectedValue(prismaError);

      await expect(service.create(validDto)).rejects.toThrow(ConflictException);
      await expect(service.create(validDto)).rejects.toThrow(
        `SBOM with name '${validDto.name}' and version '${validDto.version}' already exists`,
      );
    });

    it('should rethrow other Prisma errors', async () => {
      const genericError = new Error('Database connection failed');
      mockPrismaService.sbom.create.mockRejectedValue(genericError);

      await expect(service.create(validDto)).rejects.toThrow(
        'Database connection failed',
      );
    });

    it('should handle CycloneDX format', async () => {
      const cycloneDxDto: CreateSbomDto = {
        name: 'cyclone-sbom',
        version: '2.0.0',
        format: 'cyclonedx',
        content: { bomFormat: 'CycloneDX', specVersion: '1.4' },
      };

      const mockCycloneSbom = {
        ...mockCreatedSbom,
        name: 'cyclone-sbom',
        version: '2.0.0',
        format: 'cyclonedx',
        content: cycloneDxDto.content,
      };

      mockPrismaService.sbom.create.mockResolvedValue(mockCycloneSbom);

      const result = await service.create(cycloneDxDto);

      expect(result.format).toBe('cyclonedx');
      expect(result.content).toEqual(cycloneDxDto.content);
    });

    it('should handle empty tags array', async () => {
      const dtoWithEmptyTags: CreateSbomDto = {
        ...validDto,
        tags: [],
      };

      mockPrismaService.sbom.create.mockResolvedValue(mockCreatedSbom);

      await service.create(dtoWithEmptyTags);

      expect(prisma.sbom.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tags: {
              create: [],
            },
          }),
        }),
      );
    });
  });

  describe('findOne', () => {
    const mockSbom = {
      id: 'uuid-123',
      name: 'test-sbom',
      version: '1.0.0',
      format: 'spdx',
      content: { spdxVersion: 'SPDX-2.3' },
      approved: false,
      tags: [
        {
          sbomId: 'uuid-123',
          tagId: 'tag-1',
          tag: { id: 'tag-1', name: 'release' },
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should retrieve an existing SBOM by name and version', async () => {
      mockPrismaService.sbom.findUnique.mockResolvedValue(mockSbom);

      const result = await service.findOne('test-sbom', '1.0.0');

      // タグが文字列配列に変換されることを期待
      expect(result).toEqual({
        ...mockSbom,
        tags: ['release'],
      });
      expect(prisma.sbom.findUnique).toHaveBeenCalledWith({
        where: {
          name_version: {
            name: 'test-sbom',
            version: '1.0.0',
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
    });

    it('should throw NotFoundException when SBOM does not exist', async () => {
      mockPrismaService.sbom.findUnique.mockResolvedValue(null);

      await expect(service.findOne('non-existent', '1.0.0')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.findOne('non-existent', '1.0.0')).rejects.toThrow(
        'SBOM not found: name=non-existent, version=1.0.0',
      );
    });

    it('should throw NotFoundException when Prisma returns P2025 error', async () => {
      const prismaError = {
        code: 'P2025',
        message: 'Record not found',
      };

      mockPrismaService.sbom.findUnique.mockRejectedValue(prismaError);

      await expect(service.findOne('test-sbom', '1.0.0')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.findOne('test-sbom', '1.0.0')).rejects.toThrow(
        'SBOM not found: name=test-sbom, version=1.0.0',
      );
    });

    it('should retrieve SBOM with empty tags array', async () => {
      const sbomWithoutTags = {
        ...mockSbom,
        tags: [],
      };

      mockPrismaService.sbom.findUnique.mockResolvedValue(sbomWithoutTags);

      const result = await service.findOne('test-sbom', '1.0.0');

      expect(result.tags).toEqual([]);
    });

    it('should retrieve approved SBOM', async () => {
      const approvedSbom = {
        ...mockSbom,
        approved: true,
      };

      mockPrismaService.sbom.findUnique.mockResolvedValue(approvedSbom);

      const result = await service.findOne('test-sbom', '1.0.0');

      expect(result.approved).toBe(true);
    });

    it('should rethrow other errors', async () => {
      const genericError = new Error('Database connection failed');
      mockPrismaService.sbom.findUnique.mockRejectedValue(genericError);

      await expect(service.findOne('test-sbom', '1.0.0')).rejects.toThrow(
        'Database connection failed',
      );
    });
  });

  describe('findAll', () => {
    const mockSboms = [
      {
        id: 'uuid-1',
        name: 'sbom-alpha',
        version: '1.0.0',
        format: 'spdx',
        content: { spdxVersion: 'SPDX-2.3' },
        approved: false,
        tags: [
          {
            sbomId: 'uuid-1',
            tagId: 'tag-1',
            tag: { id: 'tag-1', name: 'development' },
          },
        ],
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2024-01-01'),
      },
      {
        id: 'uuid-2',
        name: 'sbom-beta',
        version: '2.0.0',
        format: 'cyclonedx',
        content: { bomFormat: 'CycloneDX' },
        approved: true,
        tags: [
          {
            sbomId: 'uuid-2',
            tagId: 'tag-2',
            tag: { id: 'tag-2', name: 'production' },
          },
        ],
        createdAt: new Date('2024-01-02'),
        updatedAt: new Date('2024-01-02'),
      },
      {
        id: 'uuid-3',
        name: 'sbom-gamma',
        version: '1.5.0',
        format: 'spdx',
        content: { spdxVersion: 'SPDX-2.3' },
        approved: false,
        tags: [],
        createdAt: new Date('2024-01-03'),
        updatedAt: new Date('2024-01-03'),
      },
    ];

    beforeEach(() => {
      jest.clearAllMocks();
    });

    describe('pagination', () => {
      it('should return paginated results with default page=1 and limit=20', async () => {
        mockPrismaService.sbom.findMany.mockResolvedValue(mockSboms);
        mockPrismaService.sbom.count.mockResolvedValue(3);

        const result = await service.findAll({});

        // タグが文字列配列に変換されることを期待
        expect(result).toEqual({
          data: [
            { ...mockSboms[0], tags: ['development'] },
            { ...mockSboms[1], tags: ['production'] },
            { ...mockSboms[2], tags: [] },
          ],
          total: 3,
        });
        expect(prisma.sbom.findMany).toHaveBeenCalledWith({
          skip: 0,
          take: 20,
          where: {},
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
        });
        expect(prisma.sbom.count).toHaveBeenCalledWith({
          where: {},
        });
      });

      it('should return second page with custom limit', async () => {
        const page2Data = [mockSboms[2]];
        mockPrismaService.sbom.findMany.mockResolvedValue(page2Data);
        mockPrismaService.sbom.count.mockResolvedValue(3);

        const result = await service.findAll({ page: 2, limit: 2 });

        expect(result).toEqual({
          data: page2Data,
          total: 3,
        });
        expect(prisma.sbom.findMany).toHaveBeenCalledWith({
          skip: 2,
          take: 2,
          where: {},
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
        });
      });

      it('should calculate skip correctly for page 3 with limit 10', async () => {
        mockPrismaService.sbom.findMany.mockResolvedValue([]);
        mockPrismaService.sbom.count.mockResolvedValue(0);

        await service.findAll({ page: 3, limit: 10 });

        expect(prisma.sbom.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            skip: 20,
            take: 10,
            orderBy: {
              createdAt: 'desc',
            },
          }),
        );
      });

      it('should return empty array when page exceeds total results', async () => {
        mockPrismaService.sbom.findMany.mockResolvedValue([]);
        mockPrismaService.sbom.count.mockResolvedValue(3);

        const result = await service.findAll({ page: 10, limit: 20 });

        expect(result).toEqual({
          data: [],
          total: 3,
        });
      });
    });

    describe('tag filtering', () => {
      it('should filter SBOMs by tag name', async () => {
        const filteredSboms = [mockSboms[0]];
        mockPrismaService.sbom.findMany.mockResolvedValue(filteredSboms);
        mockPrismaService.sbom.count.mockResolvedValue(1);

        const result = await service.findAll({ tag: 'development' });

        expect(result).toEqual({
          data: [{ ...mockSboms[0], tags: ['development'] }],
          total: 1,
        });
        expect(prisma.sbom.findMany).toHaveBeenCalledWith({
          skip: 0,
          take: 20,
          where: {
            tags: {
              some: {
                tag: {
                  name: 'development',
                },
              },
            },
          },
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
        });
        expect(prisma.sbom.count).toHaveBeenCalledWith({
          where: {
            tags: {
              some: {
                tag: {
                  name: 'development',
                },
              },
            },
          },
        });
      });

      it('should return empty array when no SBOMs match the tag', async () => {
        mockPrismaService.sbom.findMany.mockResolvedValue([]);
        mockPrismaService.sbom.count.mockResolvedValue(0);

        const result = await service.findAll({ tag: 'non-existent-tag' });

        expect(result).toEqual({
          data: [],
          total: 0,
        });
      });
    });

    describe('name filtering', () => {
      it('should filter SBOMs by name with case-insensitive partial match', async () => {
        const filteredSboms = [mockSboms[0]];
        mockPrismaService.sbom.findMany.mockResolvedValue(filteredSboms);
        mockPrismaService.sbom.count.mockResolvedValue(1);

        const result = await service.findAll({ name: 'alpha' });

        expect(result).toEqual({
          data: [{ ...mockSboms[0], tags: ['development'] }],
          total: 1,
        });
        expect(prisma.sbom.findMany).toHaveBeenCalledWith({
          skip: 0,
          take: 20,
          where: {
            name: {
              contains: 'alpha',
              mode: 'insensitive',
            },
          },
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
        });
      });

      it('should match multiple SBOMs with partial name', async () => {
        const filteredSboms = mockSboms.filter((s) => s.name.includes('sbom'));
        mockPrismaService.sbom.findMany.mockResolvedValue(filteredSboms);
        mockPrismaService.sbom.count.mockResolvedValue(filteredSboms.length);

        const result = await service.findAll({ name: 'sbom' });

        expect(result.data.length).toBe(3);
        expect(result.total).toBe(3);
      });

      it('should handle uppercase search term (case-insensitive)', async () => {
        const filteredSboms = [mockSboms[1]];
        mockPrismaService.sbom.findMany.mockResolvedValue(filteredSboms);
        mockPrismaService.sbom.count.mockResolvedValue(1);

        await service.findAll({ name: 'BETA' });

        expect(prisma.sbom.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              name: {
                contains: 'BETA',
                mode: 'insensitive',
              },
            },
            orderBy: {
              createdAt: 'desc',
            },
          }),
        );
      });
    });

    describe('approved status filtering', () => {
      it('should filter approved SBOMs', async () => {
        const approvedSboms = [mockSboms[1]];
        mockPrismaService.sbom.findMany.mockResolvedValue(approvedSboms);
        mockPrismaService.sbom.count.mockResolvedValue(1);

        const result = await service.findAll({ approved: true });

        expect(result).toEqual({
          data: [{ ...mockSboms[1], tags: ['production'] }],
          total: 1,
        });
        expect(prisma.sbom.findMany).toHaveBeenCalledWith({
          skip: 0,
          take: 20,
          where: {
            approved: true,
          },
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
        });
      });

      it('should filter unapproved SBOMs', async () => {
        const unapprovedSboms = [mockSboms[0], mockSboms[2]];
        mockPrismaService.sbom.findMany.mockResolvedValue(unapprovedSboms);
        mockPrismaService.sbom.count.mockResolvedValue(2);

        const result = await service.findAll({ approved: false });

        expect(result).toEqual({
          data: [
            { ...mockSboms[0], tags: ['development'] },
            { ...mockSboms[2], tags: [] },
          ],
          total: 2,
        });
        expect(prisma.sbom.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              approved: false,
            },
            orderBy: {
              createdAt: 'desc',
            },
          }),
        );
      });
    });

    describe('combined filters', () => {
      it('should combine tag and approved filters', async () => {
        const filteredSboms = [mockSboms[1]];
        mockPrismaService.sbom.findMany.mockResolvedValue(filteredSboms);
        mockPrismaService.sbom.count.mockResolvedValue(1);

        const result = await service.findAll({
          tag: 'production',
          approved: true,
        });

        expect(result).toEqual({
          data: [{ ...mockSboms[1], tags: ['production'] }],
          total: 1,
        });
        expect(prisma.sbom.findMany).toHaveBeenCalledWith({
          skip: 0,
          take: 20,
          where: {
            approved: true,
            tags: {
              some: {
                tag: {
                  name: 'production',
                },
              },
            },
          },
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
        });
      });

      it('should combine name and tag filters', async () => {
        const filteredSboms = [mockSboms[0]];
        mockPrismaService.sbom.findMany.mockResolvedValue(filteredSboms);
        mockPrismaService.sbom.count.mockResolvedValue(1);

        const result = await service.findAll({
          name: 'alpha',
          tag: 'development',
        });

        expect(result.data.length).toBe(1);
        expect(prisma.sbom.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              name: {
                contains: 'alpha',
                mode: 'insensitive',
              },
              tags: {
                some: {
                  tag: {
                    name: 'development',
                  },
                },
              },
            },
            orderBy: {
              createdAt: 'desc',
            },
          }),
        );
      });

      it('should combine all filters with pagination', async () => {
        mockPrismaService.sbom.findMany.mockResolvedValue([mockSboms[0]]);
        mockPrismaService.sbom.count.mockResolvedValue(1);

        const result = await service.findAll({
          page: 2,
          limit: 5,
          name: 'sbom',
          tag: 'development',
          approved: false,
        });

        expect(result.total).toBe(1);
        expect(prisma.sbom.findMany).toHaveBeenCalledWith({
          skip: 5,
          take: 5,
          where: {
            name: {
              contains: 'sbom',
              mode: 'insensitive',
            },
            approved: false,
            tags: {
              some: {
                tag: {
                  name: 'development',
                },
              },
            },
          },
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
        });
      });

      it('should return empty result when combined filters match nothing', async () => {
        mockPrismaService.sbom.findMany.mockResolvedValue([]);
        mockPrismaService.sbom.count.mockResolvedValue(0);

        const result = await service.findAll({
          name: 'non-existent',
          tag: 'non-existent-tag',
          approved: true,
        });

        expect(result).toEqual({
          data: [],
          total: 0,
        });
      });
    });

    describe('edge cases', () => {
      it('should handle empty database', async () => {
        mockPrismaService.sbom.findMany.mockResolvedValue([]);
        mockPrismaService.sbom.count.mockResolvedValue(0);

        const result = await service.findAll({});

        expect(result).toEqual({
          data: [],
          total: 0,
        });
      });

      it('should handle SBOMs without tags', async () => {
        const sbomsWithoutTags = [mockSboms[2]];
        mockPrismaService.sbom.findMany.mockResolvedValue(sbomsWithoutTags);
        mockPrismaService.sbom.count.mockResolvedValue(1);

        const result = await service.findAll({});

        expect(result.data[0].tags).toEqual([]);
      });

      it('should rethrow database errors', async () => {
        const dbError = new Error('Database connection failed');
        mockPrismaService.sbom.findMany.mockRejectedValue(dbError);

        await expect(service.findAll({})).rejects.toThrow(
          'Database connection failed',
        );
      });
    });
  });

  describe('update', () => {
    const updateDto: UpdateSbomDto = {
      format: 'cyclonedx',
      content: { bomFormat: 'CycloneDX', specVersion: '1.5' },
    };

    const mockUnapprovedSbom = {
      id: 'uuid-123',
      name: 'test-sbom',
      version: '1.0.0',
      format: 'spdx',
      content: { spdxVersion: 'SPDX-2.3' },
      approved: false,
      tags: [],
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
    };

    const mockApprovedSbom = {
      ...mockUnapprovedSbom,
      approved: true,
    };

    const mockUpdatedSbom = {
      ...mockUnapprovedSbom,
      format: 'cyclonedx',
      content: { bomFormat: 'CycloneDX', specVersion: '1.5' },
      updatedAt: new Date('2024-01-02'),
    };

    beforeEach(() => {
      jest.clearAllMocks();
    });

    describe('successful update', () => {
      it('should update an unapproved SBOM successfully', async () => {
        mockPrismaService.sbom.findUnique.mockResolvedValue(mockUnapprovedSbom);
        mockPrismaService.sbom.update.mockResolvedValue(mockUpdatedSbom);

        const result = await service.update('test-sbom', '1.0.0', updateDto);

        expect(result).toEqual(mockUpdatedSbom);
        expect(prisma.sbom.findUnique).toHaveBeenCalledWith({
          where: {
            name_version: {
              name: 'test-sbom',
              version: '1.0.0',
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
        expect(prisma.sbom.update).toHaveBeenCalledWith({
          where: {
            name_version: {
              name: 'test-sbom',
              version: '1.0.0',
            },
          },
          data: {
            format: 'cyclonedx',
            content: { bomFormat: 'CycloneDX', specVersion: '1.5' },
          },
          include: {
            tags: {
              include: {
                tag: true,
              },
            },
          },
        });
      });

      it('should update only format when content is not provided', async () => {
        const partialDto: UpdateSbomDto = {
          format: 'cyclonedx',
        };

        mockPrismaService.sbom.findUnique.mockResolvedValue(mockUnapprovedSbom);
        mockPrismaService.sbom.update.mockResolvedValue({
          ...mockUnapprovedSbom,
          format: 'cyclonedx',
        });

        await service.update('test-sbom', '1.0.0', partialDto);

        expect(prisma.sbom.update).toHaveBeenCalledWith({
          where: {
            name_version: {
              name: 'test-sbom',
              version: '1.0.0',
            },
          },
          data: {
            format: 'cyclonedx',
          },
          include: {
            tags: {
              include: {
                tag: true,
              },
            },
          },
        });
      });

      it('should update only content when format is not provided', async () => {
        const partialDto: UpdateSbomDto = {
          content: { bomFormat: 'CycloneDX', specVersion: '1.5' },
        };

        mockPrismaService.sbom.findUnique.mockResolvedValue(mockUnapprovedSbom);
        mockPrismaService.sbom.update.mockResolvedValue({
          ...mockUnapprovedSbom,
          content: partialDto.content,
        });

        await service.update('test-sbom', '1.0.0', partialDto);

        expect(prisma.sbom.update).toHaveBeenCalledWith({
          where: {
            name_version: {
              name: 'test-sbom',
              version: '1.0.0',
            },
          },
          data: {
            content: { bomFormat: 'CycloneDX', specVersion: '1.5' },
          },
          include: {
            tags: {
              include: {
                tag: true,
              },
            },
          },
        });
      });

      it('should preserve tags during update', async () => {
        const sbomWithTags = {
          ...mockUnapprovedSbom,
          tags: [
            {
              sbomId: 'uuid-123',
              tagId: 'tag-1',
              tag: { id: 'tag-1', name: 'development' },
            },
          ],
        };

        mockPrismaService.sbom.findUnique.mockResolvedValue(sbomWithTags);
        mockPrismaService.sbom.update.mockResolvedValue({
          ...mockUpdatedSbom,
          tags: sbomWithTags.tags,
        });

        const result = await service.update('test-sbom', '1.0.0', updateDto);

        expect(result.tags).toEqual(['development']);
      });
    });

    describe('approved SBOM protection', () => {
      it('should throw ForbiddenException when updating an approved SBOM', async () => {
        mockPrismaService.sbom.findUnique.mockResolvedValue(mockApprovedSbom);

        await expect(
          service.update('test-sbom', '1.0.0', updateDto),
        ).rejects.toThrow(ForbiddenException);

        // Verify that update was not called
        expect(prisma.sbom.update).not.toHaveBeenCalled();
      });

      it('should include approvedConflict flag in error response', async () => {
        mockPrismaService.sbom.findUnique.mockResolvedValue(mockApprovedSbom);

        try {
          await service.update('test-sbom', '1.0.0', updateDto);
          fail('Expected ForbiddenException to be thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ForbiddenException);
          expect(error.getResponse()).toEqual({
            statusCode: 403,
            message:
              'この SBOM は承認済みのため更新できません。別の名前またはバージョンで保存してください。',
            approvedConflict: true,
          });
        }
      });

      it('should include helpful message for approved SBOM update', async () => {
        mockPrismaService.sbom.findUnique.mockResolvedValue(mockApprovedSbom);

        await expect(
          service.update('test-sbom', '1.0.0', updateDto),
        ).rejects.toThrow(
          'この SBOM は承認済みのため更新できません。別の名前またはバージョンで保存してください。',
        );
      });
    });

    describe('error handling', () => {
      it('should throw NotFoundException when SBOM does not exist', async () => {
        mockPrismaService.sbom.findUnique.mockResolvedValue(null);

        await expect(
          service.update('non-existent', '1.0.0', updateDto),
        ).rejects.toThrow(NotFoundException);
        await expect(
          service.update('non-existent', '1.0.0', updateDto),
        ).rejects.toThrow('SBOM not found: name=non-existent, version=1.0.0');

        // Verify that update was not called
        expect(prisma.sbom.update).not.toHaveBeenCalled();
      });

      it('should throw NotFoundException when Prisma returns P2025 error during update', async () => {
        const prismaError = {
          code: 'P2025',
          message: 'Record not found',
        };

        mockPrismaService.sbom.findUnique.mockResolvedValue(mockUnapprovedSbom);
        mockPrismaService.sbom.update.mockRejectedValue(prismaError);

        await expect(
          service.update('test-sbom', '1.0.0', updateDto),
        ).rejects.toThrow(NotFoundException);
        await expect(
          service.update('test-sbom', '1.0.0', updateDto),
        ).rejects.toThrow('SBOM not found: name=test-sbom, version=1.0.0');
      });

      it('should rethrow other errors', async () => {
        const genericError = new Error('Database connection failed');

        mockPrismaService.sbom.findUnique.mockResolvedValue(mockUnapprovedSbom);
        mockPrismaService.sbom.update.mockRejectedValue(genericError);

        await expect(
          service.update('test-sbom', '1.0.0', updateDto),
        ).rejects.toThrow('Database connection failed');
      });
    });

    describe('edge cases', () => {
      it('should handle empty update DTO', async () => {
        const emptyDto: UpdateSbomDto = {};

        mockPrismaService.sbom.findUnique.mockResolvedValue(mockUnapprovedSbom);
        mockPrismaService.sbom.update.mockResolvedValue(mockUnapprovedSbom);

        await service.update('test-sbom', '1.0.0', emptyDto);

        expect(prisma.sbom.update).toHaveBeenCalledWith({
          where: {
            name_version: {
              name: 'test-sbom',
              version: '1.0.0',
            },
          },
          data: {},
          include: {
            tags: {
              include: {
                tag: true,
              },
            },
          },
        });
      });

      it('should handle SBOM with special characters in name', async () => {
        const specialNameSbom = {
          ...mockUnapprovedSbom,
          name: 'test-sbom@special',
        };

        mockPrismaService.sbom.findUnique.mockResolvedValue(specialNameSbom);
        mockPrismaService.sbom.update.mockResolvedValue({
          ...specialNameSbom,
          ...updateDto,
        });

        await service.update('test-sbom@special', '1.0.0', updateDto);

        expect(prisma.sbom.findUnique).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              name_version: {
                name: 'test-sbom@special',
                version: '1.0.0',
              },
            },
          }),
        );
      });
    });
  });

  describe('remove', () => {
    const mockUnapprovedSbom = {
      id: 'uuid-123',
      name: 'test-sbom',
      version: '1.0.0',
      format: 'spdx',
      content: { spdxVersion: 'SPDX-2.3' },
      approved: false,
      tags: [
        {
          sbomId: 'uuid-123',
          tagId: 'tag-1',
          tag: { id: 'tag-1', name: 'development' },
        },
      ],
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
    };

    const mockApprovedSbom = {
      ...mockUnapprovedSbom,
      approved: true,
    };

    beforeEach(() => {
      jest.clearAllMocks();
    });

    describe('successful deletion', () => {
      it('should delete an unapproved SBOM successfully', async () => {
        mockPrismaService.sbom.findUnique.mockResolvedValue(mockUnapprovedSbom);
        mockPrismaService.sbom.delete.mockResolvedValue(mockUnapprovedSbom);

        await service.remove('test-sbom', '1.0.0');

        expect(prisma.sbom.findUnique).toHaveBeenCalledWith({
          where: {
            name_version: {
              name: 'test-sbom',
              version: '1.0.0',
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
        expect(prisma.sbom.delete).toHaveBeenCalledWith({
          where: {
            name_version: {
              name: 'test-sbom',
              version: '1.0.0',
            },
          },
        });
      });

      it('should delete SBOM with tags (cascade deletion)', async () => {
        mockPrismaService.sbom.findUnique.mockResolvedValue(mockUnapprovedSbom);
        mockPrismaService.sbom.delete.mockResolvedValue(mockUnapprovedSbom);

        await service.remove('test-sbom', '1.0.0');

        // タグ関連は Prisma の Cascade で自動削除されるため、明示的な削除呼び出しは不要
        expect(prisma.sbom.delete).toHaveBeenCalledTimes(1);
      });

      it('should delete SBOM without tags', async () => {
        const sbomWithoutTags = {
          ...mockUnapprovedSbom,
          tags: [],
        };

        mockPrismaService.sbom.findUnique.mockResolvedValue(sbomWithoutTags);
        mockPrismaService.sbom.delete.mockResolvedValue(sbomWithoutTags);

        await service.remove('test-sbom', '1.0.0');

        expect(prisma.sbom.delete).toHaveBeenCalledWith({
          where: {
            name_version: {
              name: 'test-sbom',
              version: '1.0.0',
            },
          },
        });
      });
    });

    describe('approved SBOM protection', () => {
      it('should throw ForbiddenException when deleting an approved SBOM', async () => {
        mockPrismaService.sbom.findUnique.mockResolvedValue(mockApprovedSbom);

        await expect(service.remove('test-sbom', '1.0.0')).rejects.toThrow(
          ForbiddenException,
        );

        // Verify that delete was not called
        expect(prisma.sbom.delete).not.toHaveBeenCalled();
      });

      it('should include approvedConflict flag in error response', async () => {
        mockPrismaService.sbom.findUnique.mockResolvedValue(mockApprovedSbom);

        try {
          await service.remove('test-sbom', '1.0.0');
          fail('Expected ForbiddenException to be thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ForbiddenException);
          expect(error.getResponse()).toEqual({
            statusCode: 403,
            message:
              'この SBOM は承認済みのため削除できません。別の名前またはバージョンで保存してください。',
            approvedConflict: true,
          });
        }
      });

      it('should include helpful message for approved SBOM deletion', async () => {
        mockPrismaService.sbom.findUnique.mockResolvedValue(mockApprovedSbom);

        await expect(service.remove('test-sbom', '1.0.0')).rejects.toThrow(
          'この SBOM は承認済みのため削除できません。別の名前またはバージョンで保存してください。',
        );
      });
    });

    describe('error handling', () => {
      it('should throw NotFoundException when SBOM does not exist', async () => {
        mockPrismaService.sbom.findUnique.mockResolvedValue(null);

        await expect(service.remove('non-existent', '1.0.0')).rejects.toThrow(
          NotFoundException,
        );
        await expect(service.remove('non-existent', '1.0.0')).rejects.toThrow(
          'SBOM not found: name=non-existent, version=1.0.0',
        );

        // Verify that delete was not called
        expect(prisma.sbom.delete).not.toHaveBeenCalled();
      });

      it('should throw NotFoundException when Prisma returns P2025 error during deletion', async () => {
        const prismaError = {
          code: 'P2025',
          message: 'Record not found',
        };

        mockPrismaService.sbom.findUnique.mockResolvedValue(mockUnapprovedSbom);
        mockPrismaService.sbom.delete.mockRejectedValue(prismaError);

        await expect(service.remove('test-sbom', '1.0.0')).rejects.toThrow(
          NotFoundException,
        );
        await expect(service.remove('test-sbom', '1.0.0')).rejects.toThrow(
          'SBOM not found: name=test-sbom, version=1.0.0',
        );
      });

      it('should rethrow other errors', async () => {
        const genericError = new Error('Database connection failed');

        mockPrismaService.sbom.findUnique.mockResolvedValue(mockUnapprovedSbom);
        mockPrismaService.sbom.delete.mockRejectedValue(genericError);

        await expect(service.remove('test-sbom', '1.0.0')).rejects.toThrow(
          'Database connection failed',
        );
      });
    });

    describe('edge cases', () => {
      it('should handle SBOM with special characters in name', async () => {
        const specialNameSbom = {
          ...mockUnapprovedSbom,
          name: 'test-sbom@special',
        };

        mockPrismaService.sbom.findUnique.mockResolvedValue(specialNameSbom);
        mockPrismaService.sbom.delete.mockResolvedValue(specialNameSbom);

        await service.remove('test-sbom@special', '1.0.0');

        expect(prisma.sbom.findUnique).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              name_version: {
                name: 'test-sbom@special',
                version: '1.0.0',
              },
            },
          }),
        );
      });

      it('should handle SBOM with multiple tags', async () => {
        const sbomWithMultipleTags = {
          ...mockUnapprovedSbom,
          tags: [
            {
              sbomId: 'uuid-123',
              tagId: 'tag-1',
              tag: { id: 'tag-1', name: 'development' },
            },
            {
              sbomId: 'uuid-123',
              tagId: 'tag-2',
              tag: { id: 'tag-2', name: 'production' },
            },
            {
              sbomId: 'uuid-123',
              tagId: 'tag-3',
              tag: { id: 'tag-3', name: 'release' },
            },
          ],
        };

        mockPrismaService.sbom.findUnique.mockResolvedValue(
          sbomWithMultipleTags,
        );
        mockPrismaService.sbom.delete.mockResolvedValue(sbomWithMultipleTags);

        await service.remove('test-sbom', '1.0.0');

        // すべてのタグ関連が Cascade で自動削除される
        expect(prisma.sbom.delete).toHaveBeenCalledTimes(1);
      });
    });
  });
});
