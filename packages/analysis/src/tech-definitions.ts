import { TechDefinition } from "./types";

/**
 * Comprehensive technology definitions for accurate detection and categorization
 * Based on current market trends and job requirements
 */
export const TECH_DEFINITIONS: TechDefinition[] = [
  // Frontend Languages
  {
    name: "JavaScript",
    category: "language",
    domain: "frontend",
    aliases: ["js", "javascript", "JS"],
    modernityScore: 95,
    learningCurve: "medium",
    marketDemand: "very_high",
    indicators: [
      { type: "file_extension", pattern: ".js", weight: 8 },
      { type: "file_extension", pattern: ".mjs", weight: 7 },
      { type: "package_name", pattern: "package.json", weight: 9 },
    ],
  },
  {
    name: "TypeScript",
    category: "language",
    domain: "frontend",
    aliases: ["ts", "typescript", "TS"],
    modernityScore: 98,
    learningCurve: "medium",
    marketDemand: "very_high",
    indicators: [
      { type: "file_extension", pattern: ".ts", weight: 9 },
      { type: "file_extension", pattern: ".tsx", weight: 9 },
      { type: "config_file", pattern: "tsconfig.json", weight: 10 },
    ],
  },

  // Frontend Frameworks
  {
    name: "React",
    category: "framework",
    domain: "frontend",
    aliases: ["react", "reactjs", "React.js"],
    modernityScore: 96,
    learningCurve: "medium",
    marketDemand: "very_high",
    indicators: [
      { type: "package_name", pattern: "react", weight: 10 },
      { type: "import_statement", pattern: "from ['\"]react['\"]", weight: 9 },
      { type: "file_extension", pattern: ".jsx", weight: 8 },
      { type: "file_extension", pattern: ".tsx", weight: 7 },
    ],
  },
  {
    name: "Vue.js",
    category: "framework",
    domain: "frontend",
    aliases: ["vue", "vuejs", "Vue"],
    modernityScore: 94,
    learningCurve: "easy",
    marketDemand: "high",
    indicators: [
      { type: "package_name", pattern: "vue", weight: 10 },
      { type: "file_extension", pattern: ".vue", weight: 10 },
      { type: "import_statement", pattern: "from ['\"]vue['\"]", weight: 9 },
    ],
  },
  {
    name: "Angular",
    category: "framework",
    domain: "frontend",
    aliases: ["angular", "@angular", "Angular"],
    modernityScore: 92,
    learningCurve: "hard",
    marketDemand: "high",
    indicators: [
      { type: "package_name", pattern: "@angular", weight: 10 },
      { type: "config_file", pattern: "angular.json", weight: 10 },
      { type: "import_statement", pattern: "from ['\"]@angular", weight: 9 },
    ],
  },

  // Backend Languages
  {
    name: "Python",
    category: "language",
    domain: "backend",
    aliases: ["python", "py", "Python"],
    modernityScore: 97,
    learningCurve: "easy",
    marketDemand: "very_high",
    indicators: [
      { type: "file_extension", pattern: ".py", weight: 10 },
      { type: "config_file", pattern: "requirements.txt", weight: 8 },
      { type: "config_file", pattern: "pyproject.toml", weight: 9 },
      { type: "config_file", pattern: "Pipfile", weight: 8 },
    ],
  },
  {
    name: "Node.js",
    category: "framework",
    domain: "backend",
    aliases: ["nodejs", "node", "Node"],
    modernityScore: 95,
    learningCurve: "medium",
    marketDemand: "very_high",
    indicators: [
      { type: "package_name", pattern: "node", weight: 8 },
      { type: "config_file", pattern: "package.json", weight: 9 },
      { type: "import_statement", pattern: "require\\(", weight: 7 },
    ],
  },
  {
    name: "Java",
    category: "language",
    domain: "backend",
    aliases: ["java", "Java"],
    modernityScore: 88,
    learningCurve: "hard",
    marketDemand: "very_high",
    indicators: [
      { type: "file_extension", pattern: ".java", weight: 10 },
      { type: "config_file", pattern: "pom.xml", weight: 9 },
      { type: "config_file", pattern: "build.gradle", weight: 8 },
    ],
  },
  {
    name: "Go",
    category: "language",
    domain: "backend",
    aliases: ["go", "golang", "Go"],
    modernityScore: 96,
    learningCurve: "medium",
    marketDemand: "high",
    indicators: [
      { type: "file_extension", pattern: ".go", weight: 10 },
      { type: "config_file", pattern: "go.mod", weight: 10 },
      { type: "config_file", pattern: "go.sum", weight: 8 },
    ],
  },
  {
    name: "Rust",
    category: "language",
    domain: "backend",
    aliases: ["rust", "rs", "Rust"],
    modernityScore: 98,
    learningCurve: "hard",
    marketDemand: "medium",
    indicators: [
      { type: "file_extension", pattern: ".rs", weight: 10 },
      { type: "config_file", pattern: "Cargo.toml", weight: 10 },
      { type: "config_file", pattern: "Cargo.lock", weight: 8 },
    ],
  },

  // Backend Frameworks
  {
    name: "Express.js",
    category: "framework",
    domain: "backend",
    aliases: ["express", "expressjs", "Express"],
    modernityScore: 90,
    learningCurve: "easy",
    marketDemand: "very_high",
    indicators: [
      { type: "package_name", pattern: "express", weight: 10 },
      {
        type: "import_statement",
        pattern: "require\\(['\"]express['\"]\\)",
        weight: 9,
      },
    ],
  },
  {
    name: "NestJS",
    category: "framework",
    domain: "backend",
    aliases: ["nestjs", "nest", "@nestjs"],
    modernityScore: 95,
    learningCurve: "medium",
    marketDemand: "high",
    indicators: [
      { type: "package_name", pattern: "@nestjs", weight: 10 },
      { type: "import_statement", pattern: "from ['\"]@nestjs", weight: 9 },
    ],
  },
  {
    name: "Django",
    category: "framework",
    domain: "backend",
    aliases: ["django", "Django"],
    modernityScore: 92,
    learningCurve: "medium",
    marketDemand: "high",
    indicators: [
      { type: "package_name", pattern: "django", weight: 10 },
      { type: "config_file", pattern: "manage.py", weight: 9 },
      { type: "import_statement", pattern: "from django", weight: 8 },
    ],
  },
  {
    name: "FastAPI",
    category: "framework",
    domain: "backend",
    aliases: ["fastapi", "FastAPI"],
    modernityScore: 98,
    learningCurve: "easy",
    marketDemand: "high",
    indicators: [
      { type: "package_name", pattern: "fastapi", weight: 10 },
      { type: "import_statement", pattern: "from fastapi", weight: 9 },
    ],
  },

  // Databases
  {
    name: "PostgreSQL",
    category: "database",
    domain: "backend",
    aliases: ["postgresql", "postgres", "psql", "pg"],
    modernityScore: 95,
    learningCurve: "medium",
    marketDemand: "very_high",
    indicators: [
      { type: "package_name", pattern: "pg", weight: 8 },
      { type: "package_name", pattern: "postgresql", weight: 9 },
      { type: "config_file", pattern: "postgresql.conf", weight: 10 },
    ],
  },
  {
    name: "MongoDB",
    category: "database",
    domain: "backend",
    aliases: ["mongodb", "mongo", "MongoDB"],
    modernityScore: 92,
    learningCurve: "easy",
    marketDemand: "high",
    indicators: [
      { type: "package_name", pattern: "mongodb", weight: 9 },
      { type: "package_name", pattern: "mongoose", weight: 8 },
    ],
  },
  {
    name: "Redis",
    category: "database",
    domain: "backend",
    aliases: ["redis", "Redis"],
    modernityScore: 94,
    learningCurve: "easy",
    marketDemand: "high",
    indicators: [
      { type: "package_name", pattern: "redis", weight: 9 },
      { type: "package_name", pattern: "ioredis", weight: 8 },
    ],
  },

  // DevOps & Tools
  {
    name: "Docker",
    category: "tool",
    domain: "devops",
    aliases: ["docker", "Docker"],
    modernityScore: 96,
    learningCurve: "medium",
    marketDemand: "very_high",
    indicators: [
      { type: "config_file", pattern: "Dockerfile", weight: 10 },
      { type: "config_file", pattern: "docker-compose.yml", weight: 10 },
      { type: "config_file", pattern: ".dockerignore", weight: 8 },
    ],
  },
  {
    name: "Kubernetes",
    category: "tool",
    domain: "devops",
    aliases: ["kubernetes", "k8s", "kubectl"],
    modernityScore: 97,
    learningCurve: "hard",
    marketDemand: "very_high",
    indicators: [
      { type: "config_file", pattern: "deployment.yaml", weight: 9 },
      { type: "config_file", pattern: "service.yaml", weight: 8 },
      { type: "folder_structure", pattern: "k8s/", weight: 9 },
    ],
  },
  {
    name: "AWS",
    category: "tool",
    domain: "devops",
    aliases: ["aws", "amazon-web-services", "AWS"],
    modernityScore: 95,
    learningCurve: "hard",
    marketDemand: "very_high",
    indicators: [
      { type: "config_file", pattern: "cloudformation.yaml", weight: 9 },
      { type: "package_name", pattern: "aws-sdk", weight: 8 },
      { type: "package_name", pattern: "@aws-sdk", weight: 8 },
    ],
  },

  // Testing Frameworks
  {
    name: "Jest",
    category: "tool",
    domain: "general",
    aliases: ["jest", "Jest"],
    modernityScore: 94,
    learningCurve: "easy",
    marketDemand: "high",
    indicators: [
      { type: "package_name", pattern: "jest", weight: 10 },
      { type: "config_file", pattern: "jest.config.js", weight: 9 },
      { type: "file_extension", pattern: ".test.js", weight: 8 },
      { type: "file_extension", pattern: ".spec.js", weight: 8 },
    ],
  },
  {
    name: "Cypress",
    category: "tool",
    domain: "general",
    aliases: ["cypress", "Cypress"],
    modernityScore: 96,
    learningCurve: "easy",
    marketDemand: "high",
    indicators: [
      { type: "package_name", pattern: "cypress", weight: 10 },
      { type: "config_file", pattern: "cypress.config.js", weight: 9 },
      { type: "folder_structure", pattern: "cypress/", weight: 8 },
    ],
  },

  // State Management
  {
    name: "Redux",
    category: "library",
    domain: "frontend",
    aliases: ["redux", "Redux", "@reduxjs"],
    modernityScore: 88,
    learningCurve: "medium",
    marketDemand: "high",
    indicators: [
      { type: "package_name", pattern: "redux", weight: 10 },
      { type: "package_name", pattern: "@reduxjs/toolkit", weight: 9 },
      { type: "import_statement", pattern: "from ['\"]redux['\"]", weight: 8 },
    ],
  },
  {
    name: "Zustand",
    category: "library",
    domain: "frontend",
    aliases: ["zustand", "Zustand"],
    modernityScore: 97,
    learningCurve: "easy",
    marketDemand: "medium",
    indicators: [
      { type: "package_name", pattern: "zustand", weight: 10 },
      {
        type: "import_statement",
        pattern: "from ['\"]zustand['\"]",
        weight: 9,
      },
    ],
  },

  // CSS Frameworks
  {
    name: "Tailwind CSS",
    category: "framework",
    domain: "frontend",
    aliases: ["tailwindcss", "tailwind", "Tailwind"],
    modernityScore: 98,
    learningCurve: "easy",
    marketDemand: "very_high",
    indicators: [
      { type: "package_name", pattern: "tailwindcss", weight: 10 },
      { type: "config_file", pattern: "tailwind.config.js", weight: 10 },
      { type: "config_file", pattern: "postcss.config.js", weight: 7 },
    ],
  },
  {
    name: "Styled Components",
    category: "library",
    domain: "frontend",
    aliases: ["styled-components", "styled", "StyledComponents"],
    modernityScore: 90,
    learningCurve: "easy",
    marketDemand: "medium",
    indicators: [
      { type: "package_name", pattern: "styled-components", weight: 10 },
      {
        type: "import_statement",
        pattern: "from ['\"]styled-components['\"]",
        weight: 9,
      },
    ],
  },
];

/**
 * Get technology definition by name or alias
 */
export function getTechDefinition(
  techName: string,
): TechDefinition | undefined {
  const normalizedName = techName.toLowerCase();
  return TECH_DEFINITIONS.find(
    (tech) =>
      tech.name.toLowerCase() === normalizedName ||
      tech.aliases.some((alias) => alias.toLowerCase() === normalizedName),
  );
}

/**
 * Get all technologies for a specific domain
 */
export function getTechnologiesByDomain(domain: string): TechDefinition[] {
  return TECH_DEFINITIONS.filter((tech) => tech.domain === domain);
}

/**
 * Get all technologies by category
 */
export function getTechnologiesByCategory(category: string): TechDefinition[] {
  return TECH_DEFINITIONS.filter((tech) => tech.category === category);
}
