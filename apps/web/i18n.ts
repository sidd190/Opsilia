import { getRequestConfig } from "next-intl/server";
import { notFound } from "next/navigation";

export const locales = ["en", "es", "fr", "de"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

export default getRequestConfig(async ({ locale }) => {
  if (!locale || !locales.includes(locale as Locale)) {
    notFound();
  }

  try {
    let messages;
    switch (locale) {
      case "en":
        messages = (await import("./messages/en.json")).default;
        break;
      case "es":
        messages = (await import("./messages/es.json")).default;
        break;
      case "fr":
        messages = (await import("./messages/fr.json")).default;
        break;
      case "de":
        messages = (await import("./messages/de.json")).default;
        break;
      default:
        notFound();
    }

    return {
      locale,
      messages,
    };
  } catch (error) {
    console.error(`Failed to load messages for locale: ${locale}`, error);
    notFound();
  }
});
