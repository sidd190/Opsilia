"use client";

import { ErrorDisplay } from "@/components/errors/ErrorDisplay";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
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
