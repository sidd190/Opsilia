"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui";
import { Badge } from "@repo/ui";
import { Button } from "@repo/ui";
import {
  TrendingUp,
  Star,
  Target,
  Lightbulb,
  AlertTriangle,
  CheckCircle,
  Code,
  Users,
  Award,
  BookOpen,
  BarChart3,
  Zap,
  Brain,
  Rocket,
  Shield,
  GitBranch,
  Download,
  Eye,
} from "lucide-react";
import { InteractiveRadarChart } from "@/components/hireability/interactive-radar-chart";
import {
  ScoreDonut,
  ScoreBar,
  PercentileChart,
} from "@/components/hireability/data-visualizations";
import { generatePDFReport } from "@/components/hireability/pdf-generator";

export interface RadarAxis {
  key: string;
  label: string;
  value: number;
}

interface HireabilityAnalysisProps {
  analysis: any;
}

export function HireabilityAnalysis({ analysis }: HireabilityAnalysisProps) {
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

  if (!analysis) {
    return null;
  }

  const formatDate = (dateString: string | Date | undefined) => {
    if (!dateString) return "Unknown";
    try {
      const date =
        typeof dateString === "string" ? new Date(dateString) : dateString;
      if (isNaN(date.getTime())) return "Invalid date";
      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "Unknown";
    }
  };

  const handleDownloadPDF = async () => {
    setIsGeneratingPDF(true);
    try {
      await generatePDFReport(
        "hireability-report",
        `hireability-report-${Date.now()}.pdf`,
      );
    } catch (error) {
      console.error("Failed to generate PDF:", error);
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-600 dark:text-green-400";
    if (score >= 60) return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  };

  const getScoreBgColor = (score: number) => {
    if (score >= 80) return "bg-green-500";
    if (score >= 60) return "bg-yellow-500";
    return "bg-red-500";
  };

  const getExperienceBadgeColor = (level: string) => {
    switch (level?.toLowerCase()) {
      case "senior":
      case "staff":
      case "principal":
        return "bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400";
      case "mid":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400";
      case "junior":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400";
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-400";
    }
  };

  const getHiringRecommendationColor = (recommendation: string) => {
    switch (recommendation) {
      case "strong_hire":
        return "bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400";
      case "hire":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400";
      case "maybe":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400";
      case "no_hire":
        return "bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400";
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-400";
    }
  };

  // Extract quantitative scores if available
  const quantitativeScores = analysis.quantitativeScores || {};
  const technicalScores = quantitativeScores.technical || {};
  const professionalScores = quantitativeScores.professional || {};
  const growthScores = quantitativeScores.growth || {};

  // Use radarScores.axes directly from the backend (most accurate) or fallback to calculated
  const radarAxes =
    analysis.radarScores?.axes ||
    [
      {
        key: "proficiency",
        label: "Proficiency",
        value: Math.round(technicalScores.proficiency || 0),
      },
      {
        key: "codeQuality",
        label: "Code Quality",
        value: Math.round(technicalScores.codeQuality || 0),
      },
      {
        key: "problemSolving",
        label: "Problem Solving",
        value: Math.round(technicalScores.problemSolving || 0),
      },
      {
        key: "collaboration",
        label: "Collaboration",
        value: Math.round(professionalScores.collaboration || 0),
      },
      {
        key: "leadership",
        label: "Leadership",
        value: Math.round(professionalScores.leadership || 0),
      },
      {
        key: "growth",
        label: "Growth",
        value: Math.round(growthScores.architecturalMaturity || 0),
      },
    ].map((axis) => ({
      ...axis,
      value: Math.max(0, Math.min(100, axis.value)),
    })); // Ensure 0-100 range

  const getScoreColorHex = (score: number) => {
    if (score >= 80) return "#22c55e"; // green
    if (score >= 60) return "#eab308"; // yellow
    return "#ef4444"; // red
  };

  return (
    <div id="hireability-report" className="min-h-screen bg-black text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
        {/* Hero Section - Neumorphic Header */}
        <div className="neumorphic rounded-3xl p-8 space-y-6">
          <div className="flex items-start justify-between flex-wrap gap-6">
            <div className="flex-1">
              <h1 className="font-display text-5xl mb-2 bg-gradient-to-r from-green-400 via-purple-400 to-green-400 bg-clip-text text-transparent">
                Hireability Analysis
              </h1>
              <p className="text-green-400/70 font-heading text-sm">
                {analysis.analyzedAt
                  ? `Analyzed on ${formatDate(analysis.analyzedAt)}`
                  : "Analysis completed"}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <Button
                onClick={handleDownloadPDF}
                disabled={isGeneratingPDF}
                className="liquid-glass border-purple-500/30 text-purple-300 hover:bg-purple-500/10"
              >
                <Download className="h-4 w-4 mr-2" />
                {isGeneratingPDF ? "Generating..." : "Download PDF"}
              </Button>
              <div className="text-center liquid-glass rounded-2xl p-6 min-w-[120px] border-green-500/30">
                <div
                  className="text-6xl font-display"
                  style={{
                    color: getScoreColorHex(analysis.overallScore || 0),
                  }}
                >
                  {Math.round(analysis.overallScore || 0)}
                </div>
                <div className="text-green-400/70 text-xs mt-1 font-heading uppercase tracking-wider">
                  Overall
                </div>
              </div>
            </div>
          </div>

          {/* Profile Summary with Data Visualizations */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-gray-900/50 backdrop-blur-sm rounded-2xl p-4 text-center shadow-lg">
              <div className="text-2xl font-heading text-green-400 mb-1">
                {analysis.experienceLevel?.charAt(0).toUpperCase() +
                  analysis.experienceLevel?.slice(1) || "Unknown"}
              </div>
              <div className="text-xs text-green-400/60 font-heading uppercase tracking-wider">
                Level
              </div>
            </div>
            <div className="bg-gray-900/50 backdrop-blur-sm rounded-2xl p-4 text-center shadow-lg">
              <div className="text-lg font-heading text-purple-300 mb-1 truncate">
                {analysis.primaryRole || "Developer"}
              </div>
              <div className="text-xs text-purple-400/60 font-heading uppercase tracking-wider">
                Role
              </div>
            </div>
            <div className="bg-gray-900/50 backdrop-blur-sm rounded-2xl p-4 text-center shadow-lg">
              <div className="flex justify-center mb-2">
                <ScoreDonut
                  value={analysis.confidence || 0}
                  size={60}
                  color="#22c55e"
                />
              </div>
              <div className="text-xs text-green-400/60 font-heading uppercase tracking-wider">
                Confidence
              </div>
            </div>
            <div className="bg-gray-900/50 backdrop-blur-sm rounded-2xl p-4 text-center shadow-lg">
              <div className="flex justify-center mb-2">
                <ScoreDonut
                  value={analysis.dataCompleteness || 0}
                  size={60}
                  color="#a855f7"
                />
              </div>
              <div className="text-xs text-purple-400/60 font-heading uppercase tracking-wider">
                Complete
              </div>
            </div>
          </div>

          {/* Interactive Radar Chart - Centered */}
          <div className="bg-gray-900/50 backdrop-blur-sm rounded-2xl p-8 shadow-lg">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-heading text-xl text-green-400 flex items-center gap-2">
                <Target className="h-5 w-5" />
                Skill Polygon
              </h2>
              <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/30">
                0–100 Scale
              </Badge>
            </div>
            <div className="flex items-center justify-center py-8">
              <div className="relative w-full max-w-2xl">
                <InteractiveRadarChart
                  axes={radarAxes}
                  max={analysis.radarScores?.max || 100}
                />
              </div>
            </div>
            {analysis.llmAnalysisNote && (
              <p className="mt-4 text-xs text-green-400/60 text-center">
                {analysis.llmAnalysisNote}
              </p>
            )}
          </div>
        </div>

        {/* Percentile Rankings Section */}
        {analysis.percentiles && (
          <div className="neumorphic rounded-3xl p-8">
            <h2 className="font-display text-3xl mb-2 text-green-400 flex items-center gap-3">
              <BarChart3 className="h-7 w-7" />
              Percentile Rankings
            </h2>
            <p className="text-green-400/60 font-heading text-sm mb-6">
              Ranking among {analysis.percentiles.totalDevelopers || 0}{" "}
              developers
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-gray-900/50 backdrop-blur-sm rounded-2xl p-6 shadow-lg">
                <PercentileChart
                  value={analysis.percentiles.overall || 0}
                  label="Overall Ranking"
                  color="#22c55e"
                />
                <p className="text-xs text-green-400/60 mt-3 text-center">
                  Better than {100 - (analysis.percentiles.overall || 0)}% of
                  developers
                </p>
              </div>
              <div className="bg-gray-900/50 backdrop-blur-sm rounded-2xl p-6 shadow-lg">
                <PercentileChart
                  value={analysis.percentiles.github || 0}
                  label="GitHub Activity"
                  color="#a855f7"
                />
                <p className="text-xs text-purple-400/60 mt-3 text-center">
                  Better than {100 - (analysis.percentiles.github || 0)}% in
                  GitHub activity
                </p>
              </div>
              <div className="bg-gray-900/50 backdrop-blur-sm rounded-2xl p-6 shadow-lg">
                <PercentileChart
                  value={analysis.percentiles.leetcode || 0}
                  label="LeetCode Activity"
                  color="#22c55e"
                />
                <p className="text-xs text-green-400/60 mt-3 text-center">
                  Better than {100 - (analysis.percentiles.leetcode || 0)}% in
                  problem solving
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Score Breakdown Section */}
        {(technicalScores.proficiency !== undefined ||
          professionalScores.experience !== undefined) && (
          <div className="neumorphic rounded-3xl p-8">
            <h2 className="font-display text-3xl mb-6 text-green-400">
              Score Breakdown
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Technical Skills */}
              <div className="bg-gray-900/50 backdrop-blur-sm rounded-2xl p-6 shadow-lg">
                <h3 className="font-heading text-xl mb-4 text-green-400 flex items-center gap-2">
                  <Zap className="h-5 w-5" />
                  Technical
                </h3>
                <div className="space-y-4">
                  {technicalScores.proficiency !== undefined && (
                    <ScoreBar
                      value={technicalScores.proficiency}
                      label="Proficiency"
                      color="#22c55e"
                    />
                  )}
                  {technicalScores.codeQuality !== undefined && (
                    <ScoreBar
                      value={technicalScores.codeQuality}
                      label="Code Quality"
                      color="#22c55e"
                    />
                  )}
                  {technicalScores.diversity !== undefined && (
                    <ScoreBar
                      value={technicalScores.diversity}
                      label="Tech Diversity"
                      color="#a855f7"
                    />
                  )}
                </div>
              </div>

              {/* Professional Skills */}
              <div className="bg-gray-900/50 backdrop-blur-sm rounded-2xl p-6 shadow-lg">
                <h3 className="font-heading text-xl mb-4 text-purple-400 flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Professional
                </h3>
                <div className="space-y-4">
                  {professionalScores.experience !== undefined && (
                    <ScoreBar
                      value={professionalScores.experience}
                      label="Experience"
                      color="#a855f7"
                    />
                  )}
                  {professionalScores.collaboration !== undefined && (
                    <ScoreBar
                      value={professionalScores.collaboration}
                      label="Collaboration"
                      color="#a855f7"
                    />
                  )}
                  {professionalScores.leadership !== undefined && (
                    <ScoreBar
                      value={professionalScores.leadership}
                      label="Leadership"
                      color="#22c55e"
                    />
                  )}
                </div>
              </div>

              {/* Growth Potential */}
              <div className="bg-gray-900/50 backdrop-blur-sm rounded-2xl p-6 shadow-lg">
                <h3 className="font-heading text-xl mb-4 text-green-400 flex items-center gap-2">
                  <Rocket className="h-5 w-5" />
                  Growth
                </h3>
                <div className="space-y-4">
                  {growthScores.adaptability !== undefined && (
                    <ScoreBar
                      value={growthScores.adaptability}
                      label="Adaptability"
                      color="#22c55e"
                    />
                  )}
                  {growthScores.architecturalMaturity !== undefined && (
                    <ScoreBar
                      value={growthScores.architecturalMaturity}
                      label="Architecture"
                      color="#a855f7"
                    />
                  )}
                  {growthScores.learningTrajectory !== undefined && (
                    <ScoreBar
                      value={growthScores.learningTrajectory}
                      label="Learning"
                      color="#22c55e"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* LeetCode Topic Analysis Section */}
        {analysis.leetcodeTopicAnalysis && (
          <div className="neumorphic rounded-3xl p-8">
            <h2 className="font-display text-3xl mb-6 text-purple-400 flex items-center gap-3">
              <Brain className="h-7 w-7" />
              LeetCode Topic Analysis & Learning Roadmap
            </h2>
            <div className="space-y-6">
              {analysis.leetcodeTopicAnalysis.strongTopics &&
                analysis.leetcodeTopicAnalysis.strongTopics.length > 0 && (
                  <div>
                    <h3 className="font-heading text-lg mb-4 text-green-400 flex items-center gap-2">
                      <CheckCircle className="h-5 w-5" />
                      Strong Topics
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {analysis.leetcodeTopicAnalysis.strongTopics.map(
                        (topic: any, idx: number) => {
                          const topicName =
                            typeof topic === "string"
                              ? topic
                              : topic.topic || "Unknown";
                          const topicEvidence =
                            typeof topic === "object" ? topic.evidence : "";
                          const masteryLevel =
                            typeof topic === "object" ? topic.masteryLevel : "";
                          const problemsSolved =
                            typeof topic === "object"
                              ? topic.problemsSolved
                              : "";

                          return (
                            <div
                              key={idx}
                              className="bg-gray-900/50 backdrop-blur-sm rounded-xl p-4 shadow-lg"
                            >
                              <p className="text-sm font-heading text-green-300 mb-2">
                                {topicName}
                              </p>
                              {masteryLevel && (
                                <p className="text-xs text-green-400/70 font-heading mb-1">
                                  Level: {masteryLevel}
                                </p>
                              )}
                              {topicEvidence && (
                                <p className="text-xs text-green-100/70 font-heading mb-1">
                                  {topicEvidence}
                                </p>
                              )}
                              {problemsSolved && (
                                <p className="text-xs text-green-400/70 font-heading">
                                  Problems: {problemsSolved}
                                </p>
                              )}
                            </div>
                          );
                        },
                      )}
                    </div>
                  </div>
                )}

              {analysis.leetcodeTopicAnalysis.weakTopics &&
                analysis.leetcodeTopicAnalysis.weakTopics.length > 0 && (
                  <div>
                    <h3 className="font-heading text-lg mb-4 text-purple-400 flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5" />
                      Topics to Improve
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {analysis.leetcodeTopicAnalysis.weakTopics.map(
                        (topic: any, idx: number) => {
                          const topicName =
                            typeof topic === "string"
                              ? topic
                              : topic.topic || "Unknown";
                          const topicGaps =
                            typeof topic === "object" ? topic.gaps : "";
                          const topicImpact =
                            typeof topic === "object" ? topic.impact : "";
                          const priority =
                            typeof topic === "object" ? topic.priority : "";

                          return (
                            <div
                              key={idx}
                              className="bg-gray-900/50 backdrop-blur-sm rounded-xl p-4 shadow-lg"
                            >
                              <div className="flex items-center justify-between mb-2">
                                <p className="text-sm font-heading text-purple-300">
                                  {topicName}
                                </p>
                                {priority && (
                                  <Badge
                                    className={`${
                                      priority === "high"
                                        ? "bg-red-500/20 text-red-300 border-red-500/30"
                                        : priority === "medium"
                                          ? "bg-yellow-500/20 text-yellow-300 border-yellow-500/30"
                                          : "bg-purple-500/20 text-purple-300 border-purple-500/30"
                                    }`}
                                  >
                                    {priority}
                                  </Badge>
                                )}
                              </div>
                              {topicGaps && (
                                <p className="text-xs text-purple-100/70 font-heading mb-1">
                                  {topicGaps}
                                </p>
                              )}
                              {topicImpact && (
                                <p className="text-xs text-purple-400/70 font-heading">
                                  Impact: {topicImpact}
                                </p>
                              )}
                            </div>
                          );
                        },
                      )}
                    </div>
                  </div>
                )}

              {analysis.leetcodeTopicAnalysis.learningRoadmap && (
                <div className="space-y-6 mt-6">
                  <h3 className="font-heading text-xl mb-4 text-green-400">
                    Learning Roadmap
                  </h3>

                  {analysis.leetcodeTopicAnalysis.learningRoadmap.nextToLearn &&
                    analysis.leetcodeTopicAnalysis.learningRoadmap.nextToLearn
                      .length > 0 && (
                      <div>
                        <h4 className="font-heading text-sm mb-4 text-green-400 uppercase tracking-wider">
                          Next to Learn
                        </h4>
                        <div className="space-y-4">
                          {analysis.leetcodeTopicAnalysis.learningRoadmap.nextToLearn.map(
                            (item: any, idx: number) => (
                              <div
                                key={idx}
                                className="bg-gray-900/50 backdrop-blur-sm rounded-xl p-4 shadow-lg"
                              >
                                <div className="flex items-start justify-between mb-3">
                                  <h5 className="font-heading text-sm text-green-300">
                                    {item.topic}
                                  </h5>
                                  <Badge
                                    className={`${
                                      item.priority === "high"
                                        ? "bg-red-500/20 text-red-300 border-red-500/30"
                                        : item.priority === "medium"
                                          ? "bg-yellow-500/20 text-yellow-300 border-yellow-500/30"
                                          : "bg-green-500/20 text-green-300 border-green-500/30"
                                    }`}
                                  >
                                    {item.priority}
                                  </Badge>
                                </div>
                                {item.reason && (
                                  <p className="text-xs text-green-100/80 font-heading mb-3 leading-relaxed">
                                    {item.reason}
                                  </p>
                                )}
                                {item.resources &&
                                  item.resources.length > 0 && (
                                    <div className="space-y-2">
                                      {item.resources.map(
                                        (resource: string, resIdx: number) => (
                                          <a
                                            key={resIdx}
                                            href={resource}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-xs text-green-400 hover:text-green-300 font-heading flex items-center gap-2 hover:underline transition-colors"
                                          >
                                            <BookOpen className="h-3 w-3" />
                                            {resource}
                                          </a>
                                        ),
                                      )}
                                    </div>
                                  )}
                              </div>
                            ),
                          )}
                        </div>
                      </div>
                    )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Technical Summary Section */}
        {analysis.technicalSummary && (
          <div className="neumorphic rounded-3xl p-8">
            <h2 className="font-display text-3xl mb-4 text-green-400 flex items-center gap-3">
              <BookOpen className="h-7 w-7" />
              Technical Summary
            </h2>
            <div className="bg-gray-900/50 backdrop-blur-sm rounded-2xl p-6 shadow-lg">
              {typeof analysis.technicalSummary === "string" ? (
                <div
                  className="prose prose-invert prose-sm max-w-none text-green-100/90 leading-relaxed"
                  dangerouslySetInnerHTML={{
                    __html: analysis.technicalSummary.replace(/\n/g, "<br />"),
                  }}
                />
              ) : (
                <p className="text-green-100/90">
                  {JSON.stringify(analysis.technicalSummary)}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Why Hire Insights Section */}
        {analysis.whyHireInsights && analysis.whyHireInsights.length > 0 && (
          <div className="neumorphic rounded-3xl p-8">
            <h2 className="font-display text-3xl mb-6 text-green-400 flex items-center gap-3">
              <Star className="h-7 w-7" />
              Why Hire This Developer
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {analysis.whyHireInsights.map(
                (insight: string, index: number) => (
                  <div
                    key={index}
                    className="bg-gray-900/50 backdrop-blur-sm rounded-2xl p-5 shadow-lg flex items-start gap-3"
                  >
                    <CheckCircle className="h-5 w-5 text-green-400 flex-shrink-0 mt-0.5" />
                    <p className="text-green-100/90 font-heading text-sm leading-relaxed">
                      {insight}
                    </p>
                  </div>
                ),
              )}
            </div>
          </div>
        )}

        {/* Strengths and Weaknesses Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="neumorphic rounded-3xl p-8">
            <h2 className="font-display text-2xl mb-4 text-green-400 flex items-center gap-3">
              <CheckCircle className="h-6 w-6" />
              Strengths
            </h2>
            <ul className="space-y-3">
              {(analysis.strengths || []).map(
                (strength: string, index: number) => (
                  <li
                    key={index}
                    className="bg-gray-900/50 backdrop-blur-sm rounded-xl p-4 shadow-lg flex items-start gap-3"
                  >
                    <CheckCircle className="h-5 w-5 text-green-400 flex-shrink-0 mt-0.5" />
                    <span className="text-green-100/90 font-heading text-sm">
                      {strength}
                    </span>
                  </li>
                ),
              )}
            </ul>
          </div>

          <div className="neumorphic rounded-3xl p-8">
            <h2 className="font-display text-2xl mb-4 text-purple-400 flex items-center gap-3">
              <AlertTriangle className="h-6 w-6" />
              Growth Areas
            </h2>
            <ul className="space-y-3">
              {(analysis.weaknesses || []).map(
                (weakness: string, index: number) => (
                  <li
                    key={index}
                    className="bg-gray-900/50 backdrop-blur-sm rounded-xl p-4 shadow-lg flex items-start gap-3"
                  >
                    <AlertTriangle className="h-5 w-5 text-purple-400 flex-shrink-0 mt-0.5" />
                    <span className="text-purple-100/90 font-heading text-sm">
                      {weakness}
                    </span>
                  </li>
                ),
              )}
            </ul>
          </div>
        </div>

        {/* Recommendations Section */}
        {analysis.recommendations && analysis.recommendations.length > 0 && (
          <div className="neumorphic rounded-3xl p-8">
            <h2 className="font-display text-3xl mb-6 text-purple-400 flex items-center gap-3">
              <Lightbulb className="h-7 w-7" />
              Recommendations
            </h2>
            <div className="space-y-6">
              {analysis.recommendations.map((rec: any, index: number) => (
                <div
                  key={index}
                  className="bg-gray-900/50 backdrop-blur-sm rounded-2xl p-6 shadow-lg space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-heading text-xl text-purple-300">
                      {rec.title}
                    </h3>
                    <Badge
                      className={`${
                        rec.priority === "high"
                          ? "bg-red-500/20 text-red-300 border-red-500/30"
                          : rec.priority === "medium"
                            ? "bg-yellow-500/20 text-yellow-300 border-yellow-500/30"
                            : "bg-green-500/20 text-green-300 border-green-500/30"
                      }`}
                    >
                      {rec.priority} priority
                    </Badge>
                  </div>
                  <p className="text-purple-100/90 font-heading text-sm leading-relaxed">
                    {rec.description}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-gray-800/50 rounded-xl p-4">
                      <h5 className="font-heading text-sm mb-2 text-green-400">
                        Impact
                      </h5>
                      <p className="text-xs text-green-100/80 font-heading">
                        {rec.impact}
                      </p>
                    </div>
                    <div className="bg-gray-800/50 rounded-xl p-4">
                      <h5 className="font-heading text-sm mb-2 text-purple-400">
                        Time Estimate
                      </h5>
                      <p className="text-xs text-purple-100/80 font-heading">
                        {rec.timeEstimate}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Analysis Metadata Section */}
        <div className="neumorphic rounded-3xl p-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            <div className="bg-gray-900/50 backdrop-blur-sm rounded-xl p-4 shadow-lg">
              <p className="text-lg font-heading text-green-400">
                {analysis.analysisVersion || "1.0.0"}
              </p>
              <p className="text-xs text-green-400/60 font-heading uppercase tracking-wider mt-1">
                Version
              </p>
            </div>
            <div className="bg-gray-900/50 backdrop-blur-sm rounded-xl p-4 shadow-lg">
              <p className="text-lg font-heading text-purple-400">
                {analysis.dataCompleteness || 0}%
              </p>
              <p className="text-xs text-purple-400/60 font-heading uppercase tracking-wider mt-1">
                Complete
              </p>
            </div>
            <div className="bg-gray-900/50 backdrop-blur-sm rounded-xl p-4 shadow-lg">
              <p className="text-lg font-heading text-green-400">
                {analysis.processingTime
                  ? `${(analysis.processingTime / 1000).toFixed(1)}s`
                  : "N/A"}
              </p>
              <p className="text-xs text-green-400/60 font-heading uppercase tracking-wider mt-1">
                Time
              </p>
            </div>
            <div className="bg-gray-900/50 backdrop-blur-sm rounded-xl p-4 shadow-lg">
              <p className="text-lg font-heading text-purple-400">
                {analysis.cached ? "Cached" : "Fresh"}
              </p>
              <p className="text-xs text-purple-400/60 font-heading uppercase tracking-wider mt-1">
                Type
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
