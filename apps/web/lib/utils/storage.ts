const TOKEN_KEYS = {
  ACCESS_TOKEN: "accessToken",
  REFRESH_TOKEN: "refreshToken",
  USER: "user",
} as const;

export const storage = {
  getAccessToken: () => localStorage.getItem(TOKEN_KEYS.ACCESS_TOKEN),
  getRefreshToken: () => localStorage.getItem(TOKEN_KEYS.REFRESH_TOKEN),
  getUser: () => {
    const user = localStorage.getItem(TOKEN_KEYS.USER);
    return user ? JSON.parse(user) : null;
  },
  setAccessToken: (token: string) =>
    localStorage.setItem(TOKEN_KEYS.ACCESS_TOKEN, token),
  setRefreshToken: (token: string) =>
    localStorage.setItem(TOKEN_KEYS.REFRESH_TOKEN, token),
  setUser: (user: unknown) =>
    localStorage.setItem(TOKEN_KEYS.USER, JSON.stringify(user)),
  clearAuth: () => {
    localStorage.removeItem(TOKEN_KEYS.ACCESS_TOKEN);
    localStorage.removeItem(TOKEN_KEYS.REFRESH_TOKEN);
    localStorage.removeItem(TOKEN_KEYS.USER);
  },
};
