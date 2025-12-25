"use client";

import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/auth-context";
import { Button, Input, Label } from "@repo/ui";
import { useProfileSettings } from "@/hooks/use-profile-settings";
import { ProfilePictureEditor } from "@/components/settings/profile-picture-editor";
import { storageApi } from "@/lib/api/storage";
import { profileApi } from "@/lib/api/profile";
import { useToast } from "@repo/ui";
import { useUnsavedChanges } from "@/contexts/unsaved-changes-context";
import type { User } from "@repo/types";

// ExtendedUser interface removed - not used

// Helper function to map enum values to display text
const getJobSeekingStatusDisplay = (value: string | undefined): string => {
  if (!value) return "";
  const mapping: Record<string, string> = {
    OPEN_TO_WORK: "Open to work",
    ACTIVELY_LOOKING: "Actively looking",
    WORKING_SOMEWHERE: "Working somewhere",
  };
  return mapping[value] || value;
};

export default function PublicProfileSettingsPage() {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();
  const { setHasUnsavedChanges } = useUnsavedChanges();
  const {
    formData,
    setFormData,
    hasPublicProfileChanges,
    hasDeveloperProfileChanges,
    handleSave,
    handleCancel,
    isSaving,
    markResumeUploaded,
  } = useProfileSettings(user);

  const [isUploadingResume, setIsUploadingResume] = useState(false);
  const isMountedRef = useRef(true);

  // Track component mount status
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Update unsaved changes context
  useEffect(() => {
    setHasUnsavedChanges(hasPublicProfileChanges || hasDeveloperProfileChanges);
  }, [
    hasPublicProfileChanges,
    hasDeveloperProfileChanges,
    setHasUnsavedChanges,
  ]);

  // Listen for save event from navigation warning
  useEffect(() => {
    const handleSaveEvent = async () => {
      try {
        // Save both profiles if they have changes, but suppress individual toasts
        const saves: Promise<void>[] = [];

        if (hasPublicProfileChanges) {
          saves.push(handleSave("public", true)); // Suppress toast
        }
        if (hasDeveloperProfileChanges) {
          saves.push(handleSave("developer", true)); // Suppress toast
        }

        // Wait for all saves to complete
        if (saves.length > 0) {
          await Promise.all(saves);
          // Show a single success message
          toast({
            title: "Changes saved",
            description: "Your changes have been saved successfully.",
          });
        }

        // Dispatch completion event so navigation can proceed
        window.dispatchEvent(new CustomEvent("save-unsaved-changes-complete"));
      } catch (error) {
        console.error("Error saving changes:", error);
        toast({
          title: "Error",
          description: "Failed to save changes. Please try again.",
          variant: "error",
        });
        // Still dispatch completion event even on error so UI doesn't hang
        window.dispatchEvent(new CustomEvent("save-unsaved-changes-complete"));
      }
    };

    const handleDiscardEvent = () => {
      // Reset both profiles to discard unsaved changes
      if (hasPublicProfileChanges) {
        handleCancel("public");
      }
      if (hasDeveloperProfileChanges) {
        handleCancel("developer");
      }
    };

    window.addEventListener("save-unsaved-changes", handleSaveEvent);
    window.addEventListener("discard-unsaved-changes", handleDiscardEvent);
    return () => {
      window.removeEventListener("save-unsaved-changes", handleSaveEvent);
      window.removeEventListener("discard-unsaved-changes", handleDiscardEvent);
    };
  }, [
    hasPublicProfileChanges,
    hasDeveloperProfileChanges,
    handleSave,
    handleCancel,
    toast,
  ]);

  const handlePronounsChange = (value: string) => {
    if (value === "custom") {
      setFormData({ ...formData, pronouns: "custom" });
    } else {
      setFormData({ ...formData, pronouns: value, customPronouns: "" });
    }
  };

  const handleCustomPronounsChange = (value: string) => {
    // Only allow letters, spaces, and "/"
    const sanitized = value.replace(/[^a-zA-Z/\s]/g, "");
    // Limit to 12 characters
    const limited = sanitized.slice(0, 12);
    setFormData({ ...formData, customPronouns: limited });
  };

  const handleSocialAccountChange = (
    field: "twitter" | "linkedin" | "social3" | "social4",
    value: string,
  ) => {
    // Limit to 50 characters for social links
    const limitedValue = value.slice(0, 50);
    // On change, just store exactly what the user typed
    setFormData({
      ...formData,
      socialAccounts: {
        ...formData.socialAccounts,
        [field]: limitedValue,
      },
    });
  };

  const normalizeSocialAccountOnBlur = (
    field: "twitter" | "linkedin" | "social3" | "social4",
  ) => {
    const current = formData.socialAccounts[field];
    if (!current || current.trim() === "") return;

    const trimmedValue = current.trim();
    if (
      trimmedValue.startsWith("http://") ||
      trimmedValue.startsWith("https://")
    ) {
      // Already has protocol, keep as is (just trimmed)
      if (trimmedValue === current) return;
      setFormData({
        ...formData,
        socialAccounts: {
          ...formData.socialAccounts,
          [field]: trimmedValue,
        },
      });
    } else {
      // Add https:// prefix only on blur
      setFormData({
        ...formData,
        socialAccounts: {
          ...formData.socialAccounts,
          [field]: `https://${trimmedValue}`,
        },
      });
    }
  };

  if (!user) {
    return null;
  }

  return (
    <div className="space-y-6 w-full">
      <header className="pb-3 border-b border-border">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-1 break-words">
            Public profile
          </h2>
          <p className="text-muted-foreground text-xs sm:text-sm break-words">
            Manage how your profile appears publicly across Opsilia.
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        {/* Left: form fields */}
        <form
          className="space-y-4 flex-1 min-w-0 order-2 lg:order-1"
          onSubmit={(e) => {
            e.preventDefault();
            handleSave("public");
          }}
        >
          {/* Name */}
          <div className="space-y-2">
            <Label
              htmlFor="name"
              className="text-sm text-foreground block mb-1"
            >
              Name
            </Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value.slice(0, 30) })
              }
              maxLength={30}
              className="w-full max-w-md bg-muted/50 dark:bg-gray-800/50 border-border text-foreground focus-visible:ring-[#00AA00]"
              placeholder="Your full name"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Your name may appear on your public profile and across Opsilia.
            </p>
          </div>

          {/* Public email - Medium width */}
          <div className="space-y-2">
            <Label
              htmlFor="email"
              className="text-sm text-foreground block mb-1"
            >
              Public email
            </Label>
            <Input
              id="email"
              value={user?.email || ""}
              disabled
              className="w-full max-w-sm bg-muted/50 dark:bg-gray-800/50 border-border text-muted-foreground focus-visible:ring-[#00AA00]"
            />
            <p className="text-xs text-muted-foreground">
              You can manage verified email addresses in your{" "}
              <a
                href="/dashboard/developer/settings/account"
                className="text-blue-400 hover:underline"
              >
                email settings
              </a>
              .
            </p>
          </div>

          {/* Bio - Medium width textarea */}
          <div className="space-y-2">
            <Label htmlFor="bio" className="text-sm text-foreground block mb-1">
              Bio
            </Label>
            <div className="relative w-full max-w-md">
              <textarea
                id="bio"
                value={formData.bio}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    bio: e.target.value.slice(0, 150),
                  })
                }
                maxLength={150}
                className="w-full rounded-md border border-border bg-muted/50 dark:bg-gray-800/50 px-3 py-2 pr-12 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#00AA00] focus:border-transparent resize-y"
                rows={3}
                placeholder="Tell us about yourself..."
              />
              {formData.bio.length > 0 && (
                <span className="absolute bottom-2 right-2 text-xs text-muted-foreground pointer-events-none">
                  {formData.bio.length}/150
                </span>
              )}
            </div>
          </div>

          {/* Pronouns - Narrower width dropdown */}
          <div className="space-y-2">
            <Label
              htmlFor="pronouns"
              className="text-sm text-foreground block mb-1"
            >
              Pronouns
            </Label>
            <div className="max-w-xs space-y-2">
              <div className="relative">
                <select
                  id="pronouns"
                  value={formData.pronouns}
                  onChange={(e) => handlePronounsChange(e.target.value)}
                  className="w-full rounded-md border border-border bg-muted/50 dark:bg-gray-800/50 px-3 py-2 pr-8 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#00AA00] focus:border-transparent appearance-none cursor-pointer [&>option]:bg-background [&>option]:text-foreground dark:[&>option]:bg-gray-800 dark:[&>option]:text-white"
                >
                  <option value="">Don&apos;t specify</option>
                  <option value="he/him">he/him</option>
                  <option value="she/her">she/her</option>
                  <option value="they/them">they/them</option>
                  <option value="custom">Custom</option>
                </select>
                <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                  <svg
                    className="w-4 h-4 text-muted-foreground"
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
              </div>
              {formData.pronouns === "custom" && (
                <Input
                  id="customPronouns"
                  value={formData.customPronouns}
                  onChange={(e) => handleCustomPronounsChange(e.target.value)}
                  className="w-full bg-muted/50 dark:bg-gray-800/50 border-border text-foreground focus-visible:ring-[#00AA00]"
                  placeholder="e.g., xe/xem"
                  maxLength={12}
                />
              )}
            </div>
          </div>

          {/* Social Links */}
          <div className="space-y-2">
            <Label className="text-sm text-foreground block mb-1">
              Social Links
            </Label>
            <div className="space-y-2 w-full md:max-w-2xl">
              {/* Twitter/X */}
              <div className="flex items-center gap-2">
                <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center">
                  <svg
                    className="w-5 h-5 text-muted-foreground"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </div>
                <Input
                  id="twitter"
                  value={formData.socialAccounts.twitter}
                  onChange={(e) =>
                    handleSocialAccountChange("twitter", e.target.value)
                  }
                  onBlur={() => normalizeSocialAccountOnBlur("twitter")}
                  maxLength={50}
                  className="flex-1 bg-muted/50 dark:bg-gray-800/50 border-border text-foreground focus-visible:ring-[#00AA00]"
                  placeholder="https://x.com/username"
                />
              </div>

              {/* LinkedIn */}
              <div className="flex items-center gap-2">
                <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center bg-blue-600 rounded">
                  <svg
                    className="w-5 h-5 text-white"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                  </svg>
                </div>
                <Input
                  id="linkedin"
                  value={formData.socialAccounts.linkedin}
                  onChange={(e) =>
                    handleSocialAccountChange("linkedin", e.target.value)
                  }
                  onBlur={() => normalizeSocialAccountOnBlur("linkedin")}
                  maxLength={50}
                  className="flex-1 bg-muted/50 dark:bg-gray-800/50 border-border text-foreground focus-visible:ring-[#00AA00]"
                  placeholder="https://www.linkedin.com/in/username"
                />
              </div>

              {/* Social Profile 3 */}
              <div className="flex items-center gap-2">
                <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center">
                  <svg
                    className="w-5 h-5 text-muted-foreground"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                    />
                  </svg>
                </div>
                <Input
                  id="social3"
                  value={formData.socialAccounts.social3}
                  onChange={(e) =>
                    handleSocialAccountChange("social3", e.target.value)
                  }
                  onBlur={() => normalizeSocialAccountOnBlur("social3")}
                  maxLength={50}
                  className="flex-1 bg-muted/50 dark:bg-gray-800/50 border-border text-foreground focus-visible:ring-[#00AA00]"
                  placeholder="Link to social profile 3"
                />
              </div>

              {/* Social Profile 4 */}
              <div className="flex items-center gap-2">
                <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center">
                  <svg
                    className="w-5 h-5 text-muted-foreground"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                    />
                  </svg>
                </div>
                <Input
                  id="social4"
                  value={formData.socialAccounts.social4}
                  onChange={(e) =>
                    handleSocialAccountChange("social4", e.target.value)
                  }
                  onBlur={() => normalizeSocialAccountOnBlur("social4")}
                  maxLength={50}
                  className="flex-1 bg-muted/50 dark:bg-gray-800/50 border-border text-foreground focus-visible:ring-[#00AA00]"
                  placeholder="Link to social profile 4"
                />
              </div>
            </div>
          </div>

          {/* Location - Medium width */}
          <div className="space-y-2">
            <Label
              htmlFor="location"
              className="text-sm text-foreground block mb-1"
            >
              Location
            </Label>
            <Input
              id="location"
              value={formData.location}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  location: e.target.value.slice(0, 30),
                })
              }
              maxLength={30}
              className="w-full max-w-md bg-muted/50 dark:bg-gray-800/50 border-border text-foreground focus-visible:ring-[#00AA00]"
              placeholder="City, Country"
            />
          </div>

          {hasPublicProfileChanges && (
            <div className="pt-2 flex gap-3">
              <Button
                type="submit"
                disabled={isSaving}
                className="px-4 bg-[#00AA00] text-foreground hover:bg-[#00CC00] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? "Saving..." : "Save changes"}
              </Button>
              <Button
                type="button"
                onClick={() => handleCancel("public")}
                disabled={isSaving}
                variant="outline"
                className="text-foreground border-border hover:bg-white hover:text-black disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </Button>
            </div>
          )}
        </form>

        <ProfilePictureEditor user={user} />
      </div>

      {/* Developer Profile Section */}
      <header className="pt-6 mt-6 pb-3 border-b border-border">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-1 break-words">
            Developer profile
          </h2>
          <p className="text-muted-foreground text-xs sm:text-sm break-words">
            Manage your professional developer information.
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        <div className="flex-1 min-w-0 space-y-4">
          {/* Professional Title */}
          <div className="space-y-2">
            <Label
              htmlFor="title"
              className="text-sm text-foreground block mb-1"
            >
              Professional title
            </Label>
            <Input
              id="title"
              placeholder="e.g., Senior Software Engineer, Full Stack Developer"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value.slice(0, 50) })
              }
              maxLength={50}
              className="max-w-md bg-muted/50 dark:bg-gray-800/50 text-foreground border-border focus-visible:ring-[#00AA00]"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Your desired title that will appear on your profile.
            </p>
          </div>

          {/* Resume Upload */}
          <div className="space-y-2">
            <Label className="text-sm text-foreground block mb-1">
              Upload your resume
            </Label>
            <div className="max-w-md">
              {formData.resumeUrl ? (
                <div className="flex items-center gap-3 p-3 rounded-md border border-border bg-muted/30 dark:bg-gray-800/30">
                  <svg
                    className="w-5 h-5 text-muted-foreground flex-shrink-0"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                    />
                  </svg>
                  <span className="flex-1 text-sm text-foreground truncate">
                    Resume uploaded
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        // Open the permanent public URL directly
                        window.open(
                          formData.resumeUrl,
                          "_blank",
                          "noopener,noreferrer",
                        );
                      }}
                      className="h-8 px-3 text-xs border-border bg-muted/50 hover:bg-muted"
                    >
                      View
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setFormData({ ...formData, resumeUrl: "" });
                      }}
                      className="h-8 px-3 text-xs border-border bg-muted/50 hover:bg-muted"
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    id="resume"
                    accept=".pdf,.doc,.docx"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;

                      // Validate file size (5MB)
                      if (file.size > 5 * 1024 * 1024) {
                        toast({
                          title: "File too large",
                          description: "Resume must be 5MB or smaller.",
                          variant: "error",
                        });
                        return;
                      }

                      setIsUploadingResume(true);
                      try {
                        const response = await storageApi.uploadDocument(
                          file,
                          "resumes",
                        );
                        const resumeUrl = response?.url;

                        if (!resumeUrl) {
                          throw new Error("Upload response missing URL");
                        }

                        // Mark that we just uploaded a resume to prevent useEffect from overwriting
                        markResumeUploaded();

                        // Update formData immediately
                        setFormData((prev) => ({
                          ...prev,
                          resumeUrl: resumeUrl,
                        }));

                        // Auto-save the resume URL to the database
                        try {
                          await profileApi.updateProfile({
                            resumeUrl: resumeUrl,
                          });

                          // Update user context after successful save
                          if (user) {
                            updateUser({
                              developerProfile: {
                                ...(user as any)?.developerProfile,
                                resume: resumeUrl,
                              },
                            } as any);
                          }

                          toast({
                            title: "Resume uploaded",
                            description:
                              "Your resume has been uploaded and saved successfully.",
                          });
                        } catch (saveError) {
                          console.error(
                            "Failed to save resume URL:",
                            saveError,
                          );
                          // Still update the UI even if save fails
                          if (user) {
                            updateUser({
                              developerProfile: {
                                ...(user as any)?.developerProfile,
                                resume: resumeUrl,
                              },
                            } as any);
                          }
                          toast({
                            title: "Resume uploaded",
                            description:
                              "Your resume has been uploaded. Please save your profile to persist the change.",
                            variant: "warning",
                          });
                        }
                      } catch (error: unknown) {
                        console.error("Resume upload error:", error);
                        if (isMountedRef.current) {
                          const axiosError = error as {
                            response?: { data?: { message?: string } };
                            message?: string;
                          };
                          const errorMessage =
                            axiosError?.response?.data?.message ||
                            axiosError?.message ||
                            "Failed to upload resume. Please try again.";
                          toast({
                            title: "Upload failed",
                            description: errorMessage,
                            variant: "error",
                          });
                        }
                      } finally {
                        // Always reset uploading state, even if component unmounted
                        setIsUploadingResume(false);
                        // Reset file input
                        if (e.target) {
                          e.target.value = "";
                        }
                      }
                    }}
                    disabled={isUploadingResume}
                    className="hidden"
                  />
                  <label
                    htmlFor="resume"
                    className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-border bg-muted/50 dark:bg-gray-800/50 text-sm text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00AA00] focus-visible:ring-offset-2 ${
                      isUploadingResume
                        ? "opacity-50 cursor-not-allowed"
                        : "cursor-pointer"
                    }`}
                  >
                    {isUploadingResume ? (
                      <>
                        <svg
                          className="animate-spin h-4 w-4"
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          ></circle>
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          ></path>
                        </svg>
                        Uploading...
                      </>
                    ) : (
                      <>
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                          />
                        </svg>
                        Choose file
                      </>
                    )}
                  </label>
                  <span className="text-sm text-muted-foreground">
                    PDF, DOC, or DOCX (Max 5MB)
                  </span>
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Upload your resume to help employers learn more about your
              background.
            </p>
          </div>

          {/* Job Seeking Status */}
          <div className="space-y-2">
            <Label className="text-sm text-foreground block mb-1">
              Job seeking status
            </Label>
            <div className="relative max-w-md">
              <select
                value={formData.jobSeekingStatus || ""}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    jobSeekingStatus: e.target.value || "",
                  })
                }
                className="w-full rounded-md border border-border bg-muted/50 dark:bg-gray-800/50 px-3 py-2 pr-8 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-[#00AA00] focus:border-transparent appearance-none cursor-pointer [&>option]:bg-background [&>option]:text-foreground dark:[&>option]:bg-gray-800 dark:[&>option]:text-white"
              >
                <option value="">Don&apos;t specify</option>
                <option value="OPEN_TO_WORK">Open to work</option>
                <option value="ACTIVELY_LOOKING">Actively looking</option>
                <option value="WORKING_SOMEWHERE">Working somewhere</option>
              </select>
              <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                <svg
                  className="w-4 h-4 text-muted-foreground"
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
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Update your current employment status and job search activity.
            </p>
          </div>

          {hasDeveloperProfileChanges && (
            <div className="pt-2 flex gap-3">
              <Button
                type="button"
                onClick={() => handleSave("developer")}
                disabled={isSaving}
                className="px-4 bg-[#00AA00] text-foreground hover:bg-[#00CC00] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? "Saving..." : "Save changes"}
              </Button>
              <Button
                type="button"
                onClick={() => handleCancel("developer")}
                disabled={isSaving}
                variant="outline"
                className="text-foreground border-border hover:bg-white hover:text-black disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
