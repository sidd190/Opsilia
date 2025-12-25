"use client";

import { useEffect, Suspense, useState, useRef } from "react";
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
import { useAuth } from "@/contexts/auth-context";
import { CheckCircledIcon, CrossCircledIcon } from "@radix-ui/react-icons";

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState<
    "loading" | "success" | "error" | "expired"
  >("loading");
  const [message, setMessage] = useState("");
  const verifiedTokenRef = useRef<string | null>(null); // Track which token we've verified
  const timeoutRef = useRef<NodeJS.Timeout | null>(null); // Track timeout for cleanup

  useEffect(() => {
    const token = searchParams.get("token");

    // Prevent multiple verification attempts for the same token
    if (!token || verifiedTokenRef.current === token) {
      if (!token) {
        setStatus("error");
        setMessage(
          "No verification token provided. Please check your email link.",
        );
      }
      return;
    }

    // Mark this token as being verified
    verifiedTokenRef.current = token;

    const handleVerification = async () => {
      try {
        setStatus("loading");
        setMessage("Verifying your email address...");

        await authApi.verifyEmail(token);

        setStatus("success");
        setMessage("Your email has been verified successfully!");

        // Refresh user data to get updated emailVerified status
        await refreshUser();

        // Redirect to dashboard after 2 seconds
        timeoutRef.current = setTimeout(() => {
          router.push("/dashboard");
        }, 2000);
      } catch (error: any) {
        console.error("Email verification failed:", error);

        const errorMessage =
          error?.response?.data?.message ||
          error?.message ||
          "Failed to verify email";

        // Check if token is expired or already used
        if (
          errorMessage.toLowerCase().includes("expired") ||
          errorMessage.toLowerCase().includes("invalid") ||
          error?.response?.status === 400
        ) {
          setStatus("expired");
          setMessage("This verification link has expired or is invalid.");
        } else {
          setStatus("error");
          setMessage(errorMessage);
        }
      }
    };

    handleVerification();

    // Cleanup function to clear timeout if component unmounts
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [searchParams, router, refreshUser]); // Dependencies are fine now - ref prevents duplicates

  return (
    <div className="h-screen w-screen overflow-hidden grid grid-cols-1 lg:grid-cols-2">
      {/* Left Side - Dark Hero */}
      <div className="relative h-full bg-gradient-to-b from-[#0a0b14] via-[#0d1020] via-30% to-[#2d1b4e] overflow-hidden">
        {/* Content */}
        <div className="absolute top-12 left-8 lg:top-16 lg:left-16 max-w-xl z-10">
          <h1 className="text-4xl lg:text-5xl font-bold text-white mb-3 leading-tight">
            Verify Your Email
          </h1>
          <p className="text-base text-gray-400 mb-4">
            We&apos;re confirming your email address to keep your account
            secure.
          </p>
        </div>

        {/* Mascots */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative w-full max-w-2xl px-8">
            {/* Mascot 1 - Top center-right */}
            <div className="relative left-24 lg:left-40 group cursor-pointer w-48 lg:w-64 pointer-events-auto">
              <div className="absolute inset-0 bg-primary-500/0 group-hover:bg-primary-500/15 rounded-full blur-2xl transition-all duration-200" />
              <img
                src="/images/auth/mascot-1.png"
                alt="Opsilia Mascot"
                className="relative w-full h-auto object-contain transition-transform duration-150 group-hover:translate-y-[-2px]"
              />
            </div>

            {/* Mascot 3 - Bottom left */}
            <div className="absolute top-28 lg:top-36 -left-4 lg:left-0 group cursor-pointer w-[50.4vw] max-w-[252px] lg:w-[294px] pointer-events-auto">
              <div className="absolute inset-0 bg-emerald-500/0 group-hover:bg-emerald-500/15 rounded-full blur-2xl transition-all duration-200" />
              <img
                src="/images/auth/mascot-3.png"
                alt="Opsilia Mascot"
                className="relative w-full h-auto object-contain transition-transform duration-150 group-hover:translate-y-[-2px]"
              />
            </div>

            {/* Mascot 2 - Bottom right */}
            <div className="absolute top-32 lg:top-40 left-56 lg:left-80 group cursor-pointer w-48 lg:w-64 pointer-events-auto">
              <div className="absolute inset-0 bg-teal-500/0 group-hover:bg-teal-500/15 rounded-full blur-2xl transition-all duration-200" />
              <img
                src="/images/auth/mascot-2.png"
                alt="Opsilia Mascot"
                className="relative w-full h-auto object-contain transition-transform duration-150 group-hover:translate-y-[-2px]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Right Side - Verification Status */}
      <div className="h-full bg-white flex items-center justify-center p-8 lg:p-12 overflow-y-auto">
        <div className="w-full max-w-lg">
          {/* Header */}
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
            <h2 className="text-3xl font-bold text-gray-900">
              Email Verification
            </h2>
          </div>

          {/* Verification Card */}
          <Card className="mb-8 border-2 border-gray-200 bg-white">
            <CardHeader className="pb-5">
              <CardTitle className="text-xl text-gray-900">
                {status === "loading" && "Verifying..."}
                {status === "success" && "Email Verified!"}
                {status === "expired" && "Link Expired"}
                {status === "error" && "Verification Failed"}
              </CardTitle>
              <CardDescription className="text-sm text-gray-600">
                {status === "loading" &&
                  "Please wait while we verify your email address"}
                {status === "success" &&
                  "Your email has been successfully verified"}
                {status === "expired" &&
                  "This verification link is no longer valid"}
                {status === "error" && "We couldn't verify your email address"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Status Icon */}
              <div className="flex justify-center mb-6">
                {status === "loading" && (
                  <div
                    className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"
                    role="status"
                    aria-label="Verifying email address"
                  />
                )}
                {status === "success" && (
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                    <CheckCircledIcon className="w-10 h-10 text-green-600" />
                  </div>
                )}
                {(status === "expired" || status === "error") && (
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
                    <CrossCircledIcon className="w-10 h-10 text-red-600" />
                  </div>
                )}
              </div>

              {/* Message */}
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

              {/* Actions */}
              <div className="space-y-3">
                {status === "success" && (
                  <div className="text-center">
                    <p className="text-sm text-gray-600 mb-4">
                      Redirecting you to the dashboard...
                    </p>
                    <Button
                      onClick={() => router.push("/dashboard")}
                      className="w-full h-12 bg-blue-500 hover:bg-blue-600 text-white text-base transition-all duration-200"
                    >
                      Go to Dashboard
                    </Button>
                  </div>
                )}

                {(status === "expired" || status === "error") && (
                  <Button
                    variant="outline"
                    onClick={() => router.push("/login")}
                    className="w-full h-12 border-gray-300 text-gray-700 hover:bg-gray-50 text-base transition-all duration-200"
                  >
                    Back to Login
                  </Button>
                )}
              </div>

              {/* Help Text */}
              {(status === "expired" || status === "error") && (
                <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-600">
                    <strong>Didn&apos;t receive the email?</strong>
                    <br />
                    Check your spam folder. Verification links expire after 24
                    hours.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Footer */}
          <p className="text-xs text-center text-gray-500 leading-relaxed">
            Need help?{" "}
            <Link href="/support" className="text-blue-500 hover:underline">
              Contact Support
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-screen flex items-center justify-center bg-white">
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-600">Loading verification...</p>
          </div>
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
