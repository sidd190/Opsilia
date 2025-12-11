"use client";

import { useRouter } from "next/navigation";
import { isDevelopment } from "@/lib/utils/env";
import { ROUTES } from "@/lib/utils/routes";

interface ErrorDisplayProps {
  title?: string;
  message?: string;
  error?: Error & { digest?: string };
  onReset?: () => void;
}

export function ErrorDisplay({
  title = "Something went wrong",
  message = "We encountered an unexpected error. Please try again.",
  error,
  onReset,
}: ErrorDisplayProps) {
  const router = useRouter();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-lg bg-white p-8 shadow-md">
        <div className="mb-4 text-center">
          <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
          <p className="mt-2 text-gray-600">{message}</p>
        </div>

        {isDevelopment && error && (
          <div className="mb-4 rounded bg-red-50 p-4">
            <p className="text-sm font-mono text-red-800">{error.message}</p>
            {error.stack && (
              <pre className="mt-2 overflow-auto text-xs text-red-700">
                {error.stack}
              </pre>
            )}
            {error.digest && (
              <p className="mt-2 text-xs text-red-600">
                Error ID: {error.digest}
              </p>
            )}
          </div>
        )}

        <div className="flex gap-4">
          {onReset && (
            <button
              onClick={onReset}
              className="flex-1 rounded-md bg-blue-600 px-4 py-2 text-white transition-colors hover:bg-blue-700"
            >
              Try again
            </button>
          )}
          <button
            onClick={() => router.push(ROUTES.HOME)}
            className={`${
              onReset ? "flex-1" : "w-full"
            } rounded-md border border-gray-300 bg-white px-4 py-2 text-gray-700 transition-colors hover:bg-gray-50`}
          >
            Go home
          </button>
        </div>
      </div>
    </div>
  );
}
