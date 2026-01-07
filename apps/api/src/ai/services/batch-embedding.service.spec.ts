import { Test, TestingModule } from '@nestjs/testing';
import { BatchEmbeddingService } from './batch-embedding.service';
import { PrismaService } from '../../database/prisma.service';
import { UserEmbeddingQueue } from '../queues/user-embedding.queue';
import { UserEmbeddingService } from './user-embedding.service';
import { LocalEmbeddingService } from './local-embedding.service';
import { UserRole } from '@prisma/client';

describe('BatchEmbeddingService', () => {
  let service: BatchEmbeddingService;
  let prisma: any;
  let embeddingQueue: any;

  const mockUserFindMany = jest.fn();
  const mockUserCount = jest.fn();
  const mockUserUpdate = jest.fn();
  const mockAddEmbeddingJob = jest.fn();
  const mockGenerateEmbeddings = jest.fn();
  const mockGetUsageStats = jest.fn();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BatchEmbeddingService,
        {
          provide: PrismaService,
          useValue: {
            user: {
              findMany: mockUserFindMany,
              count: mockUserCount,
              update: mockUserUpdate,
            },
          },
        },
        {
          provide: UserEmbeddingQueue,
          useValue: {
            addEmbeddingJob: mockAddEmbeddingJob,
          },
        },
        {
          provide: UserEmbeddingService,
          useValue: {
            // Mock methods if needed
          },
        },
        {
          provide: LocalEmbeddingService,
          useValue: {
            generateEmbeddings: mockGenerateEmbeddings,
            getUsageStats: mockGetUsageStats,
          },
        },
      ],
    }).compile();

    service = module.get<BatchEmbeddingService>(BatchEmbeddingService);
    prisma = module.get(PrismaService);
    embeddingQueue = module.get(UserEmbeddingQueue);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('generateEmbeddingsForAllUsers', () => {
    it('should queue jobs for all developer users with usernames', async () => {
      const mockUsers = [
        { id: 'user1', username: 'dev1' },
        { id: 'user2', username: 'dev2' },
        { id: 'user3', username: 'dev3' },
      ];

      mockUserFindMany.mockResolvedValue(mockUsers);
      mockAddEmbeddingJob.mockResolvedValue('job-id');

      const result = await service.generateEmbeddingsForAllUsers();

      expect(result).toBe(3);
      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: {
          role: UserRole.DEVELOPER,
          username: {
            not: null,
          },
        },
        select: {
          id: true,
          username: true,
        },
      });
      expect(embeddingQueue.addEmbeddingJob).toHaveBeenCalledTimes(3);
      expect(embeddingQueue.addEmbeddingJob).toHaveBeenCalledWith('user1', 10);
      expect(embeddingQueue.addEmbeddingJob).toHaveBeenCalledWith('user2', 10);
      expect(embeddingQueue.addEmbeddingJob).toHaveBeenCalledWith('user3', 10);
    });

    it('should process users in batches of 100', async () => {
      const mockUsers = Array.from({ length: 250 }, (_, i) => ({
        id: `user${i}`,
        username: `dev${i}`,
      }));

      mockUserFindMany.mockResolvedValue(mockUsers);
      mockAddEmbeddingJob.mockResolvedValue('job-id');

      const result = await service.generateEmbeddingsForAllUsers();

      expect(result).toBe(250);
      expect(embeddingQueue.addEmbeddingJob).toHaveBeenCalledTimes(250);
    });

    it('should return 0 if no users found', async () => {
      mockUserFindMany.mockResolvedValue([]);

      const result = await service.generateEmbeddingsForAllUsers();

      expect(result).toBe(0);
      expect(embeddingQueue.addEmbeddingJob).not.toHaveBeenCalled();
    });

    it('should continue processing even if some jobs fail to queue', async () => {
      const mockUsers = [
        { id: 'user1', username: 'dev1' },
        { id: 'user2', username: 'dev2' },
        { id: 'user3', username: 'dev3' },
      ];

      prisma.user.findMany.mockResolvedValue(mockUsers as any);
      mockAddEmbeddingJob
        .mockResolvedValueOnce('job-1')
        .mockRejectedValueOnce(new Error('Queue error'))
        .mockResolvedValueOnce('job-3');

      const result = await service.generateEmbeddingsForAllUsers();

      expect(result).toBe(3); // Still returns total count
      expect(embeddingQueue.addEmbeddingJob).toHaveBeenCalledTimes(3);
    });

    it('should throw error if database query fails', async () => {
      mockUserFindMany.mockRejectedValue(new Error('Database error'));

      await expect(service.generateEmbeddingsForAllUsers()).rejects.toThrow(
        'Database error',
      );
    });
  });

  describe('generateEmbeddingsForUsers', () => {
    it('should queue jobs for specific user IDs', async () => {
      const userIds = ['user1', 'user2', 'user3'];
      const mockUsers = [
        { id: 'user1', username: 'dev1' },
        { id: 'user2', username: 'dev2' },
        { id: 'user3', username: 'dev3' },
      ];

      mockUserFindMany.mockResolvedValue(mockUsers);
      mockAddEmbeddingJob.mockResolvedValue('job-id');

      const result = await service.generateEmbeddingsForUsers(userIds);

      expect(result).toBe(3);
      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: {
          id: {
            in: userIds,
          },
          role: UserRole.DEVELOPER,
          username: {
            not: null,
          },
        },
        select: {
          id: true,
          username: true,
        },
      });
      expect(embeddingQueue.addEmbeddingJob).toHaveBeenCalledTimes(3);
      expect(embeddingQueue.addEmbeddingJob).toHaveBeenCalledWith('user1', 5);
    });

    it('should return 0 if no user IDs provided', async () => {
      const result = await service.generateEmbeddingsForUsers([]);

      expect(result).toBe(0);
      expect(prisma.user.findMany).not.toHaveBeenCalled();
      expect(embeddingQueue.addEmbeddingJob).not.toHaveBeenCalled();
    });

    it('should return 0 if no valid users found', async () => {
      const userIds = ['user1', 'user2'];

      mockUserFindMany.mockResolvedValue([]);

      const result = await service.generateEmbeddingsForUsers(userIds);

      expect(result).toBe(0);
      expect(embeddingQueue.addEmbeddingJob).not.toHaveBeenCalled();
    });

    it('should only process valid developer users with usernames', async () => {
      const userIds = ['user1', 'user2', 'user3'];
      const mockUsers = [
        { id: 'user1', username: 'dev1' },
        // user2 and user3 not in result (invalid)
      ];

      mockUserFindMany.mockResolvedValue(mockUsers);
      mockAddEmbeddingJob.mockResolvedValue('job-id');

      const result = await service.generateEmbeddingsForUsers(userIds);

      expect(result).toBe(1);
      expect(embeddingQueue.addEmbeddingJob).toHaveBeenCalledTimes(1);
      expect(embeddingQueue.addEmbeddingJob).toHaveBeenCalledWith('user1', 5);
    });
  });

  describe('getEmbeddingStats', () => {
    it('should return correct embedding statistics', async () => {
      const mockUsersWithEmbedding = [
        { profileEmbedding: [0.1, 0.2, 0.3] },
        { profileEmbedding: [0.4, 0.5, 0.6] },
      ];

      mockUserCount
        .mockResolvedValueOnce(100) // totalDevelopers
        .mockResolvedValueOnce(80); // developersWithUsername

      mockUserFindMany.mockResolvedValue(mockUsersWithEmbedding);

      const result = await service.getEmbeddingStats();

      expect(result).toEqual({
        totalDevelopers: 100,
        developersWithUsername: 80,
        developersWithEmbedding: 2,
        missingEmbeddings: 78,
        coveragePercentage: 2.5,
      });
    });

    it('should handle zero developers with username', async () => {
      mockUserCount
        .mockResolvedValueOnce(50) // totalDevelopers
        .mockResolvedValueOnce(0); // developersWithUsername

      mockUserFindMany.mockResolvedValue([]);

      const result = await service.getEmbeddingStats();

      expect(result).toEqual({
        totalDevelopers: 50,
        developersWithUsername: 0,
        developersWithEmbedding: 0,
        missingEmbeddings: 0,
        coveragePercentage: 0,
      });
    });

    it('should filter out users with empty embeddings', async () => {
      const mockUsers = [
        { profileEmbedding: [0.1, 0.2] }, // Has embedding
        { profileEmbedding: [] }, // Empty embedding
        { profileEmbedding: null }, // Null embedding
        { profileEmbedding: [0.3, 0.4] }, // Has embedding
      ];

      mockUserCount
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(4);

      mockUserFindMany.mockResolvedValue(mockUsers);

      const result = await service.getEmbeddingStats();

      expect(result.developersWithEmbedding).toBe(2);
    });
  });

  describe('generateMissingEmbeddings', () => {
    it('should queue jobs for users missing embeddings', async () => {
      const mockUsers = [
        { id: 'user1', username: 'dev1', profileEmbedding: [] },
        { id: 'user2', username: 'dev2', profileEmbedding: null },
        { id: 'user3', username: 'dev3', profileEmbedding: [0.1, 0.2] }, // Has embedding
      ];

      mockUserFindMany
        .mockResolvedValueOnce(mockUsers) // First call in generateMissingEmbeddings
        .mockResolvedValueOnce([mockUsers[0], mockUsers[1]]); // Second call in generateEmbeddingsForUsers

      mockAddEmbeddingJob.mockResolvedValue('job-id');

      const result = await service.generateMissingEmbeddings();

      expect(result).toBe(2);
      expect(embeddingQueue.addEmbeddingJob).toHaveBeenCalledTimes(2);
    });

    it('should return 0 if all users have embeddings', async () => {
      mockUserFindMany.mockResolvedValue([]);

      const result = await service.generateMissingEmbeddings();

      expect(result).toBe(0);
      expect(embeddingQueue.addEmbeddingJob).not.toHaveBeenCalled();
    });

    it('should filter users correctly based on embedding presence', async () => {
      const mockUsers = [
        { id: 'user1', username: 'dev1', profileEmbedding: [] }, // Missing
        { id: 'user2', username: 'dev2', profileEmbedding: null }, // Missing
        { id: 'user3', username: 'dev3', profileEmbedding: undefined }, // Missing
        { id: 'user4', username: 'dev4', profileEmbedding: [0.1] }, // Has
      ];

      const usersWithoutEmbedding = [mockUsers[0], mockUsers[1], mockUsers[2]];

      mockUserFindMany
        .mockResolvedValueOnce(mockUsers)
        .mockResolvedValueOnce(usersWithoutEmbedding);

      mockAddEmbeddingJob.mockResolvedValue('job-id');

      const result = await service.generateMissingEmbeddings();

      expect(result).toBe(3);
    });
  });
});

