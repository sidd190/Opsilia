import { Test, TestingModule } from "@nestjs/testing";
import { PasswordService } from "./password.service";
import * as bcrypt from "bcryptjs";

jest.mock("bcryptjs");

describe("PasswordService", () => {
  let service: PasswordService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PasswordService],
    }).compile();

    service = module.get<PasswordService>(PasswordService);
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("hashPassword", () => {
    it("should hash password with correct salt rounds", async () => {
      const password = "SecurePassword123!";
      const hashedPassword = "$2b$12$hashedpassword";

      (bcrypt.hash as jest.Mock).mockResolvedValue(hashedPassword);

      const result = await service.hashPassword(password);

      expect(bcrypt.hash).toHaveBeenCalledWith(password, 12);
      expect(result).toBe(hashedPassword);
    });
  });

  describe("comparePassword", () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it("should return true for matching passwords", async () => {
      const plainPassword = "SecurePassword123!";
      const hashedPassword = "$2b$12$hashedpassword";

      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.comparePassword(
        plainPassword,
        hashedPassword,
      );

      expect(bcrypt.compare).toHaveBeenCalledWith(
        plainPassword,
        hashedPassword,
      );
      expect(result).toBe(true);
    });

    it("should return false for non-matching passwords", async () => {
      const plainPassword = "WrongPassword123!";
      const hashedPassword = "$2b$12$hashedpassword";

      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      const result = await service.comparePassword(
        plainPassword,
        hashedPassword,
      );

      expect(bcrypt.compare).toHaveBeenCalledWith(
        plainPassword,
        hashedPassword,
      );
      expect(result).toBe(false);
    });

    it("should return false for empty hashed password", async () => {
      const plainPassword = "SecurePassword123!";
      const hashedPassword = "";

      const result = await service.comparePassword(
        plainPassword,
        hashedPassword,
      );

      expect(bcrypt.compare).not.toHaveBeenCalled();
      expect(result).toBe(false);
    });

    it("should return false for null hashed password", async () => {
      const plainPassword = "SecurePassword123!";
      const hashedPassword = null as unknown as string;

      const result = await service.comparePassword(
        plainPassword,
        hashedPassword,
      );

      expect(bcrypt.compare).not.toHaveBeenCalled();
      expect(result).toBe(false);
    });
  });
});
