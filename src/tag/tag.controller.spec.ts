import { Test, TestingModule } from '@nestjs/testing';
import { TagController } from './tag.controller';
import { TagService } from './tag.service';

describe('TagController', () => {
  let controller: TagController;
  let service: TagService;

  const mockTagService = {
    findAll: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TagController],
      providers: [
        {
          provide: TagService,
          useValue: mockTagService,
        },
      ],
    }).compile();

    controller = module.get<TagController>(TagController);
    service = module.get<TagService>(TagService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should return all tags', async () => {
      const mockTags = [
        { id: '1', name: 'production' },
        { id: '2', name: 'staging' },
      ];

      mockTagService.findAll.mockResolvedValue(mockTags);

      const result = await controller.findAll();

      expect(result).toEqual(mockTags);
      expect(service.findAll).toHaveBeenCalledTimes(1);
    });

    it('should return empty array when no tags exist', async () => {
      mockTagService.findAll.mockResolvedValue([]);

      const result = await controller.findAll();

      expect(result).toEqual([]);
      expect(service.findAll).toHaveBeenCalledTimes(1);
    });
  });
});
