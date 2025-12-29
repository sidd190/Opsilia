/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { registerSchema, type RegisterInput } from "@repo/validators";
import { ZodError } from "zod";
import { useAuth } from "@/contexts/auth-context";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Form,
  FormField,
  Input,
  Separator,
} from "@repo/ui";
import { PasswordStrengthIndicator } from "@/components/password-strength-indicator";
import { handleApiError, logError } from "@/lib/error-handler";

type FormData = Omit<RegisterInput, "role"> & {
  role?: "DEVELOPER" | "EMPLOYER";
};

export default function SignupPage() {
  const router = useRouter();
  const { signup } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    name: "",
    email: "",
    password: "",
    role: undefined,
  });
  const [errors, setErrors] = useState<
    Partial<Record<keyof RegisterInput, string>>
  >({});
  const [touched, setTouched] = useState<
    Partial<Record<keyof FormData, boolean>>
  >({});
  const [showFeatures, setShowFeatures] = useState(false);
  const [userType, setUserType] = useState<"developer" | "recruiter">(
    "developer",
  );
  const [apiError, setApiError] = useState<string>("");
  const [expandedCard, setExpandedCard] = useState<
    "developer" | "recruiter" | null
  >(null);

  function getPasswordStrength(password: string): {
    score: number;
    label: string;
    color: string;
  } {
    if (password.length === 0) return { score: 0, label: "", color: "" };
    if (password.length < 8)
      return { score: 1, label: "Weak", color: "bg-red-500" };

    let score = 1;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;

    if (score <= 2) return { score: 1, label: "Weak", color: "bg-red-500" };
    if (score === 3) return { score: 2, label: "Fair", color: "bg-yellow-500" };
    if (score === 4) return { score: 3, label: "Good", color: "bg-blue-500" };
    return { score: 4, label: "Strong", color: "bg-green-500" };
  }

  const passwordStrength = getPasswordStrength(formData.password);

  const validateField = (field: keyof RegisterInput, value: string) => {
    try {
      registerSchema.shape[field].parse(value);
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    } catch (error: unknown) {
      if (error instanceof ZodError) {
        setErrors((prev) => ({ ...prev, [field]: error.errors[0]?.message }));
      }
    }
  };

  const handleChange =
    (field: keyof FormData) => (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setFormData((prev) => ({ ...prev, [field]: value }));

      // Validate all fields in real-time after first touch
      if (touched[field] && field !== "role") {
        validateField(field as keyof RegisterInput, value);
      }
    };

  const handleBlur = (field: keyof FormData) => () => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    if (field !== "role") {
      validateField(field as keyof RegisterInput, formData[field] as string);
    }
  };

  const handleSignup = async (
    e: React.FormEvent<HTMLFormElement>,
    role: "DEVELOPER" | "EMPLOYER",
  ) => {
    e.preventDefault();
    setApiError("");

    const signupData: RegisterInput = {
      ...formData,
      role,
    };

    try {
      const validatedData = registerSchema.parse(signupData);
      setErrors({});

      setIsSubmitting(true);
      await signup(
        validatedData.email,
        validatedData.password,
        validatedData.name,
        role,
      );
      router.push("/dashboard");
    } catch (error: unknown) {
      if (error instanceof ZodError) {
        const fieldErrors: Partial<Record<keyof RegisterInput, string>> = {};
        error.errors.forEach(
          (err: { path: (string | number)[]; message: string }) => {
            if (err.path[0]) {
              fieldErrors[err.path[0] as keyof RegisterInput] = err.message;
            }
          },
        );
        setErrors(fieldErrors);
        setTouched({ name: true, email: true, password: true });
      } else {
        const errorMessage = handleApiError(error);
        setApiError(errorMessage);
        logError("Signup", error, { role, email: formData.email });
      }
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignup = () => {
    const apiUrl =
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
    window.location.href = `${apiUrl}/auth/google?intent=signup`;
  };

  const handleGitHubSignup = () => {
    const apiUrl =
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";
    window.location.href = `${apiUrl}/auth/github?intent=signup`;
  };

  const isFormValid =
    formData.name &&
    formData.email &&
    formData.password &&
    !errors.name &&
    !errors.email &&
    !errors.password &&
    passwordStrength.score >= 3; // Require at least "Good" password

  return (
    <div className="min-h-screen w-full h-screen lg:h-auto overflow-hidden grid grid-cols-1 lg:grid-cols-2">
      {/* Left Side - Dark Hero */}
      <div className="hidden lg:block lg:sticky lg:top-0 lg:bottom-0 lg:h-full lg:min-h-screen lg:self-start bg-gradient-to-b from-[#0a0b14] via-[#0d1020] via-30% to-[#2d1b4e] overflow-hidden">
        {/* Content */}
        <div className="absolute top-16 left-16 max-w-xl z-10">
          <h1 className="text-5xl font-bold text-white mb-3 leading-tight">
            Create your free
            <br />
            account
          </h1>
          <p className="text-base text-gray-400 mb-4">
            Explore Opsilia&apos;s core features for developers and employers.
          </p>

          {/* User Type Toggle */}
          <div className="inline-flex gap-2 mb-4 p-1 bg-white/5 rounded-lg">
            <button
              onClick={() => setUserType("developer")}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-all duration-200 ${
                userType === "developer"
                  ? "bg-teal-500/20 text-teal-300"
                  : "text-gray-500 hover:text-gray-300"
              }`}
            >
              Developer
            </button>
            <button
              onClick={() => setUserType("recruiter")}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-all duration-200 ${
                userType === "recruiter"
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "text-gray-500 hover:text-gray-300"
              }`}
            >
              Recruiter
            </button>
          </div>

          <button
            onClick={() => setShowFeatures(!showFeatures)}
            className="text-sm text-gray-300 hover:text-white font-semibold flex items-center gap-2 transition-colors duration-200"
            style={{ marginTop: "2px" }}
          >
            See what&apos;s included
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              className={`transition-transform duration-300 ${showFeatures ? "rotate-180" : ""}`}
            >
              <path
                d="M6 1L6 11M6 11L1 6M6 11L11 6"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {/* Features List */}
          {showFeatures && (
            <div className="mt-4 space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
              {userType === "developer" ? (
                <>
                  <div className="flex items-start gap-2 text-sm text-gray-200 font-medium">
                    <svg
                      className="w-4 h-4 mt-0.5 text-teal-400 flex-shrink-0"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span>Showcase your GitHub projects and contributions</span>
                  </div>
                  <div className="flex items-start gap-2 text-sm text-gray-200 font-medium">
                    <svg
                      className="w-4 h-4 mt-0.5 text-teal-400 flex-shrink-0"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span>Get discovered by top tech companies</span>
                  </div>
                  <div className="flex items-start gap-2 text-sm text-gray-200 font-medium">
                    <svg
                      className="w-4 h-4 mt-0.5 text-teal-400 flex-shrink-0"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span>Build your professional developer profile</span>
                  </div>
                  <div className="flex items-start gap-2 text-sm text-gray-200 font-medium">
                    <svg
                      className="w-4 h-4 mt-0.5 text-teal-400 flex-shrink-0"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span>Receive personalized job recommendations</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start gap-2 text-sm text-gray-200 font-medium">
                    <svg
                      className="w-4 h-4 mt-0.5 text-emerald-400 flex-shrink-0"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span>Access a curated pool of verified developers</span>
                  </div>
                  <div className="flex items-start gap-2 text-sm text-gray-200 font-medium">
                    <svg
                      className="w-4 h-4 mt-0.5 text-emerald-400 flex-shrink-0"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span>Post unlimited job openings</span>
                  </div>
                  <div className="flex items-start gap-2 text-sm text-gray-200 font-medium">
                    <svg
                      className="w-4 h-4 mt-0.5 text-emerald-400 flex-shrink-0"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span>Advanced filtering by skills and experience</span>
                  </div>
                  <div className="flex items-start gap-2 text-sm text-gray-200 font-medium">
                    <svg
                      className="w-4 h-4 mt-0.5 text-emerald-400 flex-shrink-0"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span>Streamlined candidate management tools</span>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Mascots - Diagonal layout, centered - switched positions */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative w-full max-w-2xl px-8">
            {/* Mascot 3 - Top right */}
            <div className="absolute top-0 left-52 lg:left-72 group cursor-pointer w-48 lg:w-64 pointer-events-auto">
              <div className="absolute inset-0 bg-emerald-500/0 group-hover:bg-emerald-500/15 rounded-full blur-2xl transition-all duration-200" />
              <img
                src="/images/auth/mascot-3.png"
                alt="Opsilia Mascot"
                className="relative w-full h-auto object-contain transition-transform duration-150 
                  group-hover:translate-y-[-2px]"
              />
            </div>

            {/* Mascot 2 - Bottom left */}
            <div className="relative top-32 lg:top-40 group cursor-pointer w-48 lg:w-64 pointer-events-auto">
              <div className="absolute inset-0 bg-teal-500/0 group-hover:bg-teal-500/15 rounded-full blur-2xl transition-all duration-200" />
              <img
                src="/images/auth/mascot-2.png"
                alt="Opsilia Mascot"
                className="relative w-full h-auto object-contain transition-transform duration-150 
                  group-hover:translate-y-[-2px]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Right Side - Forms */}
      <div className="min-h-screen bg-white flex items-start lg:items-center justify-center p-4 sm:p-6 lg:p-8 overflow-y-auto pt-8 lg:pt-8">
        <div className="w-full max-w-md lg:max-w-lg py-4 lg:py-0">
          {/* Header */}
          <div className="mb-3 sm:mb-4 lg:mb-5">
            <p className="text-xs sm:text-sm text-gray-500 mb-1 sm:mb-1.5">
              Already have an account?{" "}
              <Link
                href="/login"
                className="text-blue-500 hover:text-blue-600 font-medium"
              >
                Sign in →
              </Link>
            </p>
            <h2 className="text-xl sm:text-2xl lg:text-2xl font-bold text-gray-900">
              Sign up for Opsilia
            </h2>
          </div>

          {/* Developer Card */}
          <Card
            className={`mb-3 sm:mb-4 lg:mb-4 border-2 bg-white transition-all duration-300 ${
              expandedCard === "developer"
                ? "border-teal-500"
                : "border-gray-200"
            }`}
          >
            <CardHeader
              className="pb-3 sm:pb-4 lg:pb-4 cursor-pointer"
              onClick={() =>
                setExpandedCard(
                  expandedCard === "developer" ? null : "developer",
                )
              }
            >
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base sm:text-lg lg:text-xl text-gray-900">
                    Join as Developer
                  </CardTitle>
                  <CardDescription className="text-xs sm:text-sm text-gray-600">
                    Showcase your skills and find your next role
                  </CardDescription>
                </div>
                <svg
                  className={`w-5 h-5 text-gray-400 transition-transform duration-300 ${
                    expandedCard === "developer" ? "rotate-180" : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </div>
            </CardHeader>
            {expandedCard === "developer" && (
              <CardContent className="animate-in fade-in slide-in-from-top-2 duration-300">
                {/* GitHub Login */}
                <Button
                  variant="outline"
                  className="w-full h-10 sm:h-11 lg:h-11 bg-[#24292e] text-white border-[#24292e] text-sm sm:text-sm lg:text-base transition-all duration-200 mb-2.5 lg:mb-3"
                  onClick={handleGitHubSignup}
                  leftIcon={
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                    </svg>
                  }
                >
                  Continue with GitHub
                </Button>

                {/* Google Login */}
                <Button
                  variant="outline"
                  className="w-full h-10 sm:h-11 lg:h-11 bg-white hover:bg-gray-50 text-gray-700 border-2 border-gray-300 text-sm sm:text-sm lg:text-base transition-all duration-200 mb-3"
                  onClick={handleGoogleSignup}
                  leftIcon={
                    <svg width="20" height="20" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                  }
                >
                  Continue with Google
                </Button>

                {/* GitHub Benefit Message */}
                <div className="mb-3 sm:mb-4 p-2.5 sm:p-3 bg-gradient-to-r from-teal-50 to-blue-50 border border-teal-200 rounded-lg">
                  <div className="flex items-start gap-2">
                    <svg
                      className="w-4 h-4 sm:w-5 sm:h-5 text-teal-600 flex-shrink-0 mt-0.5"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <div className="flex-1">
                      <p className="text-xs sm:text-sm font-semibold text-teal-900 mb-1">
                        Recommended: Sign up with GitHub
                      </p>
                      <p className="text-xs text-teal-700 leading-relaxed">
                        Get instant access to your GitHub stats, contributions,
                        and projects. We&apos;ll automatically sync your profile
                        for the best experience.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="relative my-3 sm:my-4 lg:my-4">
                  <Separator className="bg-gray-200" />
                  <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-3 text-xs sm:text-sm text-gray-500">
                    or sign up with email
                  </span>
                </div>

                <Form onSubmit={(e) => handleSignup(e, "DEVELOPER")}>
                  <div className="space-y-3 lg:space-y-4">
                    {apiError && (
                      <div className="p-2.5 sm:p-3 bg-red-50 border border-red-200 rounded-lg text-xs sm:text-sm text-red-600">
                        {apiError}
                      </div>
                    )}
                    <FormField
                      label="Your Name"
                      required
                      error={
                        touched.name && errors.name ? errors.name : undefined
                      }
                    >
                      <Input
                        type="text"
                        placeholder="Your Name"
                        name="name"
                        value={formData.name}
                        onChange={handleChange("name")}
                        onBlur={handleBlur("name")}
                        autoComplete="name"
                        className={`h-10 sm:h-11 lg:h-11 bg-white border-gray-300 text-gray-900 text-sm sm:text-sm lg:text-base transition-all duration-200 ${
                          touched.name && errors.name
                            ? "border-red-500 focus:border-red-500 focus:ring-red-500/20"
                            : ""
                        }`}
                      />
                    </FormField>

                    <FormField
                      label="Email"
                      required
                      error={
                        touched.email && errors.email ? errors.email : undefined
                      }
                    >
                      <Input
                        type="email"
                        placeholder="you@example.com"
                        name="email"
                        value={formData.email}
                        onChange={handleChange("email")}
                        onBlur={handleBlur("email")}
                        autoComplete="email"
                        className={`h-10 sm:h-11 lg:h-11 bg-white border-gray-300 text-gray-900 text-sm sm:text-sm lg:text-base transition-all duration-200 ${
                          touched.email && errors.email
                            ? "border-red-500 focus:border-red-500 focus:ring-red-500/20"
                            : ""
                        }`}
                      />
                    </FormField>

                    <FormField
                      label="Password"
                      required
                      error={
                        touched.password && errors.password
                          ? errors.password
                          : undefined
                      }
                    >
                      <Input
                        type="password"
                        placeholder="••••••••"
                        name="password"
                        value={formData.password}
                        onChange={handleChange("password")}
                        onBlur={handleBlur("password")}
                        autoComplete="new-password"
                        className={`h-10 sm:h-11 lg:h-11 bg-white border-gray-300 text-gray-900 text-sm sm:text-sm lg:text-base transition-all duration-200 ${
                          touched.password && errors.password
                            ? "border-red-500 focus:border-red-500 focus:ring-red-500/20"
                            : ""
                        }`}
                      />
                      <PasswordStrengthIndicator
                        password={formData.password}
                        strength={passwordStrength}
                      />
                    </FormField>

                    <Button
                      type="submit"
                      className="w-full h-10 sm:h-11 lg:h-11 bg-teal-500 hover:bg-teal-600 text-white text-sm sm:text-sm lg:text-base mt-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                      loading={isSubmitting}
                      disabled={!isFormValid || isSubmitting}
                    >
                      {isSubmitting
                        ? "Creating account..."
                        : "Create Developer Account"}
                    </Button>
                  </div>
                </Form>
              </CardContent>
            )}
          </Card>

          {/* Recruiter Card */}
          <Card
            className={`mb-4 sm:mb-6 lg:mb-6 border-2 bg-white transition-all duration-300 ${
              expandedCard === "recruiter"
                ? "border-emerald-500"
                : "border-gray-200"
            }`}
          >
            <CardHeader
              className="pb-3 sm:pb-4 lg:pb-4 cursor-pointer"
              onClick={() =>
                setExpandedCard(
                  expandedCard === "recruiter" ? null : "recruiter",
                )
              }
            >
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base sm:text-lg lg:text-xl text-gray-900">
                    Join as Recruiter
                  </CardTitle>
                  <CardDescription className="text-xs sm:text-sm text-gray-600">
                    Find and hire expert developers for your team
                  </CardDescription>
                </div>
                <svg
                  className={`w-5 h-5 text-gray-400 transition-transform duration-300 ${
                    expandedCard === "recruiter" ? "rotate-180" : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </div>
            </CardHeader>
            {expandedCard === "recruiter" && (
              <CardContent className="animate-in fade-in slide-in-from-top-2 duration-300">
                <Form onSubmit={(e) => handleSignup(e, "EMPLOYER")}>
                  <div className="space-y-3 lg:space-y-4">
                    {apiError && (
                      <div className="p-2.5 sm:p-3 bg-red-50 border border-red-200 rounded-lg text-xs sm:text-sm text-red-600">
                        {apiError}
                      </div>
                    )}
                    <FormField
                      label="Your Name"
                      required
                      error={
                        touched.name && errors.name ? errors.name : undefined
                      }
                    >
                      <Input
                        type="text"
                        placeholder="Your Name"
                        name="name"
                        value={formData.name}
                        onChange={handleChange("name")}
                        onBlur={handleBlur("name")}
                        autoComplete="name"
                        className={`h-10 sm:h-11 lg:h-11 bg-white border-gray-300 text-gray-900 text-sm sm:text-sm lg:text-base transition-all duration-200 ${
                          touched.name && errors.name
                            ? "border-red-500 focus:border-red-500 focus:ring-red-500/20"
                            : ""
                        }`}
                      />
                    </FormField>

                    <FormField
                      label="Business Email"
                      required
                      error={
                        touched.email && errors.email ? errors.email : undefined
                      }
                    >
                      <Input
                        type="email"
                        placeholder="you@company.com"
                        name="email"
                        value={formData.email}
                        onChange={handleChange("email")}
                        onBlur={handleBlur("email")}
                        autoComplete="email"
                        className={`h-10 sm:h-11 lg:h-11 bg-white border-gray-300 text-gray-900 text-sm sm:text-sm lg:text-base transition-all duration-200 ${
                          touched.email && errors.email
                            ? "border-red-500 focus:border-red-500 focus:ring-red-500/20"
                            : ""
                        }`}
                      />
                    </FormField>

                    <FormField
                      label="Password"
                      required
                      error={
                        touched.password && errors.password
                          ? errors.password
                          : undefined
                      }
                    >
                      <Input
                        type="password"
                        placeholder="••••••••"
                        name="password"
                        value={formData.password}
                        onChange={handleChange("password")}
                        onBlur={handleBlur("password")}
                        autoComplete="new-password"
                        className={`h-10 sm:h-11 lg:h-11 bg-white border-gray-300 text-gray-900 text-sm sm:text-sm lg:text-base transition-all duration-200 ${
                          touched.password && errors.password
                            ? "border-red-500 focus:border-red-500 focus:ring-red-500/20"
                            : ""
                        }`}
                      />
                      <PasswordStrengthIndicator
                        password={formData.password}
                        strength={passwordStrength}
                      />
                    </FormField>

                    <Button
                      type="submit"
                      className="w-full h-10 sm:h-11 lg:h-11 bg-emerald-500 hover:bg-emerald-600 text-white text-sm sm:text-sm lg:text-base mt-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                      loading={isSubmitting}
                      disabled={!isFormValid || isSubmitting}
                    >
                      {isSubmitting
                        ? "Creating account..."
                        : "Create Recruiter Account"}
                    </Button>
                  </div>
                </Form>
              </CardContent>
            )}
          </Card>

          {/* Terms */}
          <p className="text-xs text-center text-gray-500 leading-relaxed">
            By creating an account, you agree to the{" "}
            <Link href="/terms" className="text-blue-500 hover:underline">
              Terms of Service
            </Link>
            . For more information about Opsilia&apos;s privacy practices, see
            the{" "}
            <Link href="/privacy" className="text-blue-500 hover:underline">
              Opsilia Privacy Statement
            </Link>
            . We&apos;ll occasionally send you account-related emails.
          </p>
        </div>
      </div>
    </div>
  );
}
