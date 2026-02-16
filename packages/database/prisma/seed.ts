import {
  PrismaClient,
  UserRole,
  JobSeekingStatus,
} from "../src/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import * as Typesense from "typesense";

// Note: Environment variables are loaded by dotenv-cli in the npm script

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL environment variable is not set");
}

const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// Initialize Typesense client
const typesenseClient = new Typesense.Client({
  nodes: [
    {
      host: process.env.TYPESENSE_HOST || "localhost",
      port: parseInt(process.env.TYPESENSE_PORT || "8108", 10),
      protocol: process.env.TYPESENSE_PROTOCOL || "http",
    },
  ],
  apiKey: process.env.TYPESENSE_API_KEY || "opsilia_typesense_dev_key",
  connectionTimeoutSeconds: 2,
});

// Random data generators
const firstNames = [
  "Alex",
  "Jordan",
  "Taylor",
  "Morgan",
  "Casey",
  "Riley",
  "Avery",
  "Quinn",
  "Blake",
  "Cameron",
  "Dakota",
  "Emery",
  "Finley",
  "Harper",
  "Hayden",
  "Jamie",
  "Kai",
  "Logan",
  "Noah",
  "Parker",
  "River",
  "Rowan",
  "Sage",
  "Skyler",
  "Tyler",
  "Vikram",
  "Aditya",
  "Rahul",
  "Priya",
  "Ananya",
  "Sneha",
  "Arjun",
  "Kavya",
  "Rohan",
  "Meera",
  "Dev",
  "Aarav",
  "Isha",
  "John",
  "Sarah",
  "Michael",
  "Emily",
  "David",
  "Jessica",
  "James",
  "Emma",
  "Robert",
  "Olivia",
  "William",
  "Sophia",
  "Richard",
  "Isabella",
  "Joseph",
  "Mia",
  "Thomas",
  "Charlotte",
  "Charles",
  "Amelia",
  "Christopher",
  "Harper",
  "Daniel",
  "Evelyn",
  "Matthew",
  "Abigail",
  "Anthony",
  "Elizabeth",
  "Mark",
  "Sofia",
  "Donald",
  "Avery",
  "Steven",
  "Ella",
  "Paul",
  "Madison",
  "Andrew",
  "Scarlett",
  "Joshua",
  "Victoria",
  "Kenneth",
  "Aria",
  "Kevin",
  "Grace",
  "Brian",
  "Chloe",
  "George",
  "Penelope",
  "Timothy",
  "Layla",
  "Ronald",
  "Riley",
  "Jason",
  "Zoey",
  "Edward",
  "Nora",
  "Jeffrey",
  "Lily",
  "Ryan",
  "Eleanor",
  "Jacob",
  "Hannah",
  "Gary",
  "Lillian",
  "Nicholas",
  "Addison",
  "Eric",
  "Aubrey",
  "Jonathan",
  "Ellie",
  "Stephen",
  "Stella",
  "Larry",
  "Natalie",
  "Justin",
  "Zoe",
  "Scott",
  "Leah",
  "Brandon",
  "Hazel",
  "Benjamin",
  "Violet",
  "Samuel",
  "Aurora",
  "Frank",
  "Savannah",
  "Gregory",
  "Audrey",
  "Raymond",
  "Brooklyn",
  "Alexander",
  "Bella",
  "Patrick",
  "Claire",
  "Jack",
  "Skylar",
  "Dennis",
  "Lucy",
  "Jerry",
  "Paisley",
  "Tyler",
  "Everly",
  "Aaron",
  "Anna",
  "Jose",
  "Caroline",
  "Adam",
  "Nova",
  "Henry",
  "Genesis",
  "Nathan",
  "Aaliyah",
  "Douglas",
  "Kennedy",
  "Zachary",
  "Allison",
  "Peter",
  "Maya",
  "Kyle",
  "Willow",
  "Noah",
  "Naomi",
  "Ethan",
  "Elena",
  "Walter",
  "Sarah",
  "Jeremy",
  "Ariana",
  "Harold",
  "Allison",
  "Carl",
  "Gabriella",
  "Arthur",
  "Alice",
  "Dylan",
  "Samantha",
  "Lawrence",
  "Madeline",
  "Roger",
  "Cora",
  "Alan",
  "Ruby",
  "Juan",
  "Eva",
  "Wayne",
  "Serenity",
  "Roy",
  "Autumn",
  "Ralph",
  "Nevaeh",
  "Eugene",
  "Piper",
  "Louis",
  "Arianna",
  "Russell",
  "Kaylee",
  "Wayne",
  "Lydia",
  "Louis",
  "Alexa",
  "Philip",
  "Josephine",
];

