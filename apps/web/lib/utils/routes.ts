export const ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  SIGNUP: "/signup",
  DASHBOARD: "/dashboard",
  DASHBOARD_DEVELOPER: "/dashboard/developer",
  DASHBOARD_RECRUITER: "/dashboard/recruiter",
} as const;

export const isAuthRoute = (pathname: string): boolean => {
  return (
    pathname.startsWith(ROUTES.LOGIN) || pathname.startsWith(ROUTES.SIGNUP)
  );
};
