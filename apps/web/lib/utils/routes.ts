export const ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  SIGNUP: "/signup",
  DASHBOARD: "/dashboard",
  DASHBOARD_DEVELOPER: "/dashboard/developer",
  DASHBOARD_RECRUITER: "/dashboard/recruiter",
} as const;

export const isAuthRoute = (pathname: string): boolean => {
  const [pathWithoutQuery] = pathname.split("?");
  const path = (pathWithoutQuery || pathname).replace(/\/$/, "");
  return path === ROUTES.LOGIN || path === ROUTES.SIGNUP;
};
