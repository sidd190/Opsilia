export interface GoogleUser {
  email: string;
  name: string;
  googleId: string;
  picture?: string;
  emailVerified?: boolean; // Email verification status from Google
}

export interface GithubUser {
  email: string;
  name: string;
  githubId: string;
  githubUsername: string;
  avatar?: string;
  githubToken: string;
  emailVerified?: boolean; // Email verification status from GitHub
}
