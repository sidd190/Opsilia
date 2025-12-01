import createMiddleware from "next-intl/middleware";
import { locales, defaultLocale } from "./i18n";

export default createMiddleware({
  locales,
  defaultLocale,
});

const localePattern = locales.join("|");

export const config = {
  matcher: ["/", `/(${localePattern})/:path*`],
};
