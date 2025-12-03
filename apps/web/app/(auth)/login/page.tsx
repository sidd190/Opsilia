/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import Link from "next/link";
import { loginSchema, type LoginInput } from "@repo/validators";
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
  Checkbox,
  Label,
} from "@repo/ui";

export default function LoginPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<LoginInput>({
    email: "",
    password: "",
  });
  const [errors, setErrors] = useState<
    Partial<Record<keyof LoginInput, string>>
  >({});
  const [touched, setTouched] = useState<
    Partial<Record<keyof LoginInput, boolean>>
  >({});

  const validateField = (field: keyof LoginInput, value: string) => {
    try {
      loginSchema.shape[field].parse(value);
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    } catch (error) {
      if (error instanceof ZodError) {
        setErrors((prev) => ({ ...prev, [field]: error.errors[0]?.message }));
      }
    }
  };

  const handleChange =
    (field: keyof LoginInput) => (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setFormData((prev) => ({ ...prev, [field]: value }));

      // Validate on change if field was touched
      if (touched[field]) {
        validateField(field, value);
      }
    };

  const handleBlur = (field: keyof LoginInput) => () => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    validateField(field, formData[field]);
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Validate all fields
    try {
      const validatedData = loginSchema.parse(formData);
      setErrors({});

      setIsSubmitting(true);
      // TODO: Implement actual login API call
      console.log("Login with:", validatedData);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      setIsSubmitting(false);
    } catch (error) {
      if (error instanceof ZodError) {
        const fieldErrors: Partial<Record<keyof LoginInput, string>> = {};
        error.errors.forEach((err) => {
          if (err.path[0]) {
            fieldErrors[err.path[0] as keyof LoginInput] = err.message;
          }
        });
        setErrors(fieldErrors);
        setTouched({ email: true, password: true });
      }
      setIsSubmitting(false);
    }
  };

  const handleGitHubLogin = () => {
    // TODO: Implement GitHub OAuth
    console.log("GitHub login");
  };

  const isFormValid =
    !errors.email && !errors.password && formData.email && formData.password;

  return (
    <div className="h-screen w-screen overflow-hidden grid grid-cols-1 lg:grid-cols-2">
      {/* Left Side - Dark Hero */}
      <div className="relative h-full bg-gradient-to-b from-[#0a0b14] via-[#0d1020] via-30% to-[#2d1b4e] overflow-hidden">
        {/* Content */}
        <div className="absolute top-12 left-8 lg:top-16 lg:left-16 max-w-xl z-10">
          <h1 className="text-4xl lg:text-5xl font-bold text-white mb-3 leading-tight">
            Welcome back
          </h1>
          <p className="text-base text-gray-400 mb-4">
            Sign in to continue building amazing things with Opsilia.
          </p>
        </div>

        {/* Mascots - Three mascots with better spacing */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative w-full max-w-2xl px-8">
            {/* Mascot 1 - Top center-right */}
            <div className="relative left-24 lg:left-40 group cursor-pointer w-48 lg:w-64 pointer-events-auto">
              <div className="absolute inset-0 bg-primary-500/0 group-hover:bg-primary-500/15 rounded-full blur-2xl transition-all duration-200" />
              <img
                src="/images/auth/mascot-1.png"
                alt="Opsilia Mascot"
                className="relative w-full h-auto object-contain transition-transform duration-150 
                  group-hover:translate-y-[-2px]"
              />
            </div>

            {/* Mascot 3 - Bottom left, scaled up 5% */}
            <div className="absolute top-28 lg:top-36 -left-4 lg:left-0 group cursor-pointer w-[50.4vw] max-w-[252px] lg:w-[294px] pointer-events-auto">
              <div className="absolute inset-0 bg-emerald-500/0 group-hover:bg-emerald-500/15 rounded-full blur-2xl transition-all duration-200" />
              <img
                src="/images/auth/mascot-3.png"
                alt="Opsilia Mascot"
                className="relative w-full h-auto object-contain transition-transform duration-150 
                  group-hover:translate-y-[-2px]"
              />
            </div>

            {/* Mascot 2 - Bottom right */}
            <div className="absolute top-32 lg:top-40 left-56 lg:left-80 group cursor-pointer w-48 lg:w-64 pointer-events-auto">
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

      {/* Right Side - Form */}
      <div className="h-full bg-white flex items-center justify-center p-8 lg:p-12 overflow-y-auto">
        <div className="w-full max-w-lg">
          {/* Header */}
          <div className="mb-10">
            <p className="text-sm text-gray-500 mb-3">
              Don&apos;t have an account?{" "}
              <Link
                href="/signup"
                className="text-blue-500 hover:text-blue-600 font-medium"
              >
                Sign up →
              </Link>
            </p>
            <h2 className="text-3xl font-bold text-gray-900">
              Sign in to Opsilia
            </h2>
          </div>

          {/* Login Card */}
          <Card className="mb-8 border-2 border-gray-200 bg-white">
            <CardHeader className="pb-5">
              <CardTitle className="text-xl text-gray-900">
                Welcome back
              </CardTitle>
              <CardDescription className="text-sm text-gray-600">
                Enter your credentials to access your account
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* GitHub Login */}
              <Button
                variant="outline"
                className="w-full h-12 bg-[#24292e] hover:bg-[#2f363d] text-white border-[#24292e] text-base transition-all duration-200"
                onClick={handleGitHubLogin}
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

              {/* Divider */}
              <div className="relative my-8">
                <Separator className="bg-gray-200" />
                <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-3 text-sm text-gray-500">
                  or continue with email
                </span>
              </div>

              {/* Email/Password Form */}
              <Form onSubmit={handleLogin}>
                <div className="space-y-4">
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
                      autoFocus
                      autoComplete="email"
                      className={`h-12 bg-white border-gray-300 text-gray-900 text-base transition-all duration-200 ${
                        touched.email && errors.email
                          ? "border-red-500 focus:border-red-500 focus:ring-red-500/20"
                          : ""
                      }`}
                      leftIcon={
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <rect width="20" height="16" x="2" y="4" rx="2" />
                          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                        </svg>
                      }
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
                      autoComplete="current-password"
                      className={`h-12 bg-white border-gray-300 text-gray-900 text-base transition-all duration-200 ${
                        touched.password && errors.password
                          ? "border-red-500 focus:border-red-500 focus:ring-red-500/20"
                          : ""
                      }`}
                      leftIcon={
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <rect
                            width="18"
                            height="11"
                            x="3"
                            y="11"
                            rx="2"
                            ry="2"
                          />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                      }
                    />
                  </FormField>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center space-x-2">
                      <Checkbox id="remember" />
                      <Label
                        htmlFor="remember"
                        className="text-sm font-normal cursor-pointer text-gray-700"
                      >
                        Remember me
                      </Label>
                    </div>
                    <Link
                      href="/forgot-password"
                      className="text-sm text-blue-500 hover:text-blue-600"
                    >
                      Forgot password?
                    </Link>
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-12 bg-blue-500 hover:bg-blue-600 text-white text-base mt-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    loading={isSubmitting}
                    disabled={!isFormValid || isSubmitting}
                  >
                    {isSubmitting ? "Signing in..." : "Sign in"}
                  </Button>
                </div>
              </Form>
            </CardContent>
          </Card>

          {/* Terms */}
          <p className="text-xs text-center text-gray-500 leading-relaxed">
            By signing in, you agree to our{" "}
            <Link href="/terms" className="text-blue-500 hover:underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-blue-500 hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
