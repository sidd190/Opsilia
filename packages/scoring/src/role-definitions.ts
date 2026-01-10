import { RoleDefinition } from "./types";

/**
 * Comprehensive role definitions for all technical positions
 * Based on current market demands and industry standards
 */
export const ROLE_DEFINITIONS: Record<string, RoleDefinition> = {};

// Frontend Developer
ROLE_DEFINITIONS.FRONTEND_DEVELOPER = {
  id: "frontend_developer",
  name: "Frontend Developer",
  category: "frontend",
  description:
    "Builds user interfaces and client-side applications using modern web technologies",

  requirements: {
    core: [
      {
        skill: "JavaScript",
        type: "language",
        importance: "critical",
        minProficiency: "intermediate",
        description: "Core language for web development",
      },
      {
        skill: "HTML",
        type: "language",
        importance: "critical",
        minProficiency: "intermediate",
        description: "Markup language for web structure",
      },
      {
        skill: "CSS",
        type: "language",
        importance: "critical",
        minProficiency: "intermediate",
        description: "Styling and layout",
      },
      {
        skill: "React",
        type: "framework",
        importance: "important",
        alternatives: ["Vue.js", "Angular"],
        minProficiency: "intermediate",
        description: "Modern frontend framework",
      },
    ],
    advanced: [
      {
        skill: "TypeScript",
        type: "language",
        importance: "important",
        minProficiency: "intermediate",
        description: "Type-safe JavaScript",
      },
      {
        skill: "State Management",
        type: "concept",
        importance: "important",
        minProficiency: "intermediate",
        description: "Redux, Zustand, or similar",
      },
      {
        skill: "Testing",
        type: "practice",
        importance: "important",
        minProficiency: "intermediate",
        description: "Jest, Cypress, or similar",
      },
      {
        skill: "Build Tools",
        type: "tool",
        importance: "important",
        minProficiency: "basic",
        description: "Webpack, Vite, or similar",
      },
    ],
    bonus: [
      {
        skill: "Performance Optimization",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Web vitals, lazy loading",
      },
      {
        skill: "Accessibility",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "WCAG compliance",
      },
      {
        skill: "Design Systems",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Component libraries, Storybook",
      },
    ],
  },

  experienceExpectations: {
    junior: {
      yearsRange: [0, 2],
      responsibilities: ["Feature implementation", "Bug fixes", "Code reviews"],
      projectComplexity: "simple",
      leadershipExpected: false,
      mentorshipExpected: false,
      architecturalDecisions: false,
    },
    mid: {
      yearsRange: [2, 5],
      responsibilities: [
        "Feature ownership",
        "Technical decisions",
        "Junior mentoring",
      ],
      projectComplexity: "medium",
      leadershipExpected: false,
      mentorshipExpected: true,
      architecturalDecisions: false,
    },
    senior: {
      yearsRange: [5, 8],
      responsibilities: [
        "Architecture decisions",
        "Team leadership",
        "Cross-team collaboration",
      ],
      projectComplexity: "complex",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    staff: {
      yearsRange: [8, 12],
      responsibilities: [
        "Technical strategy",
        "Multiple team impact",
        "Technology choices",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    principal: {
      yearsRange: [12, 20],
      responsibilities: [
        "Organization-wide impact",
        "Technology vision",
        "Industry leadership",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
  },

  scoringWeights: {
    technicalSkills: 0.35,
    codeQuality: 0.25,
    experience: 0.15,
    problemSolving: 0.1,
    collaboration: 0.1,
    innovation: 0.05,
  },

  marketData: {
    demandLevel: "very_high",
    averageSalary: { min: 70000, max: 160000, currency: "USD", location: "US" },
    growthProjection: "growing",
    competitionLevel: "high",
  },
};

// Full-Stack Developer
ROLE_DEFINITIONS.FULLSTACK_DEVELOPER = {
  id: "fullstack_developer",
  name: "Full-Stack Developer",
  category: "fullstack",
  description:
    "Develops both frontend and backend components of web applications",

  requirements: {
    core: [
      {
        skill: "JavaScript",
        type: "language",
        importance: "critical",
        minProficiency: "intermediate",
        description: "Frontend and backend JavaScript",
      },
      {
        skill: "Frontend Framework",
        type: "framework",
        importance: "critical",
        alternatives: ["React", "Vue.js", "Angular"],
        minProficiency: "intermediate",
        description: "Modern frontend framework",
      },
      {
        skill: "Backend Framework",
        type: "framework",
        importance: "critical",
        alternatives: ["Node.js", "Express", "NestJS"],
        minProficiency: "intermediate",
        description: "Server-side framework",
      },
      {
        skill: "Database",
        type: "tool",
        importance: "critical",
        alternatives: ["PostgreSQL", "MongoDB", "MySQL"],
        minProficiency: "intermediate",
        description: "Data persistence",
      },
    ],
    advanced: [
      {
        skill: "TypeScript",
        type: "language",
        importance: "important",
        minProficiency: "intermediate",
        description: "Type safety across stack",
      },
      {
        skill: "API Design",
        type: "concept",
        importance: "important",
        minProficiency: "intermediate",
        description: "REST/GraphQL APIs",
      },
      {
        skill: "State Management",
        type: "concept",
        importance: "important",
        minProficiency: "intermediate",
        description: "Frontend state handling",
      },
      {
        skill: "Testing",
        type: "practice",
        importance: "important",
        minProficiency: "intermediate",
        description: "Full-stack testing",
      },
    ],
    bonus: [
      {
        skill: "DevOps",
        type: "practice",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Deployment and CI/CD",
      },
      {
        skill: "Cloud Platforms",
        type: "tool",
        importance: "nice_to_have",
        alternatives: ["AWS", "Vercel", "Netlify"],
        minProficiency: "basic",
        description: "Cloud deployment",
      },
      {
        skill: "Mobile Development",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "React Native or similar",
      },
    ],
  },

  experienceExpectations: {
    junior: {
      yearsRange: [0, 3],
      responsibilities: [
        "Feature development",
        "Bug fixes",
        "Basic integrations",
      ],
      projectComplexity: "simple",
      leadershipExpected: false,
      mentorshipExpected: false,
      architecturalDecisions: false,
    },
    mid: {
      yearsRange: [3, 6],
      responsibilities: [
        "End-to-end features",
        "Architecture input",
        "Performance optimization",
      ],
      projectComplexity: "medium",
      leadershipExpected: false,
      mentorshipExpected: true,
      architecturalDecisions: false,
    },
    senior: {
      yearsRange: [6, 10],
      responsibilities: [
        "System architecture",
        "Technical leadership",
        "Technology decisions",
      ],
      projectComplexity: "complex",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    staff: {
      yearsRange: [10, 15],
      responsibilities: [
        "Platform strategy",
        "Cross-team impact",
        "Technology standards",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    principal: {
      yearsRange: [15, 25],
      responsibilities: [
        "Technology vision",
        "Organization-wide impact",
        "Industry leadership",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
  },

  scoringWeights: {
    technicalSkills: 0.32,
    codeQuality: 0.23,
    experience: 0.18,
    problemSolving: 0.12,
    collaboration: 0.12,
    innovation: 0.03,
  },

  marketData: {
    demandLevel: "very_high",
    averageSalary: { min: 85000, max: 200000, currency: "USD", location: "US" },
    growthProjection: "growing",
    competitionLevel: "high",
  },
};

// Backend Developer
ROLE_DEFINITIONS.BACKEND_DEVELOPER = {
  id: "backend_developer",
  name: "Backend Developer",
  category: "backend",
  description:
    "Builds server-side applications, APIs, and data processing systems",

  requirements: {
    core: [
      {
        skill: "Server Language",
        type: "language",
        importance: "critical",
        alternatives: ["Python", "Java", "Node.js", "Go", "C#"],
        minProficiency: "intermediate",
        description: "Backend programming language",
      },
      {
        skill: "Database",
        type: "tool",
        importance: "critical",
        alternatives: ["PostgreSQL", "MySQL", "MongoDB"],
        minProficiency: "intermediate",
        description: "Database management",
      },
      {
        skill: "API Development",
        type: "concept",
        importance: "critical",
        minProficiency: "intermediate",
        description: "REST or GraphQL APIs",
      },
      {
        skill: "Authentication",
        type: "concept",
        importance: "important",
        minProficiency: "intermediate",
        description: "User authentication and authorization",
      },
    ],
    advanced: [
      {
        skill: "System Design",
        type: "concept",
        importance: "important",
        minProficiency: "intermediate",
        description: "Scalable system architecture",
      },
      {
        skill: "Caching",
        type: "concept",
        importance: "important",
        alternatives: ["Redis", "Memcached"],
        minProficiency: "intermediate",
        description: "Performance optimization",
      },
      {
        skill: "Message Queues",
        type: "tool",
        importance: "important",
        alternatives: ["RabbitMQ", "Apache Kafka"],
        minProficiency: "basic",
        description: "Asynchronous processing",
      },
      {
        skill: "Testing",
        type: "practice",
        importance: "important",
        minProficiency: "intermediate",
        description: "Unit and integration testing",
      },
    ],
    bonus: [
      {
        skill: "Microservices",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Distributed system architecture",
      },
      {
        skill: "DevOps",
        type: "practice",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "CI/CD and deployment",
      },
      {
        skill: "Security",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Application security practices",
      },
    ],
  },

  experienceExpectations: {
    junior: {
      yearsRange: [0, 2],
      responsibilities: [
        "API endpoint development",
        "Database queries",
        "Bug fixes",
      ],
      projectComplexity: "simple",
      leadershipExpected: false,
      mentorshipExpected: false,
      architecturalDecisions: false,
    },
    mid: {
      yearsRange: [2, 5],
      responsibilities: [
        "Service architecture",
        "Performance optimization",
        "Code reviews",
      ],
      projectComplexity: "medium",
      leadershipExpected: false,
      mentorshipExpected: true,
      architecturalDecisions: false,
    },
    senior: {
      yearsRange: [5, 8],
      responsibilities: [
        "System design",
        "Technical leadership",
        "Architecture decisions",
      ],
      projectComplexity: "complex",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    staff: {
      yearsRange: [8, 12],
      responsibilities: [
        "Platform architecture",
        "Cross-service coordination",
        "Technical strategy",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    principal: {
      yearsRange: [12, 20],
      responsibilities: [
        "Technology vision",
        "Industry expertise",
        "Organization-wide impact",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
  },

  scoringWeights: {
    technicalSkills: 0.35,
    codeQuality: 0.25,
    experience: 0.15,
    problemSolving: 0.15,
    collaboration: 0.08,
    innovation: 0.02,
  },

  marketData: {
    demandLevel: "very_high",
    averageSalary: { min: 75000, max: 180000, currency: "USD", location: "US" },
    growthProjection: "growing",
    competitionLevel: "medium",
  },
};

ROLE_DEFINITIONS.PYTHON_DEVELOPER = {
  id: "python_developer",
  name: "Python Developer",
  category: "backend",
  description:
    "Specializes in Python ecosystem for web development, data processing, and automation",

  requirements: {
    core: [
      {
        skill: "Python",
        type: "language",
        importance: "critical",
        minProficiency: "advanced",
        description: "Python programming expertise",
      },
      {
        skill: "Django",
        type: "framework",
        importance: "important",
        alternatives: ["FastAPI", "Flask"],
        minProficiency: "intermediate",
        description: "Python web framework",
      },
      {
        skill: "SQL",
        type: "language",
        importance: "important",
        minProficiency: "intermediate",
        description: "Database querying",
      },
      {
        skill: "REST APIs",
        type: "concept",
        importance: "important",
        minProficiency: "intermediate",
        description: "API development",
      },
    ],
    advanced: [
      {
        skill: "PostgreSQL",
        type: "tool",
        importance: "important",
        alternatives: ["MySQL", "SQLite"],
        minProficiency: "intermediate",
        description: "Relational database",
      },
      {
        skill: "Celery",
        type: "tool",
        importance: "important",
        minProficiency: "intermediate",
        description: "Asynchronous task processing",
      },
      {
        skill: "pytest",
        type: "tool",
        importance: "important",
        minProficiency: "intermediate",
        description: "Python testing framework",
      },
      {
        skill: "Docker",
        type: "tool",
        importance: "important",
        minProficiency: "basic",
        description: "Containerization",
      },
    ],
    bonus: [
      {
        skill: "Data Science",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "NumPy, Pandas, scikit-learn",
      },
      {
        skill: "Machine Learning",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "ML model development",
      },
      {
        skill: "AWS",
        type: "tool",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Cloud deployment",
      },
    ],
  },

  experienceExpectations: {
    junior: {
      yearsRange: [0, 2],
      responsibilities: [
        "Django/Flask development",
        "Database integration",
        "API endpoints",
      ],
      projectComplexity: "simple",
      leadershipExpected: false,
      mentorshipExpected: false,
      architecturalDecisions: false,
    },
    mid: {
      yearsRange: [2, 5],
      responsibilities: [
        "Application architecture",
        "Performance optimization",
        "Third-party integrations",
      ],
      projectComplexity: "medium",
      leadershipExpected: false,
      mentorshipExpected: true,
      architecturalDecisions: false,
    },
    senior: {
      yearsRange: [5, 8],
      responsibilities: [
        "System design",
        "Team leadership",
        "Technology choices",
      ],
      projectComplexity: "complex",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    staff: {
      yearsRange: [8, 12],
      responsibilities: [
        "Platform strategy",
        "Cross-team coordination",
        "Python ecosystem leadership",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    principal: {
      yearsRange: [12, 20],
      responsibilities: [
        "Technology vision",
        "Python community contribution",
        "Industry thought leadership",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
  },

  scoringWeights: {
    technicalSkills: 0.38,
    codeQuality: 0.22,
    experience: 0.15,
    problemSolving: 0.15,
    collaboration: 0.08,
    innovation: 0.02,
  },

  marketData: {
    demandLevel: "very_high",
    averageSalary: { min: 80000, max: 190000, currency: "USD", location: "US" },
    growthProjection: "high_growth",
    competitionLevel: "medium",
  },
};

// Additional specialized roles
ROLE_DEFINITIONS.JAVA_DEVELOPER = {
  id: "java_developer",
  name: "Java Developer",
  category: "backend",
  description: "Develops enterprise applications using Java ecosystem",

  requirements: {
    core: [
      {
        skill: "Java",
        type: "language",
        importance: "critical",
        minProficiency: "advanced",
        description: "Java programming expertise",
      },
      {
        skill: "Spring Framework",
        type: "framework",
        importance: "critical",
        alternatives: ["Spring Boot"],
        minProficiency: "intermediate",
        description: "Java enterprise framework",
      },
      {
        skill: "SQL",
        type: "language",
        importance: "important",
        minProficiency: "intermediate",
        description: "Database querying",
      },
      {
        skill: "Maven",
        type: "tool",
        importance: "important",
        alternatives: ["Gradle"],
        minProficiency: "intermediate",
        description: "Build automation",
      },
    ],
    advanced: [
      {
        skill: "JPA/Hibernate",
        type: "framework",
        importance: "important",
        minProficiency: "intermediate",
        description: "Object-relational mapping",
      },
      {
        skill: "Microservices",
        type: "concept",
        importance: "important",
        minProficiency: "intermediate",
        description: "Distributed system architecture",
      },
      {
        skill: "JUnit",
        type: "tool",
        importance: "important",
        minProficiency: "intermediate",
        description: "Java testing framework",
      },
      {
        skill: "Docker",
        type: "tool",
        importance: "important",
        minProficiency: "basic",
        description: "Containerization",
      },
    ],
    bonus: [
      {
        skill: "Kafka",
        type: "tool",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Message streaming",
      },
      {
        skill: "Kubernetes",
        type: "tool",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Container orchestration",
      },
      {
        skill: "AWS",
        type: "tool",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Cloud platform",
      },
    ],
  },

  experienceExpectations: {
    junior: {
      yearsRange: [0, 2],
      responsibilities: ["Feature development", "Unit testing", "Code reviews"],
      projectComplexity: "simple",
      leadershipExpected: false,
      mentorshipExpected: false,
      architecturalDecisions: false,
    },
    mid: {
      yearsRange: [2, 5],
      responsibilities: [
        "Service design",
        "Performance optimization",
        "Integration development",
      ],
      projectComplexity: "medium",
      leadershipExpected: false,
      mentorshipExpected: true,
      architecturalDecisions: false,
    },
    senior: {
      yearsRange: [5, 8],
      responsibilities: [
        "Architecture design",
        "Technical leadership",
        "System integration",
      ],
      projectComplexity: "complex",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    staff: {
      yearsRange: [8, 12],
      responsibilities: [
        "Platform architecture",
        "Technology strategy",
        "Cross-team coordination",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    principal: {
      yearsRange: [12, 20],
      responsibilities: [
        "Technology vision",
        "Industry expertise",
        "Enterprise architecture",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
  },

  scoringWeights: {
    technicalSkills: 0.38,
    codeQuality: 0.25,
    experience: 0.15,
    problemSolving: 0.12,
    collaboration: 0.08,
    innovation: 0.02,
  },

  marketData: {
    demandLevel: "high",
    averageSalary: { min: 85000, max: 200000, currency: "USD", location: "US" },
    growthProjection: "stable",
    competitionLevel: "medium",
  },
};

ROLE_DEFINITIONS.REACT_DEVELOPER = {
  id: "react_developer",
  name: "React Developer",
  category: "frontend",
  description: "Specializes in React ecosystem for modern web applications",

  requirements: {
    core: [
      {
        skill: "React",
        type: "framework",
        importance: "critical",
        minProficiency: "advanced",
        description: "React framework expertise",
      },
      {
        skill: "JavaScript",
        type: "language",
        importance: "critical",
        minProficiency: "advanced",
        description: "Modern JavaScript (ES6+)",
      },
      {
        skill: "HTML",
        type: "language",
        importance: "important",
        minProficiency: "intermediate",
        description: "Semantic HTML",
      },
      {
        skill: "CSS",
        type: "language",
        importance: "important",
        minProficiency: "intermediate",
        description: "Modern CSS and styling",
      },
    ],
    advanced: [
      {
        skill: "TypeScript",
        type: "language",
        importance: "important",
        minProficiency: "intermediate",
        description: "Type-safe React development",
      },
      {
        skill: "State Management",
        type: "concept",
        importance: "important",
        alternatives: ["Redux", "Zustand", "Context API"],
        minProficiency: "intermediate",
        description: "React state management",
      },
      {
        skill: "React Testing",
        type: "practice",
        importance: "important",
        alternatives: ["Jest", "React Testing Library"],
        minProficiency: "intermediate",
        description: "React component testing",
      },
      {
        skill: "Build Tools",
        type: "tool",
        importance: "important",
        alternatives: ["Vite", "Webpack", "Create React App"],
        minProficiency: "basic",
        description: "React build tooling",
      },
    ],
    bonus: [
      {
        skill: "Next.js",
        type: "framework",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "React meta-framework",
      },
      {
        skill: "React Native",
        type: "framework",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Mobile React development",
      },
      {
        skill: "GraphQL",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Modern API querying",
      },
    ],
  },

  experienceExpectations: {
    junior: {
      yearsRange: [0, 2],
      responsibilities: [
        "Component development",
        "UI implementation",
        "Bug fixes",
      ],
      projectComplexity: "simple",
      leadershipExpected: false,
      mentorshipExpected: false,
      architecturalDecisions: false,
    },
    mid: {
      yearsRange: [2, 5],
      responsibilities: [
        "Feature ownership",
        "Performance optimization",
        "Code architecture",
      ],
      projectComplexity: "medium",
      leadershipExpected: false,
      mentorshipExpected: true,
      architecturalDecisions: false,
    },
    senior: {
      yearsRange: [5, 8],
      responsibilities: [
        "Frontend architecture",
        "Team leadership",
        "Technology decisions",
      ],
      projectComplexity: "complex",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    staff: {
      yearsRange: [8, 12],
      responsibilities: [
        "Frontend strategy",
        "Cross-team impact",
        "React ecosystem leadership",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    principal: {
      yearsRange: [12, 20],
      responsibilities: [
        "Frontend vision",
        "React community contribution",
        "Industry thought leadership",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
  },

  scoringWeights: {
    technicalSkills: 0.4,
    codeQuality: 0.25,
    experience: 0.15,
    problemSolving: 0.1,
    collaboration: 0.08,
    innovation: 0.02,
  },

  marketData: {
    demandLevel: "very_high",
    averageSalary: { min: 75000, max: 170000, currency: "USD", location: "US" },
    growthProjection: "growing",
    competitionLevel: "high",
  },
};

ROLE_DEFINITIONS.NODE_DEVELOPER = {
  id: "node_developer",
  name: "Node.js Developer",
  category: "backend",
  description: "Develops server-side applications using Node.js ecosystem",

  requirements: {
    core: [
      {
        skill: "Node.js",
        type: "framework",
        importance: "critical",
        minProficiency: "advanced",
        description: "Node.js runtime expertise",
      },
      {
        skill: "JavaScript",
        type: "language",
        importance: "critical",
        minProficiency: "advanced",
        description: "Modern JavaScript (ES6+)",
      },
      {
        skill: "Express.js",
        type: "framework",
        importance: "important",
        alternatives: ["Fastify", "Koa"],
        minProficiency: "intermediate",
        description: "Node.js web framework",
      },
      {
        skill: "Database",
        type: "tool",
        importance: "important",
        alternatives: ["MongoDB", "PostgreSQL", "MySQL"],
        minProficiency: "intermediate",
        description: "Database integration",
      },
    ],
    advanced: [
      {
        skill: "TypeScript",
        type: "language",
        importance: "important",
        minProficiency: "intermediate",
        description: "Type-safe Node.js development",
      },
      {
        skill: "API Development",
        type: "concept",
        importance: "important",
        minProficiency: "intermediate",
        description: "REST/GraphQL APIs",
      },
      {
        skill: "Testing",
        type: "practice",
        importance: "important",
        alternatives: ["Jest", "Mocha"],
        minProficiency: "intermediate",
        description: "Node.js testing",
      },
      {
        skill: "Authentication",
        type: "concept",
        importance: "important",
        minProficiency: "intermediate",
        description: "JWT, OAuth, sessions",
      },
    ],
    bonus: [
      {
        skill: "Microservices",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Distributed architecture",
      },
      {
        skill: "Message Queues",
        type: "tool",
        importance: "nice_to_have",
        alternatives: ["Redis", "RabbitMQ"],
        minProficiency: "basic",
        description: "Asynchronous processing",
      },
      {
        skill: "Docker",
        type: "tool",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Containerization",
      },
    ],
  },

  experienceExpectations: {
    junior: {
      yearsRange: [0, 2],
      responsibilities: [
        "API development",
        "Database integration",
        "Bug fixes",
      ],
      projectComplexity: "simple",
      leadershipExpected: false,
      mentorshipExpected: false,
      architecturalDecisions: false,
    },
    mid: {
      yearsRange: [2, 5],
      responsibilities: [
        "Service architecture",
        "Performance optimization",
        "Third-party integrations",
      ],
      projectComplexity: "medium",
      leadershipExpected: false,
      mentorshipExpected: true,
      architecturalDecisions: false,
    },
    senior: {
      yearsRange: [5, 8],
      responsibilities: [
        "System design",
        "Technical leadership",
        "Architecture decisions",
      ],
      projectComplexity: "complex",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    staff: {
      yearsRange: [8, 12],
      responsibilities: [
        "Platform strategy",
        "Node.js ecosystem leadership",
        "Cross-team coordination",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    principal: {
      yearsRange: [12, 20],
      responsibilities: [
        "Technology vision",
        "Node.js community contribution",
        "Industry expertise",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
  },

  scoringWeights: {
    technicalSkills: 0.38,
    codeQuality: 0.22,
    experience: 0.15,
    problemSolving: 0.15,
    collaboration: 0.08,
    innovation: 0.02,
  },

  marketData: {
    demandLevel: "very_high",
    averageSalary: { min: 80000, max: 185000, currency: "USD", location: "US" },
    growthProjection: "growing",
    competitionLevel: "medium",
  },
};

ROLE_DEFINITIONS.CLOUD_ENGINEER = {
  id: "cloud_engineer",
  name: "Cloud Engineer",
  category: "devops",
  description: "Designs and manages cloud infrastructure and services",

  requirements: {
    core: [
      {
        skill: "Cloud Platform",
        type: "tool",
        importance: "critical",
        alternatives: ["AWS", "Azure", "GCP"],
        minProficiency: "intermediate",
        description: "Major cloud platform expertise",
      },
      {
        skill: "Infrastructure as Code",
        type: "practice",
        importance: "critical",
        alternatives: ["Terraform", "CloudFormation", "Pulumi"],
        minProficiency: "intermediate",
        description: "Automated infrastructure management",
      },
      {
        skill: "Networking",
        type: "concept",
        importance: "important",
        minProficiency: "intermediate",
        description: "Cloud networking concepts",
      },
      {
        skill: "Security",
        type: "concept",
        importance: "important",
        minProficiency: "intermediate",
        description: "Cloud security best practices",
      },
    ],
    advanced: [
      {
        skill: "Containerization",
        type: "tool",
        importance: "important",
        alternatives: ["Docker", "Kubernetes"],
        minProficiency: "intermediate",
        description: "Container orchestration",
      },
      {
        skill: "Monitoring",
        type: "practice",
        importance: "important",
        alternatives: ["CloudWatch", "Prometheus"],
        minProficiency: "intermediate",
        description: "Cloud monitoring and alerting",
      },
      {
        skill: "Serverless",
        type: "concept",
        importance: "important",
        alternatives: ["Lambda", "Azure Functions"],
        minProficiency: "basic",
        description: "Serverless architecture",
      },
      {
        skill: "Cost Optimization",
        type: "concept",
        importance: "important",
        minProficiency: "intermediate",
        description: "Cloud cost management",
      },
    ],
    bonus: [
      {
        skill: "Multi-Cloud",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Multi-cloud strategies",
      },
      {
        skill: "Compliance",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Regulatory compliance",
      },
      {
        skill: "Disaster Recovery",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Business continuity planning",
      },
    ],
  },

  experienceExpectations: {
    junior: {
      yearsRange: [0, 2],
      responsibilities: [
        "Resource provisioning",
        "Basic monitoring",
        "Documentation",
      ],
      projectComplexity: "simple",
      leadershipExpected: false,
      mentorshipExpected: false,
      architecturalDecisions: false,
    },
    mid: {
      yearsRange: [2, 5],
      responsibilities: [
        "Architecture design",
        "Cost optimization",
        "Security implementation",
      ],
      projectComplexity: "medium",
      leadershipExpected: false,
      mentorshipExpected: true,
      architecturalDecisions: false,
    },
    senior: {
      yearsRange: [5, 8],
      responsibilities: [
        "Cloud strategy",
        "Team leadership",
        "Enterprise architecture",
      ],
      projectComplexity: "complex",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    staff: {
      yearsRange: [8, 12],
      responsibilities: [
        "Multi-cloud strategy",
        "Organization-wide impact",
        "Technology standards",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    principal: {
      yearsRange: [12, 20],
      responsibilities: [
        "Cloud vision",
        "Industry expertise",
        "Strategic partnerships",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
  },

  scoringWeights: {
    technicalSkills: 0.42,
    codeQuality: 0.12,
    experience: 0.2,
    problemSolving: 0.15,
    collaboration: 0.08,
    innovation: 0.03,
  },

  marketData: {
    demandLevel: "very_high",
    averageSalary: { min: 95000, max: 240000, currency: "USD", location: "US" },
    growthProjection: "high_growth",
    competitionLevel: "low",
  },
};

ROLE_DEFINITIONS.QA_ENGINEER = {
  id: "qa_engineer",
  name: "QA Engineer",
  category: "quality",
  description: "Ensures software quality through testing and automation",

  requirements: {
    core: [
      {
        skill: "Testing Methodologies",
        type: "concept",
        importance: "critical",
        minProficiency: "advanced",
        description: "Manual and automated testing approaches",
      },
      {
        skill: "Test Automation",
        type: "practice",
        importance: "critical",
        alternatives: ["Selenium", "Cypress", "Playwright"],
        minProficiency: "intermediate",
        description: "Automated testing tools",
      },
      {
        skill: "Programming",
        type: "language",
        importance: "important",
        alternatives: ["Python", "JavaScript", "Java"],
        minProficiency: "intermediate",
        description: "Test scripting languages",
      },
      {
        skill: "Bug Tracking",
        type: "tool",
        importance: "important",
        alternatives: ["Jira", "Azure DevOps"],
        minProficiency: "intermediate",
        description: "Defect management",
      },
    ],
    advanced: [
      {
        skill: "API Testing",
        type: "practice",
        importance: "important",
        alternatives: ["Postman", "REST Assured"],
        minProficiency: "intermediate",
        description: "Backend service testing",
      },
      {
        skill: "Performance Testing",
        type: "practice",
        importance: "important",
        alternatives: ["JMeter", "LoadRunner"],
        minProficiency: "basic",
        description: "Load and stress testing",
      },
      {
        skill: "CI/CD Integration",
        type: "practice",
        importance: "important",
        minProficiency: "intermediate",
        description: "Test pipeline integration",
      },
      {
        skill: "Mobile Testing",
        type: "practice",
        importance: "important",
        minProficiency: "basic",
        description: "Mobile app testing",
      },
    ],
    bonus: [
      {
        skill: "Security Testing",
        type: "practice",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Application security testing",
      },
      {
        skill: "Accessibility Testing",
        type: "practice",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "WCAG compliance testing",
      },
      {
        skill: "Test Management",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Test planning and strategy",
      },
    ],
  },

  experienceExpectations: {
    junior: {
      yearsRange: [0, 2],
      responsibilities: [
        "Manual testing",
        "Test case creation",
        "Bug reporting",
      ],
      projectComplexity: "simple",
      leadershipExpected: false,
      mentorshipExpected: false,
      architecturalDecisions: false,
    },
    mid: {
      yearsRange: [2, 5],
      responsibilities: [
        "Test automation",
        "Test planning",
        "Process improvement",
      ],
      projectComplexity: "medium",
      leadershipExpected: false,
      mentorshipExpected: true,
      architecturalDecisions: false,
    },
    senior: {
      yearsRange: [5, 8],
      responsibilities: [
        "Test strategy",
        "Team leadership",
        "Quality processes",
      ],
      projectComplexity: "complex",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    staff: {
      yearsRange: [8, 12],
      responsibilities: [
        "Quality strategy",
        "Cross-team coordination",
        "Tool selection",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    principal: {
      yearsRange: [12, 20],
      responsibilities: [
        "Quality vision",
        "Industry expertise",
        "Organization-wide impact",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
  },

  scoringWeights: {
    technicalSkills: 0.3,
    codeQuality: 0.35,
    experience: 0.15,
    problemSolving: 0.12,
    collaboration: 0.06,
    innovation: 0.02,
  },

  marketData: {
    demandLevel: "high",
    averageSalary: { min: 70000, max: 150000, currency: "USD", location: "US" },
    growthProjection: "growing",
    competitionLevel: "medium",
  },
};

// DevOps Roles
ROLE_DEFINITIONS.DEVOPS_ENGINEER = {
  id: "devops_engineer",
  name: "DevOps Engineer",
  category: "devops",
  description:
    "Manages infrastructure, deployment pipelines, and system reliability",

  requirements: {
    core: [
      {
        skill: "Linux",
        type: "tool",
        importance: "critical",
        minProficiency: "intermediate",
        description: "Linux system administration",
      },
      {
        skill: "Docker",
        type: "tool",
        importance: "critical",
        minProficiency: "intermediate",
        description: "Containerization technology",
      },
      {
        skill: "CI/CD",
        type: "practice",
        importance: "critical",
        minProficiency: "intermediate",
        description: "Continuous integration and deployment",
      },
      {
        skill: "Cloud Platform",
        type: "tool",
        importance: "critical",
        alternatives: ["AWS", "Azure", "GCP"],
        minProficiency: "intermediate",
        description: "Cloud infrastructure",
      },
    ],
    advanced: [
      {
        skill: "Kubernetes",
        type: "tool",
        importance: "important",
        minProficiency: "intermediate",
        description: "Container orchestration",
      },
      {
        skill: "Infrastructure as Code",
        type: "practice",
        importance: "important",
        alternatives: ["Terraform", "CloudFormation"],
        minProficiency: "intermediate",
        description: "Automated infrastructure management",
      },
      {
        skill: "Monitoring",
        type: "practice",
        importance: "important",
        alternatives: ["Prometheus", "Grafana", "DataDog"],
        minProficiency: "intermediate",
        description: "System monitoring and alerting",
      },
      {
        skill: "Scripting",
        type: "language",
        importance: "important",
        alternatives: ["Bash", "Python", "Go"],
        minProficiency: "intermediate",
        description: "Automation scripting",
      },
    ],
    bonus: [
      {
        skill: "Security",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Security best practices",
      },
      {
        skill: "Cost Optimization",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Cloud cost management",
      },
      {
        skill: "Disaster Recovery",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Backup and recovery strategies",
      },
    ],
  },

  experienceExpectations: {
    junior: {
      yearsRange: [0, 2],
      responsibilities: [
        "Basic deployments",
        "Monitoring setup",
        "Script maintenance",
      ],
      projectComplexity: "simple",
      leadershipExpected: false,
      mentorshipExpected: false,
      architecturalDecisions: false,
    },
    mid: {
      yearsRange: [2, 5],
      responsibilities: [
        "Pipeline automation",
        "Infrastructure management",
        "Incident response",
      ],
      projectComplexity: "medium",
      leadershipExpected: false,
      mentorshipExpected: true,
      architecturalDecisions: false,
    },
    senior: {
      yearsRange: [5, 8],
      responsibilities: [
        "Architecture design",
        "Team leadership",
        "Platform strategy",
      ],
      projectComplexity: "complex",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    staff: {
      yearsRange: [8, 12],
      responsibilities: [
        "Platform engineering",
        "Cross-team coordination",
        "Technology standards",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    principal: {
      yearsRange: [12, 20],
      responsibilities: [
        "Infrastructure vision",
        "Industry expertise",
        "Organization-wide impact",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
  },

  scoringWeights: {
    technicalSkills: 0.4,
    codeQuality: 0.15,
    experience: 0.2,
    problemSolving: 0.15,
    collaboration: 0.08,
    innovation: 0.02,
  },

  marketData: {
    demandLevel: "very_high",
    averageSalary: { min: 90000, max: 220000, currency: "USD", location: "US" },
    growthProjection: "high_growth",
    competitionLevel: "medium",
  },
};

// Data Roles
ROLE_DEFINITIONS.DATA_SCIENTIST = {
  id: "data_scientist",
  name: "Data Scientist",
  category: "data",
  description: "Analyzes data to extract insights and builds predictive models",

  requirements: {
    core: [
      {
        skill: "Python",
        type: "language",
        importance: "critical",
        alternatives: ["R"],
        minProficiency: "advanced",
        description: "Data analysis programming",
      },
      {
        skill: "Statistics",
        type: "concept",
        importance: "critical",
        minProficiency: "advanced",
        description: "Statistical analysis and inference",
      },
      {
        skill: "Machine Learning",
        type: "concept",
        importance: "critical",
        minProficiency: "intermediate",
        description: "ML algorithms and techniques",
      },
      {
        skill: "Data Manipulation",
        type: "concept",
        importance: "critical",
        alternatives: ["Pandas", "NumPy"],
        minProficiency: "advanced",
        description: "Data processing and cleaning",
      },
    ],
    advanced: [
      {
        skill: "SQL",
        type: "language",
        importance: "important",
        minProficiency: "intermediate",
        description: "Database querying",
      },
      {
        skill: "Data Visualization",
        type: "concept",
        importance: "important",
        alternatives: ["Matplotlib", "Seaborn", "Plotly"],
        minProficiency: "intermediate",
        description: "Data presentation",
      },
      {
        skill: "Deep Learning",
        type: "concept",
        importance: "important",
        alternatives: ["TensorFlow", "PyTorch"],
        minProficiency: "basic",
        description: "Neural networks",
      },
      {
        skill: "Big Data",
        type: "concept",
        importance: "important",
        alternatives: ["Spark", "Hadoop"],
        minProficiency: "basic",
        description: "Large-scale data processing",
      },
    ],
    bonus: [
      {
        skill: "MLOps",
        type: "practice",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "ML model deployment and monitoring",
      },
      {
        skill: "Cloud ML",
        type: "tool",
        importance: "nice_to_have",
        alternatives: ["AWS SageMaker", "Google AI Platform"],
        minProficiency: "basic",
        description: "Cloud-based ML services",
      },
      {
        skill: "A/B Testing",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Experimental design",
      },
    ],
  },

  experienceExpectations: {
    junior: {
      yearsRange: [0, 2],
      responsibilities: [
        "Data analysis",
        "Model building",
        "Report generation",
      ],
      projectComplexity: "simple",
      leadershipExpected: false,
      mentorshipExpected: false,
      architecturalDecisions: false,
    },
    mid: {
      yearsRange: [2, 5],
      responsibilities: [
        "End-to-end projects",
        "Model deployment",
        "Stakeholder communication",
      ],
      projectComplexity: "medium",
      leadershipExpected: false,
      mentorshipExpected: true,
      architecturalDecisions: false,
    },
    senior: {
      yearsRange: [5, 8],
      responsibilities: [
        "Project leadership",
        "Strategy development",
        "Team mentoring",
      ],
      projectComplexity: "complex",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    staff: {
      yearsRange: [8, 12],
      responsibilities: [
        "Data strategy",
        "Cross-functional leadership",
        "Technology choices",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    principal: {
      yearsRange: [12, 20],
      responsibilities: [
        "Data vision",
        "Industry expertise",
        "Research leadership",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
  },

  scoringWeights: {
    technicalSkills: 0.35,
    codeQuality: 0.15,
    experience: 0.15,
    problemSolving: 0.25,
    collaboration: 0.08,
    innovation: 0.02,
  },

  marketData: {
    demandLevel: "very_high",
    averageSalary: { min: 95000, max: 250000, currency: "USD", location: "US" },
    growthProjection: "high_growth",
    competitionLevel: "medium",
  },
};

// Mobile Development
ROLE_DEFINITIONS.MOBILE_DEVELOPER = {
  id: "mobile_developer",
  name: "Mobile Developer",
  category: "mobile",
  description: "Develops mobile applications for iOS and Android platforms",

  requirements: {
    core: [
      {
        skill: "Mobile Platform",
        type: "framework",
        importance: "critical",
        alternatives: ["React Native", "Flutter", "Swift", "Kotlin"],
        minProficiency: "intermediate",
        description: "Mobile development framework",
      },
      {
        skill: "Mobile UI/UX",
        type: "concept",
        importance: "critical",
        minProficiency: "intermediate",
        description: "Mobile design principles",
      },
      {
        skill: "API Integration",
        type: "concept",
        importance: "important",
        minProficiency: "intermediate",
        description: "Backend service integration",
      },
      {
        skill: "App Store Deployment",
        type: "practice",
        importance: "important",
        minProficiency: "basic",
        description: "App publishing process",
      },
    ],
    advanced: [
      {
        skill: "State Management",
        type: "concept",
        importance: "important",
        minProficiency: "intermediate",
        description: "Mobile app state handling",
      },
      {
        skill: "Performance Optimization",
        type: "concept",
        importance: "important",
        minProficiency: "intermediate",
        description: "Mobile performance tuning",
      },
      {
        skill: "Testing",
        type: "practice",
        importance: "important",
        minProficiency: "intermediate",
        description: "Mobile app testing",
      },
      {
        skill: "Push Notifications",
        type: "concept",
        importance: "important",
        minProficiency: "basic",
        description: "Mobile messaging",
      },
    ],
    bonus: [
      {
        skill: "Cross-Platform",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Multi-platform development",
      },
      {
        skill: "Offline Support",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Offline-first architecture",
      },
      {
        skill: "AR/VR",
        type: "concept",
        importance: "nice_to_have",
        minProficiency: "basic",
        description: "Augmented/Virtual reality",
      },
    ],
  },

  experienceExpectations: {
    junior: {
      yearsRange: [0, 2],
      responsibilities: [
        "Feature implementation",
        "UI development",
        "Bug fixes",
      ],
      projectComplexity: "simple",
      leadershipExpected: false,
      mentorshipExpected: false,
      architecturalDecisions: false,
    },
    mid: {
      yearsRange: [2, 5],
      responsibilities: [
        "App architecture",
        "Performance optimization",
        "Team collaboration",
      ],
      projectComplexity: "medium",
      leadershipExpected: false,
      mentorshipExpected: true,
      architecturalDecisions: false,
    },
    senior: {
      yearsRange: [5, 8],
      responsibilities: [
        "Technical leadership",
        "Architecture decisions",
        "Platform strategy",
      ],
      projectComplexity: "complex",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    staff: {
      yearsRange: [8, 12],
      responsibilities: [
        "Mobile platform strategy",
        "Cross-team coordination",
        "Technology standards",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
    principal: {
      yearsRange: [12, 20],
      responsibilities: [
        "Mobile technology vision",
        "Industry leadership",
        "Innovation strategy",
      ],
      projectComplexity: "enterprise",
      leadershipExpected: true,
      mentorshipExpected: true,
      architecturalDecisions: true,
    },
  },

  scoringWeights: {
    technicalSkills: 0.38,
    codeQuality: 0.22,
    experience: 0.15,
    problemSolving: 0.12,
    collaboration: 0.1,
    innovation: 0.03,
  },

  marketData: {
    demandLevel: "high",
    averageSalary: { min: 80000, max: 180000, currency: "USD", location: "US" },
    growthProjection: "growing",
    competitionLevel: "medium",
  },
};

// Utility functions for role management
export function getRoleDefinition(roleId: string): RoleDefinition | undefined {
  return ROLE_DEFINITIONS[roleId.toUpperCase()];
}

export function getAllRoles(): RoleDefinition[] {
  return Object.values(ROLE_DEFINITIONS);
}

export function getRolesByCategory(category: string): RoleDefinition[] {
  return Object.values(ROLE_DEFINITIONS).filter(
    (role) => role.category === category,
  );
}

export function getAvailableCategories(): string[] {
  const categories = new Set(
    Object.values(ROLE_DEFINITIONS).map((role) => role.category),
  );
  return Array.from(categories).sort();
}

export function getRoleIdsByCategory(): Record<string, string[]> {
  const result: Record<string, string[]> = {};

  Object.values(ROLE_DEFINITIONS).forEach((role) => {
    if (!result[role.category]) {
      result[role.category] = [];
    }
    result[role.category].push(role.id);
  });

  return result;
}

export function findSimilarRoles(
  roleId: string,
  limit: number = 3,
): RoleDefinition[] {
  const targetRole = getRoleDefinition(roleId);
  if (!targetRole) return [];

  const allRoles = getAllRoles().filter((role) => role.id !== roleId);

  // Simple similarity scoring based on category and shared skills
  const scoredRoles = allRoles.map((role) => {
    let score = 0;

    // Category match bonus
    if (role.category === targetRole.category) {
      score += 10;
    }

    // Count shared core skills
    const targetCoreSkills = new Set(
      targetRole.requirements.core.map((req) => req.skill.toLowerCase()),
    );
    const roleCoreSkills = new Set(
      role.requirements.core.map((req) => req.skill.toLowerCase()),
    );
    const sharedCoreSkills = new Set(
      [...targetCoreSkills].filter((skill) => roleCoreSkills.has(skill)),
    );
    score += sharedCoreSkills.size * 3;

    // Count shared advanced skills
    const targetAdvancedSkills = new Set(
      targetRole.requirements.advanced.map((req) => req.skill.toLowerCase()),
    );
    const roleAdvancedSkills = new Set(
      role.requirements.advanced.map((req) => req.skill.toLowerCase()),
    );
    const sharedAdvancedSkills = new Set(
      [...targetAdvancedSkills].filter((skill) =>
        roleAdvancedSkills.has(skill),
      ),
    );
    score += sharedAdvancedSkills.size * 2;

    return { role, score };
  });

  return scoredRoles
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.role);
}

export function getMarketDemandRoles(
  demandLevel: "low" | "medium" | "high" | "very_high",
): RoleDefinition[] {
  return Object.values(ROLE_DEFINITIONS).filter(
    (role) => role.marketData.demandLevel === demandLevel,
  );
}

export function getHighGrowthRoles(): RoleDefinition[] {
  return Object.values(ROLE_DEFINITIONS).filter(
    (role) =>
      role.marketData.growthProjection === "high_growth" ||
      role.marketData.growthProjection === "growing",
  );
}

export function getRolesBySalaryRange(
  minSalary: number,
  maxSalary: number,
): RoleDefinition[] {
  return Object.values(ROLE_DEFINITIONS).filter((role) => {
    const roleMin = role.marketData.averageSalary.min;
    const roleMax = role.marketData.averageSalary.max;
    return roleMax >= minSalary && roleMin <= maxSalary;
  });
}

// Role validation
export function validateRoleDefinition(role: RoleDefinition): string[] {
  const errors: string[] = [];

  if (!role.id || role.id.trim() === "") {
    errors.push("Role ID is required");
  }

  if (!role.name || role.name.trim() === "") {
    errors.push("Role name is required");
  }

  if (!role.category || role.category.trim() === "") {
    errors.push("Role category is required");
  }

  if (!role.requirements.core || role.requirements.core.length === 0) {
    errors.push("At least one core requirement is needed");
  }

  // Validate scoring weights sum to 1.0
  const weights = role.scoringWeights;
  const totalWeight =
    weights.technicalSkills +
    weights.codeQuality +
    weights.experience +
    weights.problemSolving +
    weights.collaboration +
    weights.innovation;

  if (Math.abs(totalWeight - 1.0) > 0.01) {
    errors.push(
      `Scoring weights must sum to 1.0, currently sum to ${totalWeight.toFixed(2)}`,
    );
  }

  return errors;
}

// Export role statistics
export const ROLE_STATISTICS = {
  totalRoles: Object.keys(ROLE_DEFINITIONS).length,
  categoryCounts: getRoleIdsByCategory(),
  averageCoreRequirements:
    Object.values(ROLE_DEFINITIONS).reduce(
      (sum, role) => sum + role.requirements.core.length,
      0,
    ) / Object.keys(ROLE_DEFINITIONS).length,
  averageAdvancedRequirements:
    Object.values(ROLE_DEFINITIONS).reduce(
      (sum, role) => sum + role.requirements.advanced.length,
      0,
    ) / Object.keys(ROLE_DEFINITIONS).length,
  highDemandRoles: getMarketDemandRoles("very_high").length,
  highGrowthRoles: getHighGrowthRoles().length,
};
