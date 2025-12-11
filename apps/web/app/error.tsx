"use client";

import { useEffect } from "react";
import { logError } from "@/lib/error-handler";
import { ErrorDisplay } from "@/components/errors/ErrorDisplay";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logError("Application Error Page", error);
  }, [error]);

  return (
    <ErrorDisplay title="Something went wrong!" error={error} onReset={reset} />
  );
}
