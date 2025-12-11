"use client";

import { useEffect } from "react";
import { ErrorDisplay } from "@/components/errors/ErrorDisplay";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global error:", error);
  }, [error]);

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Application Error</title>
      </head>
      <body>
        <ErrorDisplay
          title="Application Error"
          message="A critical error occurred. Please refresh the page or contact support if the problem persists."
          error={error}
          onReset={reset}
        />
      </body>
    </html>
  );
}
