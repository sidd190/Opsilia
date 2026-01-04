import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@repo/types";
import { profileApi } from "@/lib/api/profile";
import { storageApi } from "@/lib/api/storage";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@repo/ui";

interface ExtendedUser extends User {
  twitter?: string;
  linkedin?: string;
  social3?: string;
  social4?: string;
  pronouns?: string;
  avatar?: string;
}

interface PublicProfileFormData {
  name: string;
  bio: string;
  location: string;
  socialAccounts: {
    twitter: string;
    linkedin: string;
    social3: string;
    social4: string;
  };
  pronouns: string;
  customPronouns: string;
  // Developer profile fields
  title: string;
  jobSeekingStatus: string;
  resumeUrl: string;
}

export function useProfileSettings(user: User | null) {
  const { refreshUser, updateUser } = useAuth();
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const justSavedRef = useRef(false);
  const justUploadedResumeRef = useRef(false);

  // Get developer profile data (would come from API in real implementation)
  const developerProfile = (user as any)?.developerProfile;

  const [formData, setFormData] = useState<PublicProfileFormData>({
    name: (user?.name ?? "") || "",
    bio: (user?.bio ?? "") || "",
    location: (user?.location ?? "") || "",
    socialAccounts: {
      twitter: ((user as ExtendedUser)?.twitter ?? "") || "",
      linkedin: ((user as ExtendedUser)?.linkedin ?? "") || "",
      social3: ((user as ExtendedUser)?.social3 ?? "") || "",
      social4: ((user as ExtendedUser)?.social4 ?? "") || "",
    },
    pronouns: ((user as ExtendedUser)?.pronouns ?? "") || "",
    customPronouns: "",
    // Developer profile fields
    title: (developerProfile?.title ?? "") || "",
    jobSeekingStatus: ((developerProfile as any)?.jobSeekingStatus ?? "") || "",
    resumeUrl: (developerProfile as any)?.resume || "",
  });

  // Sync form data when user loads (but skip if we just saved or just uploaded resume)
  useEffect(() => {
    // Skip syncing if we just saved (to prevent overwriting saved data)
    if (justSavedRef.current) {
      justSavedRef.current = false;
      return;
    }

    // Skip syncing if we just uploaded a resume (to prevent overwriting uploaded resume URL)
    if (justUploadedResumeRef.current) {
      justUploadedResumeRef.current = false;
      return;
    }

    if (user) {
      const extendedUser = user as ExtendedUser;
      const userPronouns = extendedUser.pronouns || "";
      const isCustom =
        userPronouns &&
        !["he/him", "she/her", "they/them"].includes(userPronouns);

      const devProfile = (user as any)?.developerProfile || {};
      setFormData({
        name: (user.name ?? "") || "",
        bio: (user.bio ?? "") || "",
        location: (user.location ?? "") || "",
        socialAccounts: {
          twitter: (extendedUser.twitter ?? "") || "",
          linkedin: (extendedUser.linkedin ?? "") || "",
          social3: (extendedUser.social3 ?? "") || "",
          social4: (extendedUser.social4 ?? "") || "",
        },
        pronouns: isCustom ? "custom" : (userPronouns ?? "") || "",
        customPronouns: isCustom ? (userPronouns ?? "") : "",
        // Developer profile fields
        title: (devProfile.title ?? "") || "",
        jobSeekingStatus: (devProfile.jobSeekingStatus ?? "") || "",
        resumeUrl: (devProfile.resume ?? "") || "",
      });
    }
  }, [user]);

  // Get the actual pronouns value (use customPronouns if custom is selected)
  const actualPronouns = useMemo(
    () =>
      formData.pronouns === "custom"
        ? formData.customPronouns
        : formData.pronouns,
    [formData.pronouns, formData.customPronouns],
  );

  // Check if public profile section has been modified
  const hasPublicProfileChanges = useMemo(() => {
    if (!user) return false;
    const extendedUser = user as ExtendedUser;
    const originalPronouns = extendedUser?.pronouns || "";
    const originalSocialAccounts = {
      twitter: extendedUser?.twitter || "",
      linkedin: extendedUser?.linkedin || "",
      social3: extendedUser?.social3 || "",
      social4: extendedUser?.social4 || "",
    };

    return (
      formData.name !== (user?.name || "") ||
      formData.bio !== (user?.bio || "") ||
      formData.location !== (user?.location || "") ||
      JSON.stringify(formData.socialAccounts) !==
        JSON.stringify(originalSocialAccounts) ||
      actualPronouns !== originalPronouns
    );
  }, [formData, user, actualPronouns]);

  // Check if developer profile section has been modified
  const hasDeveloperProfileChanges = useMemo(() => {
    if (!user) return false;
    const devProfile = (user as any)?.developerProfile || {};

    return (
      formData.title !== (devProfile.title || "") ||
      formData.jobSeekingStatus !== (devProfile.jobSeekingStatus || "") ||
      formData.resumeUrl !== ((devProfile.resume ?? "") || "")
    );
  }, [formData, user]);

  // Helper function to reset public profile form data to original values
  const resetPublicProfileForm = () => {
    if (!user) return;
    const extendedUser = user as ExtendedUser;
    const userPronouns = extendedUser?.pronouns || "";
    const isCustom =
      userPronouns &&
      !["he/him", "she/her", "they/them"].includes(userPronouns);

    // Only reset public profile fields, preserve developer profile fields from current formData
    setFormData((prev) => ({
      ...prev,
      name: (user?.name ?? "") || "",
      bio: (user?.bio ?? "") || "",
      location: (user?.location ?? "") || "",
      socialAccounts: {
        twitter: (extendedUser.twitter ?? "") || "",
        linkedin: (extendedUser.linkedin ?? "") || "",
        social3: (extendedUser.social3 ?? "") || "",
        social4: (extendedUser.social4 ?? "") || "",
      },
      pronouns: isCustom ? "custom" : (userPronouns ?? "") || "",
      customPronouns: isCustom ? (userPronouns ?? "") || "" : "",
    }));
  };

  // Shared save handler
  const handleSave = async (
    section: "public" | "developer",
    suppressToast = false,
    selectedResumeFile?: File | null,
  ) => {
    if (!user || isSaving) return;

    // Store previous state for rollback
    const previousFormData = { ...formData };
    const previousUser = { ...user };

    setIsSaving(true);

    try {
      if (section === "public") {
        // Prepare public profile data
        const saveData = {
          name: formData.name,
          bio: formData.bio,
          location: formData.location,
          twitter: formData.socialAccounts.twitter || undefined,
          linkedin: formData.socialAccounts.linkedin || undefined,
          social3: formData.socialAccounts.social3 || undefined,
          social4: formData.socialAccounts.social4 || undefined,
          pronouns: actualPronouns || undefined,
        };

        // 1. Optimistic update - update UI immediately
        const optimisticUserData = {
          ...user,
          name: formData.name,
          bio: formData.bio,
          location: formData.location,
          twitter: formData.socialAccounts.twitter || undefined,
          linkedin: formData.socialAccounts.linkedin || undefined,
          social3: formData.socialAccounts.social3 || undefined,
          social4: formData.socialAccounts.social4 || undefined,
          pronouns: actualPronouns || undefined,
        } as ExtendedUser;

        updateUser(optimisticUserData);
        localStorage.setItem("user", JSON.stringify(optimisticUserData));

        // 2. Sync with server in background
        await profileApi.updateProfile(saveData);
        if (!suppressToast) {
          toast({
            title: "Profile updated",
            description: "Your public profile has been saved successfully.",
          });
        }
      } else if (section === "developer") {
        let resumeUrl = formData.resumeUrl || "";

        // If a new file is selected, upload it first
        if (selectedResumeFile) {
          try {
            const response = await storageApi.uploadDocument(
              selectedResumeFile,
              "resumes",
            );
            resumeUrl = response?.url || "";

            if (!resumeUrl) {
              throw new Error("Upload response missing URL");
            }
          } catch (error) {
            console.error("Failed to upload resume:", error);
            toast({
              title: "Upload failed",
              description: "Failed to upload resume. Please try again.",
              variant: "error",
            });
            throw error; // Don't proceed with save if upload fails
          }
        }

        // 1. Optimistic update - update UI immediately
        const devProfile = (user as any)?.developerProfile || {};
        const optimisticUserData = {
          ...user,
          developerProfile: {
            ...devProfile,
            title: formData.title || null,
            jobSeekingStatus: formData.jobSeekingStatus || null,
            resume: resumeUrl || null,
          },
        } as any;

        updateUser(optimisticUserData);
        localStorage.setItem("user", JSON.stringify(optimisticUserData));

        // Update formData optimistically
        setFormData((prev) => ({
          ...prev,
          title: formData.title,
          jobSeekingStatus: formData.jobSeekingStatus,
          resumeUrl: resumeUrl,
        }));

        // 2. Sync with server in background
        // Note: Old file deletion is now handled by backend queue, so we don't need to do it here
        const saveData = {
          title: formData.title || undefined,
          jobSeekingStatus: formData.jobSeekingStatus || undefined,
          resumeUrl: resumeUrl || undefined,
        };

        const updatedProfile = await profileApi.updateProfile(saveData);
        if (!suppressToast) {
          toast({
            title: "Profile updated",
            description: "Your developer profile has been saved successfully.",
          });
        }

        // Mark that we just saved to prevent useEffect from overwriting
        justSavedRef.current = true;

        // Update formData with saved values (this should match what's in the database now)
        setFormData((prev) => ({
          ...prev,
          // Keep the developer profile fields as they were saved
          title: formData.title,
          jobSeekingStatus: formData.jobSeekingStatus,
          resumeUrl: resumeUrl, // Use the uploaded URL
        }));

        // Update user state with the saved data to prevent "Save changes" from appearing again
        if (updatedProfile?.user) {
          const extendedUser = updatedProfile.user as ExtendedUser;
          const updatedUserData = {
            ...user,
            ...updatedProfile.user,
            twitter: extendedUser.twitter,
            linkedin: extendedUser.linkedin,
            social3: extendedUser.social3,
            social4: extendedUser.social4,
            pronouns: extendedUser.pronouns,
            developerProfile: {
              ...(user as any)?.developerProfile,
              // Update developer profile with saved data
              title: formData.title || null,
              jobSeekingStatus: formData.jobSeekingStatus || null,
              resume: resumeUrl || null,
            },
          };

          updateUser(updatedUserData);
          localStorage.setItem("user", JSON.stringify(updatedUserData));
        }

        setIsSaving(false);
        return; // Exit early since we've handled the update
      }

      // For public profile, fetch the full profile to get all saved data
      const updatedProfile = await profileApi.getMyProfile();

      // Update user state with complete profile data
      if (updatedProfile?.user) {
        const extendedUser = updatedProfile.user as ExtendedUser;
        const userPronouns = extendedUser.pronouns || "";
        const isCustom =
          userPronouns &&
          !["he/him", "she/her", "they/them"].includes(userPronouns);

        // Mark that we just saved to prevent useEffect from overwriting
        justSavedRef.current = true;

        // Update form data directly from the response to ensure immediate UI update
        // Only update the fields that were saved, preserve others
        if (section === "public") {
          setFormData((prev) => ({
            ...prev,
            name: (updatedProfile.user.name ?? "") || "",
            bio: (updatedProfile.user.bio ?? "") || "",
            location: (updatedProfile.user.location ?? "") || "",
            socialAccounts: {
              twitter: (extendedUser.twitter ?? "") || "",
              linkedin: (extendedUser.linkedin ?? "") || "",
              social3: (extendedUser.social3 ?? "") || "",
              social4: (extendedUser.social4 ?? "") || "",
            },
            pronouns: isCustom ? "custom" : (userPronouns ?? "") || "",
            customPronouns: isCustom ? (userPronouns ?? "") || "" : "",
            title: prev.title,
            jobSeekingStatus: prev.jobSeekingStatus,
            resumeUrl: prev.resumeUrl,
          }));
        }

        // Update user state with complete profile data
        // Merge with existing user to preserve any fields not in profile response
        const updatedUserData = {
          ...user,
          ...updatedProfile.user,
          twitter: extendedUser.twitter,
          linkedin: extendedUser.linkedin,
          social3: extendedUser.social3,
          social4: extendedUser.social4,
          pronouns: extendedUser.pronouns,
          developerProfile: {
            ...(developerProfile || {}),
            // Use API response for developer profile (these are saved values)
            // But formData still has unsaved changes which will be preserved above
            title: updatedProfile.title,
            jobSeekingStatus: updatedProfile.jobSeekingStatus,
            resume: updatedProfile.resumeUrl,
          },
        } as any;

        updateUser(updatedUserData);

        // Update localStorage with complete data
        localStorage.setItem("user", JSON.stringify(updatedUserData));
      } else {
        // Fallback to refreshUser if profile fetch fails
        await refreshUser();
      }
    } catch (error: any) {
      console.error("Error saving profile:", error);

      // 4. Rollback on error - restore previous state
      setFormData(previousFormData);
      updateUser(previousUser);
      localStorage.setItem("user", JSON.stringify(previousUser));

      toast({
        title: "Error",
        description:
          error?.response?.data?.message ||
          "Failed to save profile. Please try again.",
        variant: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Helper function to reset developer profile form data to original values
  const resetDeveloperProfileForm = () => {
    if (!user) return;
    const devProfile = (user as any)?.developerProfile || {};

    setFormData((prev) => ({
      ...prev,
      title: (devProfile.title ?? "") || "",
      jobSeekingStatus: (devProfile.jobSeekingStatus ?? "") || "",
      resumeUrl: (devProfile.resume ?? "") || "",
    }));
  };

  // Shared cancel handler
  const handleCancel = (section: "public" | "developer") => {
    if (section === "public") {
      resetPublicProfileForm();
    } else if (section === "developer") {
      resetDeveloperProfileForm();
    }
  };

  // Method to mark that resume was just uploaded (prevents useEffect from overwriting)
  const markResumeUploaded = () => {
    justUploadedResumeRef.current = true;
  };

  return {
    formData,
    setFormData,
    actualPronouns,
    hasPublicProfileChanges,
    hasDeveloperProfileChanges,
    handleSave,
    handleCancel,
    isSaving,
    markResumeUploaded,
  };
}