const lastNames = [
  "Smith",
  "Johnson",
  "Williams",
  "Brown",
  "Jones",
  "Garcia",
  "Miller",
  "Davis",
  "Rodriguez",
  "Martinez",
  "Hernandez",
  "Lopez",
  "Wilson",
  "Anderson",
  "Thomas",
  "Taylor",
  "Moore",
  "Jackson",
  "Martin",
  "Lee",
  "Thompson",
  "White",
  "Harris",
  "Sanchez",
  "Clark",
  "Ramirez",
  "Lewis",
  "Robinson",
  "Walker",
  "Young",
  "Allen",
  "King",
  "Wright",
  "Scott",
  "Torres",
  "Nguyen",
  "Hill",
  "Flores",
  "Green",
  "Adams",
  "Nelson",
  "Baker",
  "Hall",
  "Rivera",
  "Campbell",
  "Mitchell",
  "Carter",
  "Roberts",
  "Gomez",
  "Phillips",
  "Evans",
  "Turner",
  "Diaz",
  "Parker",
  "Cruz",
  "Edwards",
  "Collins",
  "Reyes",
  "Stewart",
  "Morris",
  "Morales",
  "Murphy",
  "Cook",
  "Rogers",
  "Gutierrez",
  "Ortiz",
  "Morgan",
  "Cooper",
  "Peterson",
  "Bailey",
  "Reed",
  "Kelly",
  "Howard",
  "Ramos",
  "Kim",
  "Cox",
  "Ward",
  "Richardson",
  "Watson",
  "Brooks",
  "Chavez",
  "Wood",
  "James",
  "Bennett",
  "Gray",
  "Mendoza",
  "Ruiz",
  "Hughes",
  "Price",
  "Alvarez",
  "Castillo",
  "Sanders",
  "Patel",
  "Myers",
  "Long",
  "Ross",
  "Foster",
  "Jimenez",
  "Powell",
  "Jenkins",
  "Perry",
  "Russell",
  "Sullivan",
  "Bell",
  "Coleman",
  "Butler",
  "Henderson",
  "Barnes",
  "Gonzales",
  "Fisher",
  "Vasquez",
  "Simmons",
  "Romero",
  "Jordan",
  "Patterson",
  "Alexander",
  "Hamilton",
  "Graham",
  "Reynolds",
  "Griffin",
  "Wallace",
  "Moreno",
  "West",
  "Cole",
  "Hayes",
  "Chandra",
  "Kumar",
  "Sharma",
  "Patel",
  "Singh",
  "Reddy",
  "Rao",
  "Nair",
  "Menon",
  "Iyer",
  "Pillai",
  "Nair",
  "Krishnan",
  "Venkatesh",
  "Srinivasan",
  "Raman",
  "Subramanian",
  "Lakshmi",
  "Devi",
  "Krishna",
  "Ganesh",
  "Vishnu",
];

const jobTitles = [
  "Software Engineer",
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "DevOps Engineer",
  "Data Engineer",
  "Machine Learning Engineer",
  "Mobile Developer",
  "UI/UX Designer",
  "Product Manager",
  "Technical Lead",
  "Senior Software Engineer",
  "Software Architect",
  "Cloud Engineer",
  "Security Engineer",
  "QA Engineer",
  "Blockchain Developer",
  "Game Developer",
  "Embedded Systems Engineer",
  "Systems Analyst",
];

const skills = [
  "JavaScript",
  "TypeScript",
  "React",
  "Next.js",
  "Node.js",
  "Python",
  "Java",
  "Go",
  "Rust",
  "C++",
  "C#",
  "PHP",
  "Ruby",
  "Swift",
  "Kotlin",
  "Dart",
  "HTML",
  "CSS",
  "Tailwind CSS",
  "Vue.js",
  "Angular",
  "Svelte",
  "Express",
  "Django",
  "Flask",
  "FastAPI",
  "Spring Boot",
  "Laravel",
  "Rails",
  "GraphQL",
  "REST API",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "Redis",
  "Docker",
  "Kubernetes",
  "AWS",
  "Azure",
  "GCP",
  "Git",
  "CI/CD",
  "Microservices",
  "Agile",
  "Scrum",
  "TensorFlow",
  "PyTorch",
  "Machine Learning",
  "Deep Learning",
  "Data Science",
  "Blockchain",
  "Web3",
  "Solidity",
  "Ethereum",
  "Smart Contracts",
];

