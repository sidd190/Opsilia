"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Button,
  useToast,
} from "@repo/ui";
import {
  useUnsavedChanges,
  UnsavedChangesProvider,
} from "@/contexts/unsaved-changes-context";

type SettingsNavItem =
  | {
      section: string;
    }
  | {
      label: string;
      href: string;
      icon: ReactNode;
    };

const settingsNavItems: SettingsNavItem[] = [
  { section: "General" },
  {
    label: "Public profile",
    href: "/dashboard/developer/settings/public-profile",
    icon: (
      <svg
        className="w-5 h-5 transform -translate-y-px"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-3.314 0-6 1.686-6 3.75V20h12v-2.25C18 15.686 15.314 14 12 14z"
        />
      </svg>
    ),
  },
  {
    label: "Account",
    href: "/dashboard/developer/settings/account",
    icon: (
      <svg
        className="w-5 h-5 transform -translate-y-px"
        viewBox="0 0 122.881 122.88"
        fill="currentColor"
      >
        <path d="M97.977,18.705c-0.33-0.33-0.67-0.568-1.02-0.716c-0.328-0.139-0.711-0.207-1.15-0.207c-0.441,0-0.832,0.07-1.164,0.211 c-0.344,0.145-0.676,0.379-0.994,0.702l-0.021,0.021l-6.207,6.188c-0.93,0.925-2.367,1.028-3.41,0.313 c-0.73-0.472-1.508-0.927-2.324-1.368c-0.865-0.468-1.713-0.888-2.541-1.268c-0.863-0.394-1.744-0.765-2.641-1.113 c-0.813-0.316-1.719-0.638-2.707-0.964c-1.131-0.373-1.85-1.425-1.85-2.556l0,0V8.43c0-0.456-0.072-0.859-0.215-1.21 c-0.143-0.347-0.361-0.67-0.662-0.97c-0.293-0.293-0.611-0.51-0.959-0.651c-0.35-0.143-0.754-0.214-1.211-0.214H56.956 c-0.423,0-0.798,0.068-1.126,0.204c-0.348,0.143-0.689,0.377-1.026,0.703L54.8,6.295c-0.296,0.296-0.514,0.611-0.654,0.946 C54.002,7.584,53.93,7.98,53.93,8.43v8.714c0,1.325-0.957,2.426-2.217,2.651c-0.957,0.228-1.841,0.464-2.646,0.711 c-0.882,0.27-1.769,0.577-2.658,0.924c-0.044,0.017-0.088,0.033-0.132,0.047c-0.777,0.302-1.596,0.652-2.456,1.049 c-0.874,0.403-1.688,0.812-2.442,1.223c-1.063,0.579-2.345,0.364-3.165-0.443l-0.001,0.001l-6.874-6.775 c-0.021-0.021-0.042-0.042-0.063-0.063l0,0.001c-0.293-0.31-0.601-0.537-0.924-0.678c-0.31-0.135-0.677-0.204-1.105-0.204 c-0.425,0-0.805,0.072-1.139,0.215c-0.366,0.156-0.716,0.4-1.052,0.729l-0.002,0.002l-8.339,8.358l-0.005,0.006l0.005,0.005 c-0.342,0.342-0.584,0.682-0.727,1.02c-0.139,0.328-0.208,0.711-0.208,1.149c0,0.442,0.07,0.832,0.211,1.166 c0.145,0.343,0.378,0.675,0.702,0.993l0.021,0.021l6.188,6.208c0.925,0.93,1.028,2.367,0.313,3.41 c-0.472,0.731-0.927,1.508-1.367,2.324c-0.468,0.866-0.888,1.712-1.268,2.542c-0.395,0.862-0.766,1.744-1.115,2.641 c-0.316,0.812-0.637,1.718-0.963,2.706c-0.373,1.132-1.426,1.85-2.556,1.85v0.001H8.431c-0.458,0-0.86,0.071-1.211,0.213 c-0.346,0.142-0.666,0.358-0.958,0.651L6.251,51.81l0,0c-0.293,0.293-0.51,0.612-0.652,0.958c-0.143,0.351-0.213,0.754-0.213,1.211 v11.946c0,0.422,0.067,0.798,0.203,1.125c0.144,0.348,0.378,0.689,0.704,1.027l0.003,0.002c0.295,0.296,0.611,0.515,0.945,0.654 c0.344,0.144,0.74,0.216,1.19,0.216h8.713c1.325,0,2.426,0.957,2.651,2.218c0.228,0.956,0.464,1.841,0.711,2.646 c0.271,0.882,0.577,1.768,0.924,2.657c0.326,0.847,0.696,1.727,1.108,2.639c0.421,0.933,0.833,1.783,1.233,2.552 c0.557,1.066,0.326,2.336-0.486,3.143l0.002,0.002l-6.776,6.756l-0.043,0.042h0.001c-0.31,0.294-0.537,0.602-0.677,0.924 c-0.136,0.31-0.204,0.678-0.204,1.106c0,0.425,0.072,0.804,0.214,1.138c0.156,0.366,0.4,0.717,0.73,1.052l8.309,8.405 c0.325,0.301,0.664,0.521,1.019,0.66c0.356,0.141,0.76,0.21,1.212,0.21c0.456,0,0.867-0.071,1.229-0.214 c0.348-0.137,0.675-0.347,0.978-0.631l6.159-6.257c0.929-0.944,2.384-1.057,3.438-0.329c0.729,0.47,1.504,0.923,2.318,1.362 c0.866,0.469,1.712,0.889,2.542,1.268c0.862,0.396,1.744,0.767,2.641,1.115c0.812,0.315,1.717,0.637,2.706,0.963 c1.132,0.373,1.85,1.426,1.85,2.556h0.001v9.518c0,0.456,0.071,0.859,0.214,1.21c0.142,0.347,0.358,0.666,0.651,0.959l0.005,0.006 l0.005-0.006c0.587,0.587,1.307,0.876,2.169,0.876h11.944c0.424,0,0.799-0.067,1.127-0.203c0.348-0.144,0.689-0.378,1.025-0.704 l0.004-0.003c0.295-0.296,0.514-0.611,0.654-0.945c0.145-0.344,0.217-0.739,0.217-1.189v-8.715c0-1.324,0.955-2.426,2.217-2.65 c0.955-0.228,1.84-0.465,2.646-0.711c0.881-0.271,1.768-0.577,2.656-0.923c0.848-0.327,1.729-0.697,2.643-1.109 c0.93-0.421,1.781-0.832,2.547-1.232c1.068-0.557,2.338-0.325,3.145,0.486l0.002-0.002l6.756,6.775l0.041,0.043v-0.001 c0.297,0.312,0.605,0.538,0.926,0.678c0.314,0.135,0.693,0.204,1.145,0.204c0.443,0,0.828-0.072,1.16-0.215 c0.334-0.145,0.645-0.368,0.928-0.667c0.031-0.034,0.064-0.067,0.1-0.1l8.369-8.272c0.299-0.324,0.52-0.664,0.658-1.019 c0.141-0.356,0.211-0.761,0.211-1.213c0-0.456-0.07-0.867-0.213-1.229c-0.139-0.348-0.348-0.674-0.633-0.977l-6.256-6.16 c-0.945-0.929-1.057-2.383-0.33-3.438c0.471-0.729,0.924-1.504,1.363-2.317c0.469-0.865,0.889-1.712,1.268-2.542 c0.395-0.862,0.766-1.744,1.115-2.641c0.314-0.812,0.637-1.718,0.963-2.707c0.373-1.132,1.426-1.85,2.557-1.85v-0.001h9.516 c0.457,0,0.861-0.071,1.211-0.214c0.346-0.142,0.666-0.358,0.959-0.65l0.01-0.011c0.293-0.294,0.512-0.613,0.652-0.96 c0.143-0.35,0.213-0.753,0.213-1.21V56.955c0-0.422-0.066-0.798-0.203-1.126c-0.143-0.347-0.377-0.689-0.703-1.027l-0.004-0.003 c-0.295-0.296-0.611-0.514-0.945-0.654c-0.342-0.144-0.738-0.216-1.189-0.216h-8.713c-1.342,0-2.453-0.979-2.658-2.262 c-0.211-0.843-0.449-1.698-0.719-2.566c-0.26-0.833-0.564-1.714-0.92-2.645c-0.018-0.045-0.033-0.091-0.047-0.137 c-0.338-0.885-0.684-1.717-1.039-2.496c-0.385-0.843-0.793-1.658-1.225-2.446c-0.578-1.063-0.363-2.345,0.443-3.165v-0.001 l6.775-6.874c0.021-0.021,0.041-0.042,0.063-0.063v0c0.311-0.293,0.537-0.601,0.678-0.923c0.135-0.31,0.205-0.677,0.205-1.105 c0-0.425-0.072-0.805-0.215-1.139c-0.156-0.366-0.4-0.716-0.73-1.052l-0.002-0.002l-8.359-8.339L97.977,18.705z M61.44,35.346 c1.781,0,3.519,0.17,5.214,0.508c1.666,0.333,3.318,0.844,4.953,1.534l0.018,0.008l0.004-0.008 c1.561,0.674,3.041,1.479,4.441,2.417c1.387,0.929,2.672,1.978,3.85,3.145l0.01,0.011c1.168,1.179,2.217,2.463,3.146,3.851 c0.938,1.4,1.742,2.88,2.416,4.441c0.031,0.074,0.059,0.148,0.084,0.223c0.646,1.569,1.131,3.152,1.449,4.751 c0.34,1.696,0.508,3.433,0.508,5.213c0,1.781-0.168,3.519-0.508,5.214c-0.332,1.667-0.844,3.317-1.533,4.953l-0.008,0.018 l0.008,0.004c-0.674,1.561-1.479,3.04-2.416,4.44c-0.93,1.388-1.979,2.672-3.146,3.851l-0.01,0.011 c-1.18,1.168-2.463,2.217-3.852,3.146c-1.398,0.938-2.879,1.742-4.439,2.416c-0.074,0.031-0.148,0.06-0.225,0.084 c-1.568,0.647-3.152,1.131-4.75,1.45c-1.695,0.339-3.434,0.508-5.214,0.508c-1.781,0-3.518-0.169-5.213-0.508 c-1.667-0.333-3.318-0.845-4.954-1.534l-0.018-0.008l-0.003,0.008c-1.561-0.674-3.042-1.479-4.441-2.416 c-1.388-0.929-2.672-1.978-3.85-3.146l-0.01-0.011c-1.168-1.18-2.218-2.463-3.146-3.852c-0.937-1.399-1.742-2.88-2.415-4.439 c-0.032-0.074-0.06-0.148-0.085-0.224c-0.647-1.569-1.131-3.152-1.45-4.751c-0.338-1.695-0.508-3.433-0.508-5.214 c0-1.781,0.169-3.518,0.508-5.213c0.333-1.667,0.845-3.318,1.535-4.953l0.007-0.018l-0.007-0.003 c0.673-1.561,1.479-3.041,2.415-4.44c0.929-1.389,1.978-2.672,3.146-3.852l0.011-0.01c1.178-1.167,2.462-2.216,3.849-3.145 c1.4-0.937,2.881-1.743,4.442-2.417c0.074-0.032,0.148-0.06,0.224-0.084c1.569-0.647,3.151-1.13,4.75-1.449 C57.922,35.516,59.659,35.346,61.44,35.346z" />
      </svg>
    ),
  },
  {
    label: "Appearance",
    href: "/dashboard/developer/settings/appearance",
    icon: (
      <svg
        className="w-5 h-5 transform -translate-y-px"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01"
        />
      </svg>
    ),
  },
  {
    label: "Notifications",
    href: "/dashboard/developer/settings/notifications",
    icon: (
      <svg
        className="w-5 h-5 transform -translate-y-px"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6 6 0 10-12 0v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
        />
      </svg>
    ),
  },
  { section: "Access" },
  {
    label: "Emails",
    href: "/dashboard/developer/settings/emails",
    icon: (
      <svg
        className="w-5 h-5 transform -translate-y-px"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
        />
      </svg>
    ),
  },
  {
    label: "Password and Authentication",
    href: "/dashboard/developer/settings/password-authentication",
    icon: (
      <svg
        className="w-5 h-5 transform -translate-y-px"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
        />
      </svg>
    ),
  },
  {
    label: "Subscriptions",
    href: "/dashboard/developer/settings/subscriptions",
    icon: (
      <svg
        className="w-5 h-5 transform -translate-y-px"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <rect
          x="3"
          y="5"
          width="18"
          height="14"
          rx="2"
          ry="2"
          strokeWidth={2}
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M3 9h18M8 13h4"
        />
      </svg>
    ),
  },
];

function SettingsLayoutContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const {
    hasUnsavedChanges,
    setHasUnsavedChanges,
    pendingNavigation,
    executePendingNavigation,
    showWarningDialog,
    setShowWarningDialog,
    targetHref,
    setTargetHref,
  } = useUnsavedChanges();
  const [isSaving, setIsSaving] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const saveListenerRef = useRef<(() => void) | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      if (saveListenerRef.current) {
        window.removeEventListener(
          "save-unsaved-changes-complete",
          saveListenerRef.current,
        );
      }
    };
  }, []);

  // Intercept all link clicks globally
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (!hasUnsavedChanges) return;

      const target = e.target as HTMLElement;
      const link = target.closest("a");

      if (!link) return;

      const href = link.getAttribute("href");
      if (!href) return;

      // Allow navigation within settings pages
      if (href.startsWith("/dashboard/developer/settings")) {
        return;
      }

      // Intercept navigation to other pages
      if (href.startsWith("/") || href.startsWith("#")) {
        e.preventDefault();
        e.stopPropagation();
        setTargetHref(href);
        setShowWarningDialog(true);
      }
    };

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
    };
  }, [hasUnsavedChanges, pathname, setTargetHref, setShowWarningDialog]);

  // Note: Programmatic navigation (router.push/replace) is not intercepted
  // to avoid mutating the router object, which causes memory leaks and
  // unpredictable behavior. The global click handler above handles link clicks.
  // For programmatic navigation, components should check hasUnsavedChanges
  // before calling router.push/replace, or use the pendingNavigation pattern.

  const handleDiscard = useCallback(() => {
    // Trigger reset event to discard unsaved changes and wait for completion
    const discardPromise = new Promise<void>((resolve) => {
      const handleDiscardComplete = () => {
        window.removeEventListener(
          "discard-unsaved-changes-complete",
          handleDiscardComplete,
        );
        resolve();
      };
      window.addEventListener(
        "discard-unsaved-changes-complete",
        handleDiscardComplete,
      );

      window.dispatchEvent(new CustomEvent("discard-unsaved-changes"));
    });

    discardPromise.then(() => {
      setHasUnsavedChanges(false);
      setShowWarningDialog(false);

      if (targetHref) {
        router.push(targetHref);
        setTargetHref(null);
      } else {
        executePendingNavigation();
      }
    });
  }, [
    targetHref,
    router,
    setHasUnsavedChanges,
    setShowWarningDialog,
    setTargetHref,
    executePendingNavigation,
  ]);

  const handleCancel = useCallback(() => {
    setShowWarningDialog(false);
    setTargetHref(null);
  }, [setShowWarningDialog, setTargetHref]);

  return (
    <>
      <div className="p-4 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8">
          <aside className="w-full lg:w-64 flex-shrink-0">
            <h1 className="text-2xl font-semibold text-foreground mb-4">
              Settings
            </h1>
            <nav className="space-y-1" aria-label="Settings navigation">
              {settingsNavItems.map((item, index) => {
                const isSection = "section" in item;
                if (isSection) {
                  return (
                    <div
                      key={`section-${item.section}-${index}`}
                      className="pt-2"
                    >
                      <div className="border-t border-border" />
                      <div className="px-3 mt-2 mb-2 text-[10px] font-medium text-muted-foreground">
                        {item.section}
                      </div>
                    </div>
                  );
                }

                const active = pathname === item.href;
                return (
                  <div key={item.href} className="space-y-1">
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={[
                        "relative flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors w-full",
                        active
                          ? "bg-muted text-foreground font-medium"
                          : "text-foreground hover:bg-muted",
                      ].join(" ")}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1/2 -translate-y-1/2 h-7 w-1.5 rounded-full bg-[#2563eb]"
                        />
                      )}
                      {item.icon && (
                        <span className="flex items-center justify-center">
                          {item.icon}
                        </span>
                      )}
                      <span>{item.label}</span>
                    </Link>
                  </div>
                );
              })}
            </nav>
          </aside>

          <main className="flex-1 min-w-0">{children}</main>
        </div>
      </div>

      <Dialog open={showWarningDialog} onOpenChange={setShowWarningDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="space-y-3">
            <DialogTitle className="text-lg">Unsaved Changes</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              You have unsaved changes. What would you like to do?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2 sm:gap-3 sm:justify-end mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              disabled={isSaving}
              className="w-full sm:w-auto order-3 sm:order-1 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleDiscard}
              disabled={isSaving}
              className="w-full sm:w-auto order-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Discard Changes
            </Button>
            <Button
              type="button"
              onClick={async () => {
                setIsSaving(true);
                try {
                  // Trigger save from the page component and wait for it to complete
                  const savePromise = new Promise<void>((resolve, reject) => {
                    // Set up timeout (10 seconds)
                    const timeoutId = setTimeout(() => {
                      window.removeEventListener(
                        "save-unsaved-changes-complete",
                        handleSaveComplete,
                      );
                      reject(new Error("Save operation timed out"));
                    }, 10000);

                    const handleSaveComplete = () => {
                      clearTimeout(timeoutId);
                      window.removeEventListener(
                        "save-unsaved-changes-complete",
                        handleSaveComplete,
                      );
                      resolve();
                    };

                    // Store listener reference for cleanup
                    saveListenerRef.current = handleSaveComplete;

                    window.addEventListener(
                      "save-unsaved-changes-complete",
                      handleSaveComplete,
                    );

                    // Store timeout reference for cleanup
                    saveTimeoutRef.current = timeoutId;

                    // Trigger the save
                    const saveEvent = new CustomEvent("save-unsaved-changes");
                    window.dispatchEvent(saveEvent);
                  });

                  // Wait for save to complete
                  await savePromise;

                  // Clear unsaved changes state
                  setHasUnsavedChanges(false);
                  setShowWarningDialog(false);

                  // Navigate after save completes
                  if (targetHref) {
                    router.push(targetHref);
                    setTargetHref(null);
                  } else {
                    executePendingNavigation();
                  }
                } catch (error) {
                  console.error("Error during save:", error);
                  toast({
                    title: "Save failed",
                    description:
                      error instanceof Error
                        ? error.message
                        : "Failed to save changes. Please try again.",
                    variant: "error",
                  });
                } finally {
                  setIsSaving(false);
                  // Cleanup
                  if (saveTimeoutRef.current) {
                    clearTimeout(saveTimeoutRef.current);
                    saveTimeoutRef.current = null;
                  }
                  if (saveListenerRef.current) {
                    window.removeEventListener(
                      "save-unsaved-changes-complete",
                      saveListenerRef.current,
                    );
                    saveListenerRef.current = null;
                  }
                }
              }}
              disabled={isSaving}
              className="w-full sm:w-auto bg-[#00AA00] text-foreground hover:bg-[#00CC00] order-1 sm:order-3 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? (
                <>
                  <svg
                    className="animate-spin -ml-1 mr-2 h-4 w-4"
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
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <UnsavedChangesProvider>
      <SettingsLayoutContent>{children}</SettingsLayoutContent>
    </UnsavedChangesProvider>
  );
}
