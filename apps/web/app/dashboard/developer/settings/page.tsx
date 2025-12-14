"use client";

import { useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useConnectGitHub, useDisconnectGitHub } from "@/lib/hooks/use-github";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Label,
  Separator,
  Badge,
} from "@repo/ui";
import {
  GitHubLogoIcon,
  CheckCircledIcon,
  CrossCircledIcon,
} from "@radix-ui/react-icons";
import { isGitHubConnected as checkGitHubConnection } from "@/lib/utils/github-utils";
import { GITHUB_CONSTANTS } from "@/lib/utils/github-constants";

export default function DeveloperSettingsPage() {
  const { user } = useAuth();
  const connectGitHub = useConnectGitHub();
  const disconnectGitHub = useDisconnectGitHub();

  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || "",
    bio: user?.bio || "",
    location: user?.location || "",
    website: user?.website || "",
  });

  // GitHub connection status
  const isGitHubConnected = checkGitHubConnection(user);
  const isConnecting = connectGitHub.isPending;
  const isDisconnecting = disconnectGitHub.isPending;

  const handleConnectGitHub = () => {
    connectGitHub.mutate();
  };

  const handleDisconnectGitHub = () => {
    if (
      confirm(
        "Are you sure you want to disconnect your GitHub account? This will remove access to your repositories.",
      )
    ) {
      // Show immediate visual feedback before API call
      disconnectGitHub.mutate();
    }
  };

  const handleSaveProfile = () => {
    // TODO: Implement profile update API call
    console.log("Saving profile:", formData);
    setIsEditing(false);
  };

  if (!user) {
    return null;
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Settings</h1>
          <p className="text-gray-400">
            Manage your account settings and GitHub integration
          </p>
        </div>

        {/* GitHub Integration Card */}
        <Card className="bg-gray-900 border-gray-800">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <GitHubLogoIcon className="h-5 w-5" />
              GitHub Integration
              {/* Instant status badge */}
              <Badge
                variant={isGitHubConnected ? "default" : "secondary"}
                className={
                  isGitHubConnected
                    ? "bg-green-500/10 text-green-400"
                    : "bg-red-500/10 text-red-400"
                }
              >
                {isGitHubConnected ? "Connected" : "Not Connected"}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {isGitHubConnected ? (
                  <>
                    <CheckCircledIcon className="h-5 w-5 text-green-500" />
                    <div>
                      <p className="text-white font-medium">Connected</p>
                      <p className="text-gray-400 text-sm">
                        {user?.githubUsername
                          ? `@${user.githubUsername}`
                          : "GitHub account connected"}
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <CrossCircledIcon className="h-5 w-5 text-red-500" />
                    <div>
                      <p className="text-white font-medium">Not Connected</p>
                      <p className="text-gray-400 text-sm">
                        Connect your GitHub account to import repositories
                      </p>
                    </div>
                  </>
                )}
              </div>

              {isGitHubConnected ? (
                <Button
                  onClick={handleDisconnectGitHub}
                  variant="outline"
                  disabled={isDisconnecting}
                  className="text-red-400 border-red-400 hover:bg-red-400 hover:text-white"
                >
                  {isDisconnecting ? "Disconnecting..." : "Disconnect"}
                </Button>
              ) : (
                <Button
                  onClick={handleConnectGitHub}
                  disabled={isConnecting}
                  className={GITHUB_CONSTANTS.BUTTON_CLASSES}
                >
                  <GitHubLogoIcon className="h-4 w-4 mr-2" />
                  {isConnecting ? "Connecting..." : "Connect GitHub"}
                </Button>
              )}
            </div>

            {isGitHubConnected && (
              <div className="bg-gray-800 rounded-lg p-4">
                <h4 className="text-white font-medium mb-2">
                  Connected Features
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div className="flex items-center gap-2 text-sm text-gray-300">
                    <CheckCircledIcon className="h-4 w-4 text-green-500" />
                    Import repositories
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-300">
                    <CheckCircledIcon className="h-4 w-4 text-green-500" />
                    Sync project data
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-300">
                    <CheckCircledIcon className="h-4 w-4 text-green-500" />
                    Display repository stats
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-300">
                    <CheckCircledIcon className="h-4 w-4 text-green-500" />
                    Auto-update project info
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Profile Information Card */}
        <Card className="bg-gray-900 border-gray-800">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-white">Profile Information</CardTitle>
              <Button
                onClick={() => setIsEditing(!isEditing)}
                variant="outline"
                className="text-white border-white hover:bg-white hover:text-black"
              >
                {isEditing ? "Cancel" : "Edit Profile"}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="email" className="text-white">
                  Email
                </Label>
                <Input
                  id="email"
                  value={user.email}
                  disabled
                  className="bg-gray-800 border-gray-700 text-gray-400"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Email cannot be changed
                </p>
              </div>

              <div>
                <Label htmlFor="role" className="text-white">
                  Role
                </Label>
                <div className="mt-2">
                  <Badge
                    variant="secondary"
                    className="bg-blue-500/10 text-blue-400"
                  >
                    {user.role}
                  </Badge>
                </div>
              </div>

              <div>
                <Label htmlFor="name" className="text-white">
                  Full Name
                </Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  disabled={!isEditing}
                  className="bg-gray-800 border-gray-700 text-white"
                  placeholder="Your full name"
                />
              </div>

              <div>
                <Label htmlFor="location" className="text-white">
                  Location
                </Label>
                <Input
                  id="location"
                  value={formData.location}
                  onChange={(e) =>
                    setFormData({ ...formData, location: e.target.value })
                  }
                  disabled={!isEditing}
                  className="bg-gray-800 border-gray-700 text-white"
                  placeholder="City, Country"
                />
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="website" className="text-white">
                  Website
                </Label>
                <Input
                  id="website"
                  value={formData.website}
                  onChange={(e) =>
                    setFormData({ ...formData, website: e.target.value })
                  }
                  disabled={!isEditing}
                  className="bg-gray-800 border-gray-700 text-white"
                  placeholder="https://yourwebsite.com"
                />
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="bio" className="text-white">
                  Bio
                </Label>
                <textarea
                  id="bio"
                  value={formData.bio}
                  onChange={(e) =>
                    setFormData({ ...formData, bio: e.target.value })
                  }
                  disabled={!isEditing}
                  className="w-full mt-1 px-3 py-2 bg-gray-800 border border-gray-700 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
                  rows={3}
                  placeholder="Tell us about yourself..."
                />
              </div>
            </div>

            {isEditing && (
              <>
                <Separator className="bg-gray-700" />
                <div className="flex gap-2">
                  <Button onClick={handleSaveProfile} className="flex-1">
                    Save Changes
                  </Button>
                  <Button
                    onClick={() => setIsEditing(false)}
                    variant="outline"
                    className="text-white border-white hover:bg-white hover:text-black"
                  >
                    Cancel
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Account Settings Card */}
        <Card className="bg-gray-900 border-gray-800">
          <CardHeader>
            <CardTitle className="text-white">Account Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-white font-medium">Email Verification</p>
                <p className="text-gray-400 text-sm">
                  {user.emailVerified
                    ? "Your email is verified"
                    : "Please verify your email address"}
                </p>
              </div>
              <Badge variant={user.emailVerified ? "default" : "secondary"}>
                {user.emailVerified ? "Verified" : "Unverified"}
              </Badge>
            </div>

            <Separator className="bg-gray-700" />

            <div className="flex items-center justify-between">
              <div>
                <p className="text-white font-medium">Account Status</p>
                <p className="text-gray-400 text-sm">
                  Your account is {user.isActive ? "active" : "inactive"}
                </p>
              </div>
              <Badge variant={user.isActive ? "default" : "secondary"}>
                {user.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>

            <Separator className="bg-gray-700" />

            <div>
              <p className="text-white font-medium mb-2">Account Created</p>
              <p className="text-gray-400 text-sm">
                {new Date(user.createdAt).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
