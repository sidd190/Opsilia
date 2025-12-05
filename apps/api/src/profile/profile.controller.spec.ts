import { Test, TestingModule } from "@nestjs/testing";
import { ProfileController } from "./profile.controller";
import { ProfileService } from "./profile.service";
import { CreateProfileDto, UpdateTargetRolesDto } from "./dto";

describe("ProfileController", () => {
  let controller: ProfileController;
  let profileService: jest.Mocked<ProfileService>;

  const mockProfile = {
    id: "profile-1",
    userId: "user-1",
    title: "Full Stack Developer",
    experience: 3,
    skills: ["JavaScript", "TypeScript", "React"],
    languages: ["JavaScript", "TypeScript"],
    targetRoles: ["Senior Developer"],
    user: {
      id: "user-1",
      name: "Test User",
      email: "test@example.com",
    },
  };

  const mockProfileService = {
    getMyProfile: jest.fn(),
    getProfile: jest.fn(),
    createOrUpdateProfile: jest.fn(),
    updateTargetRoles: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProfileController],
      providers: [
        {
          provide: ProfileService,
          useValue: mockProfileService,
        },
      ],
    }).compile();

    controller = module.get<ProfileController>(ProfileController);
    profileService = module.get(ProfileService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("getMyProfile", () => {
    it("should return current user profile", async () => {
      const req = { user: { id: "user-1" } };

      mockProfileService.getMyProfile.mockResolvedValue(mockProfile);

      const result = await controller.getMyProfile(req);

      expect(profileService.getMyProfile).toHaveBeenCalledWith("user-1");
      expect(result).toEqual(mockProfile);
    });
  });

  describe("getProfile", () => {
    it("should return profile by userId", async () => {
      mockProfileService.getProfile.mockResolvedValue(mockProfile);

      const result = await controller.getProfile("user-1");

      expect(profileService.getProfile).toHaveBeenCalledWith("user-1");
      expect(result).toEqual(mockProfile);
    });
  });

  describe("createOrUpdateProfile", () => {
    it("should create or update profile", async () => {
      const req = { user: { id: "user-1" } };
      const dto: CreateProfileDto = {
        title: "Senior Developer",
        experience: 5,
        skills: ["JavaScript", "TypeScript", "Node.js"],
        languages: ["JavaScript", "TypeScript"],
        targetRoles: ["Tech Lead"],
      };

      const updatedProfile = { ...mockProfile, ...dto };
      mockProfileService.createOrUpdateProfile.mockResolvedValue(
        updatedProfile,
      );

      const result = await controller.createOrUpdateProfile(req, dto);

      expect(profileService.createOrUpdateProfile).toHaveBeenCalledWith(
        "user-1",
        dto,
      );
      expect(result).toEqual(updatedProfile);
    });

    it("should handle partial updates", async () => {
      const req = { user: { id: "user-1" } };
      const dto: CreateProfileDto = {
        title: "Updated Title",
      };

      mockProfileService.createOrUpdateProfile.mockResolvedValue({
        ...mockProfile,
        title: "Updated Title",
      });

      const result = await controller.createOrUpdateProfile(req, dto);

      expect(profileService.createOrUpdateProfile).toHaveBeenCalledWith(
        "user-1",
        dto,
      );
      expect(result.title).toBe("Updated Title");
    });
  });

  describe("updateTargetRoles", () => {
    it("should update target roles", async () => {
      const req = { user: { id: "user-1" } };
      const dto: UpdateTargetRolesDto = {
        targetRoles: ["Backend Engineer", "DevOps Engineer"],
      };

      const updatedProfile = {
        ...mockProfile,
        targetRoles: dto.targetRoles,
      };
      mockProfileService.updateTargetRoles.mockResolvedValue(updatedProfile);

      const result = await controller.updateTargetRoles(req, dto);

      expect(profileService.updateTargetRoles).toHaveBeenCalledWith(
        "user-1",
        dto.targetRoles,
      );
      expect(result.targetRoles).toEqual(dto.targetRoles);
    });

    it("should handle empty target roles", async () => {
      const req = { user: { id: "user-1" } };
      const dto: UpdateTargetRolesDto = {
        targetRoles: [],
      };

      mockProfileService.updateTargetRoles.mockResolvedValue({
        ...mockProfile,
        targetRoles: [],
      });

      const result = await controller.updateTargetRoles(req, dto);

      expect(result.targetRoles).toEqual([]);
    });
  });
});
