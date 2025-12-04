import { getRequestConfig } from "next-intl/server";
import { notFound } from "next/navigation";

export const locales = ["en", "es", "fr", "de"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

export default getRequestConfig(async ({ locale }) => {
  // Default to 'en' if no locale provided
  const currentLocale = (locale || defaultLocale) as Locale;

  if (!locales.includes(currentLocale)) {
    return {
      locale: defaultLocale,
      messages: (await import("./messages/en.json")).default,
    };
  }

  try {
    let messages;
    switch (currentLocale) {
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
        messages = (await import("./messages/en.json")).default;
    }

    return {
      locale: currentLocale,
      messages,
    };
  } catch (error) {
    console.error(
      `Failed to load messages for locale: ${currentLocale}`,
      error,
    );
    return {
      locale: defaultLocale,
      messages: (await import("./messages/en.json")).default,
    };
  }
});
