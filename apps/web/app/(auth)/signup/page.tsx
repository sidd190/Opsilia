/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import Link from "next/link";
import { registerSchema, type RegisterInput } from "@repo/validators";
import { ZodError } from "zod";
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

type FormData = Omit<RegisterInput, "role"> & {
  role?: "DEVELOPER" | "EMPLOYER";
};

export default function SignupPage() {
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

  const handleRecruiterSignup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const signupData: RegisterInput = {
      ...formData,
      role: "EMPLOYER",
    };

    try {
      const validatedData = registerSchema.parse(signupData);
      setErrors({});

      setIsSubmitting(true);
      // TODO: Implement actual signup API call
      console.log("Signup with:", validatedData);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      setIsSubmitting(false);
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
      }
      setIsSubmitting(false);
    }
  };

  const handleGitHubSignup = () => {
    // TODO: Implement GitHub OAuth with role=DEVELOPER
    console.log("GitHub signup");
  };

  const isFormValid =
    formData.name &&
    formData.email &&
    formData.password &&
    !errors.name &&
    !errors.email &&
    !errors.password &&
    passwordStrength.score >= 2;

  return (
    <div className="h-screen w-screen overflow-hidden grid grid-cols-1 lg:grid-cols-2">
      {/* Left Side - Dark Hero */}
      <div className="relative h-full bg-gradient-to-b from-[#0a0b14] via-[#0d1020] via-30% to-[#2d1b4e] overflow-hidden">
        {/* Content */}
        <div className="absolute top-12 left-8 lg:top-16 lg:left-16 max-w-xl z-10">
          <h1 className="text-4xl lg:text-5xl font-bold text-white mb-3 leading-tight">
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
      <div className="h-full bg-white flex justify-center p-6 lg:p-8 overflow-y-auto">
        <div className="w-full max-w-md py-8 my-auto">
          {/* Header */}
          <div className="mb-8">
            <p className="text-sm text-gray-500 mb-3">
              Already have an account?{" "}
              <Link
                href="/login"
                className="text-blue-500 hover:text-blue-600 font-medium"
              >
                Sign in →
              </Link>
            </p>
            <h2 className="text-3xl font-bold text-gray-900">
              Sign up for Opsilia
            </h2>
          </div>

          {/* Developer Card */}
          <Card className="mb-6 border-2 border-gray-200 bg-white">
            <CardHeader className="pb-4">
              <CardTitle className="text-xl text-gray-900">
                Join as Developer
              </CardTitle>
              <CardDescription className="text-sm text-gray-600">
                Create an account to showcase your skills and find your next
                role.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                variant="outline"
                className="w-full h-11 bg-[#24292e] hover:bg-[#2f363d] text-white border-[#24292e] text-base transition-all duration-200"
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
                Login via GitHub
              </Button>
            </CardContent>
          </Card>

          {/* Divider */}
          <div className="relative my-6">
            <Separator className="bg-gray-200" />
            <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-3 text-sm text-gray-500">
              or
            </span>
          </div>

          {/* Recruiter Card */}
          <Card className="mb-6 border-2 border-gray-200 bg-white">
            <CardHeader className="pb-4">
              <CardTitle className="text-xl text-gray-900">
                Join as Recruiter
              </CardTitle>
              <CardDescription className="text-sm text-gray-600">
                Sign up to find and hire expert developers for your team.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form onSubmit={handleRecruiterSignup}>
                <div className="space-y-4">
                  <FormField
                    label="Your Name"
                    required
                    error={
                      touched.name && errors.name ? errors.name : undefined
                    }
                  >
                    <Input
                      type="text"
                      placeholder="Jane Doe"
                      name="name"
                      value={formData.name}
                      onChange={handleChange("name")}
                      onBlur={handleBlur("name")}
                      autoFocus
                      autoComplete="name"
                      className={`h-11 bg-white border-gray-300 text-gray-900 text-base transition-all duration-200 ${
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
                      className={`h-11 bg-white border-gray-300 text-gray-900 text-base transition-all duration-200 ${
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
                      className={`h-11 bg-white border-gray-300 text-gray-900 text-base transition-all duration-200 ${
                        touched.password && errors.password
                          ? "border-red-500 focus:border-red-500 focus:ring-red-500/20"
                          : ""
                      }`}
                    />
                    {/* Password Strength Indicator */}
                    {formData.password.length > 0 && (
                      <div className="mt-2">
                        <div className="flex gap-1 mb-1.5">
                          {[1, 2, 3, 4].map((level) => (
                            <div
                              key={level}
                              className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                                level <= passwordStrength.score
                                  ? passwordStrength.color
                                  : "bg-gray-200"
                              }`}
                            />
                          ))}
                        </div>
                        {passwordStrength.label && (
                          <p className="text-xs text-gray-600">
                            Password strength:{" "}
                            <span
                              className={
                                passwordStrength.score >= 3
                                  ? "text-green-600"
                                  : "text-gray-500"
                              }
                            >
                              {passwordStrength.label}
                            </span>
                          </p>
                        )}
                      </div>
                    )}
                  </FormField>

                  <Button
                    type="submit"
                    className="w-full h-11 bg-blue-500 hover:bg-blue-600 text-white text-base mt-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    loading={isSubmitting}
                    disabled={!isFormValid || isSubmitting}
                    rightIcon={
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M5 12h14M12 5l7 7-7 7" />
                      </svg>
                    }
                  >
                    {isSubmitting ? "Creating account..." : "Create account"}
                  </Button>
                </div>
              </Form>
            </CardContent>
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
