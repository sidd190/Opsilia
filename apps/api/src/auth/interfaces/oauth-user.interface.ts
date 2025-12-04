export interface GoogleUser {
  email: string;
  name: string;
  googleId: string;
  picture?: string;
}

export interface GithubUser {
  email: string;
  name: string;
  githubId: string;
  githubUsername: string;
  avatar?: string;
  githubToken: string;
}
