import { Test, TestingModule } from '@nestjs/testing';
import { UserEmbeddingService } from './user-embedding.service';
import { LocalEmbeddingService } from './local-embedding.service';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { UserRole } from '@prisma/client';

describe('UserEmbeddingService', () => {
  let service: UserEmbeddingService;
  let localEmbeddingService: LocalEmbeddingService;
  let prismaService: PrismaService;
  let redisService: RedisService;

  const mockEmbedding = new Array(1536).fill(0.1);

  const mockUser = {
    id: 'user-1',
    email: 'test@example.com',
    role: UserRole.DEVELOPER,
    username: 'testuser',
    name: 'Test User',
    bio: 'Software engineer with 5 years of experience',
    location: 'San Francisco, CA',
    githubUsername: 'testuser-gh',
    profileEmbedding: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockProfile = {
    id: 'profile-1',
    userId: 'user-1',
    title: 'Senior Software Engineer',
    experience: 5,
    skills: ['JavaScript', 'TypeScript', 'React', 'Node.js'],
    availability: 'full-time',
    targetRoles: ['Backend Engineer', 'Full Stack Developer'],
    jobSeekingStatus: 'ACTIVELY_LOOKING' as any,
    leetcodeUsername: 'testuser-lc',
    hireabilityScore: 85,
    githubScore: 90,
    leetcodeScore: 80,
    combinedScore: 85,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserEmbeddingService,
        {
          provide: LocalEmbeddingService,
          useValue: {
            generateEmbedding: jest.fn(),
          },
        },
        {
          provide: PrismaService,
          useValue: {
            user: {
              findUnique: jest.fn(),
              update: jest.fn(),
              count: jest.fn(),
            },
          },
        },
        {
          provide: RedisService,
          useValue: {
            get: jest.fn(),
            set: jest.fn(),
            del: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<UserEmbeddingService>(UserEmbeddingService);
    localEmbeddingService = module.get<LocalEmbeddingService>(LocalEmbeddingService);
    prismaService = module.get<PrismaService>(PrismaService);
    redisService = module.get<RedisService>(RedisService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generateUserEmbedding', () => {
    it('should generate embedding for valid developer with username', async () => {
      const userWithProfile = { ...mockUser, developerProfile: mockProfile };
      
      jest.spyOn(prismaService.user, 'findUnique').mockResolvedValue(userWithProfile as any);
      jest.spyOn(localEmbeddingService, 'generateEmbedding').mockResolvedValue(mockEmbedding);
      jest.spyOn(prismaService.user, 'update').mockResolvedValue(userWithProfile as any);

      const result = await service.generateUserEmbedding('user-1');

      expect(result).toEqual(mockEmbedding);
      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        include: { developerProfile: true },
      });
      expect(localEmbeddingService.generateEmbedding).toHaveBeenCalled();
      expect(prismaService.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { profileEmbedding: mockEmbedding },
      });
    });

    it('should return null if user not found', async () => {
      jest.spyOn(prismaService.user, 'findUnique').mockResolvedValue(null);

      const result = await service.generateUserEmbedding('user-1');

      expect(result).toBeNull();
      expect(localEmbeddingService.generateEmbedding).not.toHaveBeenCalled();
    });

    it('should return null if user has no username', async () => {
      const userWithoutUsername = { ...mockUser, username: null, developerProfile: mockProfile };
      jest.spyOn(prismaService.user, 'findUnique').mockResolvedValue(userWithoutUsername as any);

      const result = await service.generateUserEmbedding('user-1');

      expect(result).toBeNull();
      expect(localEmbeddingService.generateEmbedding).not.toHaveBeenCalled();
    });

    it('should return null if user is not a developer', async () => {
      const employer = { ...mockUser, role: UserRole.EMPLOYER, developerProfile: null };
      jest.spyOn(prismaService.user, 'findUnique').mockResolvedValue(employer as any);

      const result = await service.generateUserEmbedding('user-1');

      expect(result).toBeNull();
      expect(localEmbeddingService.generateEmbedding).not.toHaveBeenCalled();
    });

    it('should return null if profile text is empty', async () => {
      const userWithEmptyProfile = {
        ...mockUser,
        name: null,
        bio: null,
        location: null,
        githubUsername: null,
        developerProfile: {
          ...mockProfile,
          title: null,
          skills: [],
          targetRoles: [],
          experience: null,
          availability: null,
          leetcodeUsername: null,
          jobSeekingStatus: null,
        },
      };
      
      jest.spyOn(prismaService.user, 'findUnique').mockResolvedValue(userWithEmptyProfile as any);

      const result = await service.generateUserEmbedding('user-1');

      expect(result).toBeNull();
      expect(localEmbeddingService.generateEmbedding).not.toHaveBeenCalled();
    });

    it('should handle embedding service errors', async () => {
      const userWithProfile = { ...mockUser, developerProfile: mockProfile };
      
      jest.spyOn(prismaService.user, 'findUnique').mockResolvedValue(userWithProfile as any);
      jest.spyOn(localEmbeddingService, 'generateEmbedding').mockRejectedValue(
        new Error('OpenAI API error')
      );

      await expect(service.generateUserEmbedding('user-1')).rejects.toThrow('OpenAI API error');
    });

    it('should generate embedding with minimal profile data', async () => {
      const minimalUser = {
        ...mockUser,
        bio: null,
        location: null,
        developerProfile: {
          ...mockProfile,
          title: 'Developer',
          skills: ['JavaScript'],
          targetRoles: [],
        },
      };
      
      jest.spyOn(prismaService.user, 'findUnique').mockResolvedValue(minimalUser as any);
      jest.spyOn(localEmbeddingService, 'generateEmbedding').mockResolvedValue(mockEmbedding);
      jest.spyOn(prismaService.user, 'update').mockResolvedValue(minimalUser as any);

      const result = await service.generateUserEmbedding('user-1');

      expect(result).toEqual(mockEmbedding);
      expect(localEmbeddingService.generateEmbedding).toHaveBeenCalled();
    });
  });

  describe('buildProfileText', () => {
    it('should build focused profile text for semantic search', () => {
      const userWithProfile = { ...mockUser, developerProfile: mockProfile };
      
      // Access private method via type assertion
      const text = (service as any).buildProfileText(mockUser, mockProfile);

      // Should include core matching fields
      expect(text).toContain('Title: Senior Software Engineer');
      expect(text).toContain('Skills: JavaScript, TypeScript, React, Node.js');
      expect(text).toContain('Experience: 5 years');
      expect(text).toContain('Availability: full-time');
      expect(text).toContain('Target Roles: Backend Engineer, Full Stack Developer');
      expect(text).toContain('Job Seeking: ACTIVELY LOOKING');
      expect(text).toContain('Location: San Francisco');

      // Should NOT include redundant data (already in Typesense)
      expect(text).not.toContain('Name:');
      expect(text).not.toContain('Bio:');
      expect(text).not.toContain('GitHub:');
      expect(text).not.toContain('LeetCode:');
    });

    it('should handle null profile gracefully', () => {
      const text = (service as any).buildProfileText(mockUser, null);

      expect(text).toContain('Location: San Francisco');
      expect(text).not.toContain('Skills:');
      expect(text).not.toContain('Experience:');
    });

    it('should handle empty fields gracefully', () => {
      const minimalUser = {
        ...mockUser,
        name: null,
        bio: null,
        location: null,
        githubUsername: null,
      };
      
      const minimalProfile = {
        ...mockProfile,
        title: null,
        skills: [],
        targetRoles: [],
        availability: null,
        leetcodeUsername: null,
      };

      const text = (service as any).buildProfileText(minimalUser, minimalProfile);

      expect(text).toContain('Experience: 5 years');
      expect(text).not.toContain('Skills:');
      expect(text).not.toContain('Location:');
    });
  });

  describe('shouldRegenerateEmbedding', () => {
    it('should return true if no embedding exists', () => {
      const userWithoutEmbedding = { ...mockUser, profileEmbedding: [] };

      const result = service.shouldRegenerateEmbedding('user-id', userWithoutEmbedding as any, mockProfile as any);

      expect(result).toBe(true);
    });

    it('should return false if user has no username', () => {
      const userWithoutUsername = { ...mockUser, username: null, profileEmbedding: mockEmbedding };

      const result = service.shouldRegenerateEmbedding('user-id', userWithoutUsername as any, mockProfile as any);

      expect(result).toBe(false);
    });

    it('should return false if user is not a developer', () => {
      const employer = { ...mockUser, role: UserRole.EMPLOYER, profileEmbedding: mockEmbedding };

      const result = service.shouldRegenerateEmbedding('user-id', employer as any, mockProfile as any);

      expect(result).toBe(false);
    });

    it('should return true for valid developer with username and existing embedding', () => {
      const userWithEmbedding = { ...mockUser, profileEmbedding: mockEmbedding };

      const result = service.shouldRegenerateEmbedding('user-id', userWithEmbedding as any, mockProfile as any);

      expect(result).toBe(true);
    });
  });

  describe('getUserEmbedding', () => {
    it('should return embedding if exists', async () => {
      jest.spyOn(prismaService.user, 'findUnique').mockResolvedValue({
        profileEmbedding: mockEmbedding,
      } as any);

      const result = await service.getUserEmbedding('user-1');

      expect(result).toEqual(mockEmbedding);
    });

    it('should return null if user not found', async () => {
      jest.spyOn(prismaService.user, 'findUnique').mockResolvedValue(null);

      const result = await service.getUserEmbedding('user-1');

      expect(result).toBeNull();
    });

    it('should return null if embedding is empty', async () => {
      jest.spyOn(prismaService.user, 'findUnique').mockResolvedValue({
        profileEmbedding: [],
      } as any);

      const result = await service.getUserEmbedding('user-1');

      expect(result).toBeNull();
    });
  });

  describe('hasEmbedding', () => {
    it('should return true if user has embedding', async () => {
      jest.spyOn(prismaService.user, 'findUnique').mockResolvedValue({
        profileEmbedding: mockEmbedding,
      } as any);

      const result = await service.hasEmbedding('user-1');

      expect(result).toBe(true);
    });

    it('should return false if user has no embedding', async () => {
      jest.spyOn(prismaService.user, 'findUnique').mockResolvedValue({
        profileEmbedding: [],
      } as any);

      const result = await service.hasEmbedding('user-1');

      expect(result).toBe(false);
    });
  });

  describe('deleteUserEmbedding', () => {
    it('should delete embedding for user', async () => {
      jest.spyOn(prismaService.user, 'update').mockResolvedValue(mockUser as any);

      await service.deleteUserEmbedding('user-1');

      expect(prismaService.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { profileEmbedding: [] },
      });
    });
  });

  describe('getEmbeddingStats', () => {
    it('should return correct statistics', async () => {
      jest.spyOn(prismaService.user, 'count')
        .mockResolvedValueOnce(100) // total
        .mockResolvedValueOnce(80) // developers
        .mockResolvedValueOnce(60) // public profiles
        .mockResolvedValueOnce(45); // with embeddings

      const stats = await service.getEmbeddingStats();

      expect(stats).toEqual({
        total: 100,
        developers: 80,
        publicProfiles: 60,
        withEmbeddings: 45,
        withoutEmbeddings: 15,
      });
    });
  });
});

