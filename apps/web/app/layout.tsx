import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ClientProviders } from "./client-providers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Opsilia - Developer Community & Hiring Platform",
  description: "Connect with developers and build amazing things",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                const theme = localStorage.getItem("theme");
                const root = document.documentElement;
                
                if (theme === "light") {
                  root.classList.remove("dark");
                } else if (theme === "dark") {
                  root.classList.add("dark");
                } else {
                  const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
                  if (isDark) {
                    root.classList.add("dark");
                  } else {
                    root.classList.remove("dark");
                  }
                }
              })();
            `,
          }}
        />
      </head>
      <body className={`${inter.variable} font-sans antialiased`}>
        <ClientProviders>{children}</ClientProviders>
      </body>
    </html>
  );
}
