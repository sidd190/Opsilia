"use client";

import {
  createContext,
  useContext,
  useState,
  useCallback,
  ReactNode,
  useEffect,
} from "react";

interface UnsavedChangesContextType {
  hasUnsavedChanges: boolean;
  setHasUnsavedChanges: (hasChanges: boolean) => void;
  onNavigateAttempt: (callback: () => void) => void;
  pendingNavigation: (() => void) | null;
  executePendingNavigation: () => void;
  showWarningDialog: boolean;
  setShowWarningDialog: (show: boolean) => void;
  targetHref: string | null;
  setTargetHref: (href: string | null) => void;
}

const UnsavedChangesContext = createContext<
  UnsavedChangesContextType | undefined
>(undefined);

export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<
    (() => void) | null
  >(null);
  const [showWarningDialog, setShowWarningDialog] = useState(false);
  const [targetHref, setTargetHref] = useState<string | null>(null);

  const onNavigateAttempt = useCallback(
    (callback: () => void) => {
      if (hasUnsavedChanges) {
        setPendingNavigation(() => callback);
        setShowWarningDialog(true);
      } else {
        callback();
      }
    },
    [hasUnsavedChanges],
  );

  const executePendingNavigation = useCallback(() => {
    if (pendingNavigation) {
      pendingNavigation();
      setPendingNavigation(null);
    }
  }, [pendingNavigation]);

  // Handle browser navigation (back button, closing tab, etc.)
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = ""; // Chrome requires returnValue to be set
        return ""; // Some browsers require a return value
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasUnsavedChanges]);

  return (
    <UnsavedChangesContext.Provider
      value={{
        hasUnsavedChanges,
        setHasUnsavedChanges,
        onNavigateAttempt,
        pendingNavigation,
        executePendingNavigation,
        showWarningDialog,
        setShowWarningDialog,
        targetHref,
        setTargetHref,
      }}
    >
      {children}
    </UnsavedChangesContext.Provider>
  );
}

export function useUnsavedChanges() {
  const context = useContext(UnsavedChangesContext);
  if (context === undefined) {
    throw new Error(
      "useUnsavedChanges must be used within an UnsavedChangesProvider",
    );
  }
  return context;
}
