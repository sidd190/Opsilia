"use client";

import { useEffect, Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui";
import { authApi } from "@/lib/api/auth";
import { CheckCircledIcon, CrossCircledIcon } from "@radix-ui/react-icons";

function ChangeEmailConfirmContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<
    "loading" | "success" | "error" | "expired"
  >("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const handleConfirmation = async () => {
      const token = searchParams.get("token");

      if (!token) {
        setStatus("error");
        setMessage(
          "No confirmation token provided. Please use the link from your email.",
        );
        return;
      }

      try {
        setStatus("loading");
        setMessage("Confirming your new email address...");

        await authApi.confirmEmailChange(token);

        setStatus("success");
        setMessage(
          "Your email address has been updated successfully. You can now sign in with your new email.",
        );
      } catch (error: any) {
        // Log only safe, non-sensitive details (status code only)
        console.error(
          "Email change confirmation failed:",
          error?.response?.status || "Unknown error",
        );

        const errorMessage =
          error?.response?.data?.message ||
          error?.message ||
          "Failed to confirm email change";

        // Use error codes if available, otherwise fall back to status code
        // Error codes are more reliable than string matching
        const errorCode = error?.response?.data?.code;
        const statusCode = error?.response?.status;

        if (
          errorCode === "TOKEN_EXPIRED" ||
          errorCode === "TOKEN_INVALID" ||
          (statusCode === 400 &&
            (errorMessage.toLowerCase().includes("expired") ||
              errorMessage.toLowerCase().includes("invalid")))
        ) {
          setStatus("expired");
          setMessage("This email change link has expired or is invalid.");
        } else {
          setStatus("error");
          setMessage(errorMessage);
        }
      }
    };

    handleConfirmation();
  }, [searchParams]);

  return (
    <div className="h-screen w-screen overflow-hidden grid grid-cols-1 lg:grid-cols-2">
      {/* Left Side - Dark Hero */}
      <div className="relative h-full bg-gradient-to-b from-[#0a0b14] via-[#0d1020] via-30% to-[#2d1b4e] overflow-hidden">
        <div className="absolute top-12 left-8 lg:top-16 lg:left-16 max-w-xl z-10">
          <h1 className="text-4xl lg:text-5xl font-bold text-white mb-3 leading-tight">
            Confirm Email Change
          </h1>
          <p className="text-base text-gray-400 mb-4">
            We&apos;re updating your account to use your new email address.
          </p>
        </div>
      </div>

      {/* Right Side - Status */}
      <div className="h-full bg-white flex items-center justify-center p-8 lg:p-12 overflow-y-auto">
        <div className="w-full max-w-lg">
          <div className="mb-10">
            <p className="text-sm text-gray-500 mb-3">
              Need help?{" "}
              <Link
                href="/login"
                className="text-blue-500 hover:text-blue-600 font-medium"
              >
                Back to login →
              </Link>
            </p>
            <h2 className="text-3xl font-bold text-gray-900">Email Change</h2>
          </div>

          <Card className="mb-8 border-2 border-gray-200 bg-white">
            <CardHeader className="pb-5">
              <CardTitle className="text-xl text-gray-900">
                {status === "loading" && "Confirming..."}
                {status === "success" && "Email Updated!"}
                {status === "expired" && "Link Expired"}
                {status === "error" && "Email Change Failed"}
              </CardTitle>
              <CardDescription className="text-sm text-gray-600">
                {status === "loading" &&
                  "Please wait while we confirm your email change"}
                {status === "success" &&
                  "Your email has been successfully updated for this account."}
                {status === "expired" &&
                  "This email change link is no longer valid. You may need to request a new change from your account settings."}
                {status === "error" &&
                  "We couldn't confirm your email change. See details below."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex justify-center mb-6">
                {status === "loading" && (
                  <div
                    className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"
                    role="status"
                    aria-label="Confirming email change"
                  />
                )}
                {status === "success" && (
                  <div
                    className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center"
                    role="status"
                    aria-label="Success"
                  >
                    <CheckCircledIcon className="w-10 h-10 text-green-600" />
                  </div>
                )}
                {(status === "expired" || status === "error") && (
                  <div
                    className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center"
                    role="status"
                    aria-label="Error"
                  >
                    <CrossCircledIcon className="w-10 h-10 text-red-600" />
                  </div>
                )}
              </div>

              <div className="text-center mb-6">
                <p
                  className={`text-base ${
                    status === "success"
                      ? "text-green-700"
                      : status === "expired" || status === "error"
                        ? "text-red-700"
                        : "text-gray-700"
                  }`}
                >
                  {message}
                </p>
              </div>

              <div className="space-y-3">
                {status === "success" && (
                  <Button
                    onClick={() => router.push("/login")}
                    className="w-full h-12 bg-blue-500 hover:bg-blue-600 text-white text-base transition-all duration-200"
                  >
                    Go to Login
                  </Button>
                )}

                {(status === "expired" || status === "error") && (
                  <Button
                    onClick={() => router.push("/login")}
                    className="w-full h-12 bg-blue-500 hover:bg-blue-600 text-white text-base transition-all duration-200"
                  >
                    Back to Login
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function ChangeEmailConfirmPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-screen flex items-center justify-center bg-white">
          <div className="text-center">
            <div
              className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"
              role="status"
              aria-label="Loading"
            />
            <p className="text-gray-600">Confirming email change...</p>
          </div>
        </div>
      }
    >
      <ChangeEmailConfirmContent />
    </Suspense>
  );
}
