export const GITHUB_CONSTANTS = {
  BUTTON_CLASSES: "bg-[#238636] hover:bg-[#2ea043] text-white",
  PROFILE_ROUTE: "/dashboard/developer/settings",
  TOAST: {
    NOT_CONNECTED: {
      title: "GitHub Not Connected",
      description: "Please connect your GitHub account first before importing.",
    },
    CONNECTION_REQUIRED: {
      title: "Connect your GitHub account",
      description:
        "To import repositories from GitHub, you need to connect your GitHub account first.",
    },
  },
} as const;