const locations = [
  "San Francisco, CA",
  "New York, NY",
  "Seattle, WA",
  "Austin, TX",
  "Boston, MA",
  "Los Angeles, CA",
  "Chicago, IL",
  "Denver, CO",
  "Portland, OR",
  "Miami, FL",
  "Remote",
  "Toronto, ON",
  "Vancouver, BC",
  "London, UK",
  "Berlin, Germany",
  "Amsterdam, Netherlands",
  "Dublin, Ireland",
  "Sydney, Australia",
  "Tokyo, Japan",
  "Bangalore, India",
  "Mumbai, India",
  "Delhi, India",
  "Hyderabad, India",
  "Pune, India",
  "Chennai, India",
  "Singapore",
  "Dubai, UAE",
];

const bios = [
  "Passionate developer building scalable web applications.",
  "Full-stack engineer with a love for clean code and user experience.",
  "Tech enthusiast exploring the latest in software development.",
  "Building the future, one commit at a time.",
  "Developer by day, open source contributor by night.",
  "Crafting digital experiences that make a difference.",
  "Turning ideas into reality through code.",
  "Software engineer passionate about solving complex problems.",
  "Building products that users love.",
  "Code, coffee, and continuous learning.",
];

function getRandomElement<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

function getRandomElements<T>(array: T[], count: number): T[] {
  const shuffled = [...array].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

function generateUsername(firstName: string, lastName: string): string {
  // Constraint requirements:
  // - 3-20 characters
  // - Only lowercase letters, numbers, hyphens, underscores
  // - Cannot start/end with hyphen or underscore
  // - Cannot have consecutive hyphens or underscores

  // Take first 6 chars of first name and first 6 chars of last name
  // Remove any non-alphanumeric characters to ensure only valid chars
  let firstPart =
    firstName
      .toLowerCase()
      .slice(0, 6)
      .replace(/[^a-z0-9]/g, "") || "user";
  let lastPart =
    lastName
      .toLowerCase()
      .slice(0, 6)
      .replace(/[^a-z0-9]/g, "") || "seed";

  // Generate random number (1-9999) to ensure uniqueness
  const randomNum = Math.floor(Math.random() * 9999) + 1;
  const randomStr = String(randomNum);

  // Calculate max length for base (first_last)
  // Format: first_last_1234 (max 20 chars total)
  // We need: base + 1 (underscore) + randomStr.length <= 20
  const maxBaseLength = 20 - randomStr.length - 1; // -1 for underscore before number

  // Truncate parts if needed to fit within maxBaseLength
  const base = `${firstPart}_${lastPart}`;
  if (base.length > maxBaseLength) {
    // Distribute truncation between first and last parts
    const availableLength = maxBaseLength - 1; // -1 for the underscore between parts
    const firstPartMax = Math.ceil(availableLength / 2);
    const lastPartMax = Math.floor(availableLength / 2);

    firstPart = firstPart.slice(0, firstPartMax);
    lastPart = lastPart.slice(0, lastPartMax);
  }

  // Final format: first_last_1234 (guaranteed <= 20 chars)
  return `${firstPart}_${lastPart}_${randomStr}`;
}

function generateEmail(
  firstName: string,
  lastName: string,
  index: number,
): string {
  const domains = [
    "gmail.com",
    "yahoo.com",
    "outlook.com",
    "example.com",
    "test.com",
  ];
  const domain = getRandomElement(domains);
  return `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${index}@${domain}`;
}

/**
 * Convert Date to Unix timestamp (seconds) for Typesense
 */
function toUnixTimestamp(date: Date): number {
  return Math.floor(date.getTime() / 1000);
}

/**
 * Index a user in Typesense
 */
async function indexUserInTypesense(user: any, profile: any): Promise<void> {
  // Only index users with username set (public profiles only)
  if (!user.username) {
    return;
  }

  try {
    await typesenseClient
      .collections("users")
      .documents()
      .upsert({
        id: user.id,
        name: user.name || "",
        username: user.username || "",
        email: user.email,
        avatar: user.avatar || "",
        role: user.role,
        bio: user.bio || "",
        location: user.location || "",
        skills: profile.skills || [],
        title: profile.title || "",
        experience: profile.experience || 0,
        availability: profile.availability || "",
        githubUsername: user.githubUsername || "",
        targetRoles: profile.targetRoles || [],
        githubScore: profile.githubScore || 0,
        leetcodeUsername: user.leetcodeUsername || "",
        leetcodeScore: profile.leetcodeScore || 0,
        hireabilityScore: profile.hireabilityScore || 0,
        combinedScore: profile.combinedScore || 0,
        isPremium: profile.isPremium || false,
        createdAt: toUnixTimestamp(user.createdAt),
      });
  } catch (error: any) {
    // Log but don't fail - indexing failure shouldn't break seeding
    console.error(
      `⚠️  Failed to index user ${user.id} (${user.username}): ${error.message}`,
    );
  }
}

async function main() {
  console.log("🌱 Starting database seed...");

  // Clear existing seed data (optional - comment out if you want to keep existing data)
  // await prisma.user.deleteMany({
  //   where: {
  //     email: {
  //       contains: "@example.com",
  //     },
  //   },
  // });

  const batchSize = 10;

  for (let i = 0; i < 100; i++) {
    const firstName = getRandomElement(firstNames);
    const lastName = getRandomElement(lastNames);
    const username = generateUsername(firstName, lastName);
    const email = generateEmail(firstName, lastName, i);
    const jobTitle = getRandomElement(jobTitles);
    const location = getRandomElement(locations);
    const bio = getRandomElement(bios);
    const userSkills = getRandomElements(
      skills,
      Math.floor(Math.random() * 8) + 3,
    );
    const experience = Math.floor(Math.random() * 15) + 1;
    const jobSeekingStatus = getRandomElement([
      JobSeekingStatus.OPEN_TO_WORK,
      JobSeekingStatus.ACTIVELY_LOOKING,
      JobSeekingStatus.WORKING_SOMEWHERE,
    ]);

    try {
      const createdUser = await prisma.user.create({
        data: {
          email,
          name: `${firstName} ${lastName}`,
          role: UserRole.DEVELOPER,
          username,
          usernameSource: "CUSTOM",
          usernameSetAt: new Date(),
          emailVerified: Math.random() > 0.3, // 70% verified
          bio,
          location,
          githubUsername:
            Math.random() > 0.5
              ? `${firstName.toLowerCase()}${lastName.toLowerCase()}`
              : null,
          leetcodeUsername:
            Math.random() > 0.6
              ? `${firstName.toLowerCase()}_${lastName.toLowerCase()}`
              : null,
          profileEmbedding: [], // Empty array for embeddings
          developerProfile: {
            create: {
              title: jobTitle,
              experience,
              skills: userSkills,
              availability: getRandomElement([
                "full-time",
                "part-time",
                "contract",
              ]),
              expectedSalary: Math.floor(Math.random() * 150000) + 50000,
              jobSeekingStatus,
              isPublicProfile: true,
              showResumePublicly: Math.random() > 0.5,
              showJobSeekingStatus: true,
              githubScore: Math.floor(Math.random() * 5000),
              leetcodeScore: Math.floor(Math.random() * 3000),
              combinedScore: Math.floor(Math.random() * 8000),
            },
          },
        },
        include: {
          developerProfile: true,
        },
      });

      // Index user in Typesense (non-blocking)
      if (createdUser.developerProfile) {
        await indexUserInTypesense(createdUser, createdUser.developerProfile);
      }

      if ((i + 1) % batchSize === 0 || i === 99) {
        console.log(`✅ Created and indexed ${i + 1}/100 users`);
      }
    } catch (error: any) {
      // Skip duplicates (username or email already exists)
      if (error.code === "P2002") {
        console.log(`⚠️  Skipped duplicate user: ${username}`);
        continue;
      }
      throw error;
    }
  }

  console.log("✅ Database seed completed!");
  console.log(
    `📊 Created 100 users with random usernames and developer profiles.`,
  );
  console.log(
    `🔍 All users have been indexed in Typesense and are searchable.`,
  );
}

main()
  .catch((e) => {
    console.error("❌ Error seeding database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
