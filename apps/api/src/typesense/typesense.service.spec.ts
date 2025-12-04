import { Test, TestingModule } from "@nestjs/testing";
import { ConfigService } from "@nestjs/config";
import { TypesenseService } from "./typesense.service";

describe("TypesenseService", () => {
  let service: TypesenseService;

  const mockConfigService = {
    get: jest.fn((key: string) => {
      const config: Record<string, string> = {
        TYPESENSE_HOST: "localhost",
        TYPESENSE_PORT: "8108",
        TYPESENSE_PROTOCOL: "http",
        TYPESENSE_API_KEY: "test_key",
      };
      return config[key];
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TypesenseService,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<TypesenseService>(TypesenseService);
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  it("should return Typesense client", () => {
    const client = service.getClient();
    expect(client).toBeDefined();
    expect(client.collections).toBeDefined();
  });

  describe("indexing methods", () => {
    it("should have indexUser method", () => {
      expect(service.indexUser).toBeDefined();
    });

    it("should have indexJob method", () => {
      expect(service.indexJob).toBeDefined();
    });

    it("should have indexProject method", () => {
      expect(service.indexProject).toBeDefined();
    });
  });

  describe("deletion methods", () => {
    it("should have deleteUser method", () => {
      expect(service.deleteUser).toBeDefined();
    });

    it("should have deleteJob method", () => {
      expect(service.deleteJob).toBeDefined();
    });

    it("should have deleteProject method", () => {
      expect(service.deleteProject).toBeDefined();
    });
  });
});
