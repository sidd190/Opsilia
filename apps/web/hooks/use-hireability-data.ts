import { useQuery } from "@tanstack/react-query";
import {
  hireabilityApi,
  type HireabilityAnalysisResponse,
  type HireabilityStatus,
} from "@/lib/api/hireability";
import { useAuth } from "@/contexts/auth-context";
import { queryKeys } from "@/lib/query-client";

export interface UseHireabilityDataReturn {
  analysis: HireabilityAnalysisResponse | null;
  status: HireabilityStatus | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => void;
  hasAnalysis: boolean;
}

export function useHireabilityData(): UseHireabilityDataReturn {
  const { isAuthenticated } = useAuth();

  // Get hireability status first
  const {
    data: status,
    isLoading: statusLoading,
    error: statusError,
    refetch: refetchStatus,
  } = useQuery({
    queryKey: queryKeys.hireability.status(),
    queryFn: () => hireabilityApi.getHireabilityStatus(),
    enabled: isAuthenticated,
    staleTime: 1 * 60 * 1000, // 1 minute
  });

  // Try to fetch analysis data regardless of status - let the API handle it
  const {
    data: analysis,
    isLoading: analysisLoading,
    error: analysisError,
    refetch: refetchAnalysis,
  } = useQuery({
    queryKey: queryKeys.hireability.report(),
    queryFn: () => hireabilityApi.getHireabilityReport(),
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: false, // Don't retry if there's no analysis data
  });

  // Analysis is available if we have data, regardless of status
  const hasAnalysis =
    !!analysis && !!analysis.strengths && !!analysis.weaknesses;

  const isLoading = statusLoading || analysisLoading;
  const error = statusError?.message || analysisError?.message || null;

  const refetch = () => {
    refetchStatus();
    refetchAnalysis();
  };

  return {
    analysis: analysis || null,
    status: status || null,
    isLoading,
    error,
    refetch,
    hasAnalysis,
  };
}
