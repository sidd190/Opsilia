import type { Metadata } from "next";
import { Inter, Instrument_Serif } from "next/font/google";
import { ClientProviders } from "./client-providers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-instrument-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Opsilia - Developer Community & Hiring Platform",
  description:
    "Connect developers with opportunities. A modern platform where developers showcase their work and employers find the perfect talent.",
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
                
                // Hide landing header immediately if user is logged in (on any profile page)
                try {
                  const pathname = window.location.pathname;
                  const pathSegments = pathname.split("/").filter(Boolean);
                  const username = pathSegments[0];
                  
                  // If we're on a profile page (has username in path)
                  if (username && pathSegments.length >= 1) {
                    const storedUser = localStorage.getItem("user");
                    const accessToken = localStorage.getItem("access_token");
                    
                    // If user is logged in, hide landing header (they'll see dashboard header)
                    if (storedUser && accessToken) {
                      root.classList.add("hide-landing-header");
                    }
                  }
                } catch (e) {
                  // Ignore errors
                }
              })();
            `,
          }}
        />
      </head>
      <body
        className={`${inter.variable} ${instrumentSerif.variable} font-sans antialiased`}
      >
        <ClientProviders>{children}</ClientProviders>
      </body>
    </html>
  );
}
