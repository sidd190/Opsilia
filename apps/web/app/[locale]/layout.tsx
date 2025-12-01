import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import "../globals.css";
import { locales, type Locale } from "../../i18n";
import { SetHtmlLang } from "../../components/set-html-lang";

export const metadata: Metadata = {
  title: "Opsilia - Maximize Your Hireability",
  description: "Developer community and hiring platform",
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!locales.includes(locale as Locale)) {
    notFound();
  }

  const messages = await getMessages();

  return (
    <NextIntlClientProvider messages={messages}>
      <SetHtmlLang />
      {children}
    </NextIntlClientProvider>
  );
}
