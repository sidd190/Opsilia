const { pathsToModuleNameMapper } = require("ts-jest");

module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  testMatch: [
    "**/__tests__/**/*.+(ts|tsx|js)",
    "**/*.(test|spec).+(ts|tsx|js)",
  ],
  transform: {
    "^.+\\.(ts|tsx)$": "ts-jest",
  },
  collectCoverageFrom: [
    "**/*.(t|j)s",
    "!**/*.spec.ts",
    "!**/*.test.ts",
    "!**/node_modules/**",
  ],
  coverageDirectory: "coverage",
  coverageReporters: ["text", "lcov", "clover"],
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json", "node"],
  testTimeout: 30000,
  // Handle module path mapping for monorepo packages
  moduleNameMapper: {
    "^@repo/(.*)$": "<rootDir>/packages/$1/src",
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  // Global setup and teardown
  globalSetup: undefined,
  globalTeardown: undefined,
  // Clear mocks between tests
  clearMocks: true,
  restoreMocks: true,
  // Verbose output
  verbose: false,
};
