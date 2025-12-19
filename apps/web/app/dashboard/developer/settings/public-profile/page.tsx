"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { Button, Input, Label } from "@repo/ui";
import type { User } from "@repo/types";

interface ExtendedUser extends User {
  twitter?: string;
  linkedin?: string;
  social3?: string;
  social4?: string;
  pronouns?: string;
  avatar?: string;
}

export default function PublicProfileSettingsPage() {
  const { user } = useAuth();

  const [formData, setFormData] = useState({
    name: user?.name || "",
    bio: user?.bio || "",
    location: user?.location || "",
    socialAccounts: {
      twitter: (user as ExtendedUser)?.twitter || "",
      linkedin: (user as ExtendedUser)?.linkedin || "",
      social3: (user as ExtendedUser)?.social3 || "",
      social4: (user as ExtendedUser)?.social4 || "",
    },
    pronouns: (user as ExtendedUser)?.pronouns || "",
    customPronouns: "",
  });

  // Sync form data when user loads
  useEffect(() => {
    if (user) {
      const extendedUser = user as ExtendedUser;
      const userPronouns = extendedUser.pronouns || "";
      const isCustom =
        userPronouns &&
        !["he/him", "she/her", "they/them"].includes(userPronouns);

      setFormData({
        name: user.name || "",
        bio: user.bio || "",
        location: user.location || "",
        socialAccounts: {
          twitter: extendedUser.twitter || "",
          linkedin: extendedUser.linkedin || "",
          social3: extendedUser.social3 || "",
          social4: extendedUser.social4 || "",
        },
        pronouns: isCustom ? "custom" : userPronouns,
        customPronouns: isCustom ? userPronouns : "",
      });
    }
  }, [user]);

  // Get the actual pronouns value (use customPronouns if custom is selected)
  const actualPronouns =
    formData.pronouns === "custom"
      ? formData.customPronouns
      : formData.pronouns;

  // Check if form has been modified
  const extendedUser = user as ExtendedUser;
  const originalPronouns = extendedUser?.pronouns || "";
  const originalSocialAccounts = {
    twitter: extendedUser?.twitter || "",
    linkedin: extendedUser?.linkedin || "",
    social3: extendedUser?.social3 || "",
    social4: extendedUser?.social4 || "",
  };
  const hasChanges =
    formData.name !== (user?.name || "") ||
    formData.bio !== (user?.bio || "") ||
    formData.location !== (user?.location || "") ||
    JSON.stringify(formData.socialAccounts) !==
      JSON.stringify(originalSocialAccounts) ||
    actualPronouns !== originalPronouns;

  const handleSaveProfile = () => {
    // TODO: Implement profile update API call
    const saveData = {
      ...formData,
      pronouns: actualPronouns,
    };
    console.log("Saving profile:", saveData);
    // After saving, the formData will match user data, so hasChanges will be false
  };

  const handleCancel = () => {
    const extendedUser = user as ExtendedUser;
    const userPronouns = extendedUser?.pronouns || "";
    const isCustom =
      userPronouns &&
      !["he/him", "she/her", "they/them"].includes(userPronouns);

    setFormData({
      name: user?.name || "",
      bio: user?.bio || "",
      location: user?.location || "",
      socialAccounts: {
        twitter: extendedUser.twitter || "",
        linkedin: extendedUser.linkedin || "",
        social3: extendedUser.social3 || "",
        social4: extendedUser.social4 || "",
      },
      pronouns: isCustom ? "custom" : userPronouns,
      customPronouns: isCustom ? userPronouns : "",
    });
  };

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
    // On change, just store exactly what the user typed
    setFormData({
      ...formData,
      socialAccounts: {
        ...formData.socialAccounts,
        [field]: value,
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

  const avatarUrl = (user as ExtendedUser)?.avatar;
  const hasAvatar = !!avatarUrl && avatarUrl.trim().length > 0;
  const avatarInitial =
    user.name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || "U";

  return (
    <div className="space-y-6 w-full">
      <header className="pb-3 border-b border-gray-800">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-white mb-1 break-words">
            Public profile
          </h2>
          <p className="text-gray-400 text-xs sm:text-sm break-words">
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
            handleSaveProfile();
          }}
        >
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="name" className="text-sm text-white block mb-1">
              Name
            </Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              className="w-full max-w-md bg-[#050816] border-gray-700 text-white"
              placeholder="Your full name"
            />
            <p className="text-xs text-gray-500 mt-1">
              Your name may appear on your public profile and across Opsilia.
            </p>
          </div>

          {/* Public email - Medium width */}
          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm text-white block mb-1">
              Public email
            </Label>
            <Input
              id="email"
              value={user.email}
              disabled
              className="w-full max-w-md bg-[#050816] border-gray-700 text-gray-400"
            />
            <p className="text-xs text-gray-500">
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
            <Label htmlFor="bio" className="text-sm text-white block mb-1">
              Bio
            </Label>
            <textarea
              id="bio"
              value={formData.bio}
              onChange={(e) =>
                setFormData({ ...formData, bio: e.target.value })
              }
              className="w-full max-w-md rounded-md border border-gray-700 bg-[#050816] px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent resize-y"
              rows={3}
              placeholder="Tell us about yourself..."
            />
          </div>

          {/* Pronouns - Narrower width dropdown */}
          <div className="space-y-2">
            <Label htmlFor="pronouns" className="text-sm text-white block mb-1">
              Pronouns
            </Label>
            <div className="max-w-xs space-y-2">
              <div className="relative">
                <select
                  id="pronouns"
                  value={formData.pronouns}
                  onChange={(e) => handlePronounsChange(e.target.value)}
                  className="w-full rounded-md border border-gray-700 bg-[#050816] px-3 py-2 pr-8 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent appearance-none cursor-pointer"
                >
                  <option value="">Don&apos;t specify</option>
                  <option value="he/him">he/him</option>
                  <option value="she/her">she/her</option>
                  <option value="they/them">they/them</option>
                  <option value="custom">Custom</option>
                </select>
                <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                  <svg
                    className="w-4 h-4 text-gray-400"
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
                  className="w-full bg-[#050816] border-gray-700 text-white"
                  placeholder="e.g., xe/xem"
                  maxLength={12}
                />
              )}
            </div>
          </div>

          {/* Social Links */}
          <div className="space-y-2">
            <Label className="text-sm text-white block mb-1">
              Social Links
            </Label>
            <div className="space-y-2 w-full md:max-w-2xl">
              {/* Twitter/X */}
              <div className="flex items-center gap-2">
                <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center">
                  <svg
                    className="w-5 h-5 text-gray-400"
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
                  className="flex-1 bg-[#050816] border-gray-700 text-white"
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
                  className="flex-1 bg-[#050816] border-gray-700 text-white"
                  placeholder="https://www.linkedin.com/in/username"
                />
              </div>

              {/* Social Profile 3 */}
              <div className="flex items-center gap-2">
                <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center">
                  <svg
                    className="w-5 h-5 text-gray-400"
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
                  className="flex-1 bg-[#050816] border-gray-700 text-white"
                  placeholder="Link to social profile 3"
                />
              </div>

              {/* Social Profile 4 */}
              <div className="flex items-center gap-2">
                <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center">
                  <svg
                    className="w-5 h-5 text-gray-400"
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
                  className="flex-1 bg-[#050816] border-gray-700 text-white"
                  placeholder="Link to social profile 4"
                />
              </div>
            </div>
          </div>

          {/* Location - Medium width */}
          <div className="space-y-2">
            <Label htmlFor="location" className="text-sm text-white block mb-1">
              Location
            </Label>
            <Input
              id="location"
              value={formData.location}
              onChange={(e) =>
                setFormData({ ...formData, location: e.target.value })
              }
              className="w-full max-w-md bg-[#050816] border-gray-700 text-white"
              placeholder="City, Country"
            />
          </div>

          {hasChanges && (
            <div className="pt-2 flex gap-3">
              <Button type="submit" className="px-4">
                Save changes
              </Button>
              <Button
                type="button"
                onClick={handleCancel}
                variant="outline"
                className="text-white border-gray-600 hover:bg-white hover:text-black"
              >
                Cancel
              </Button>
            </div>
          )}
        </form>

        {/* Profile picture column (right side, like GitHub) */}
        <aside className="mt-8 lg:mt-0 w-full lg:w-64 flex-shrink-0 flex flex-col items-center lg:items-start gap-3 order-1 lg:order-2">
          <div>
            <p className="text-sm font-medium text-white mb-1">
              Profile picture
            </p>
          </div>
          <div className="relative h-32 w-32 sm:h-40 sm:w-40 lg:h-48 lg:w-48">
            <div className="h-full w-full rounded-full border border-gray-700 bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center overflow-hidden">
              {hasAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={user.name || "Profile picture"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-3xl sm:text-4xl lg:text-5xl font-semibold text-white">
                  {avatarInitial}
                </span>
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              className="absolute bottom-0 right-0 h-8 px-4 text-xs text-white border-gray-600 hover:bg-white hover:text-black bg-gray-900 shadow-lg flex items-center gap-1"
            >
              <svg
                className="w-3 h-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                />
              </svg>
              Edit
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}
