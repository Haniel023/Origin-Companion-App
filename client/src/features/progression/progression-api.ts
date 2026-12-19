import type {
  ManualProgressEntry,
  ManualProgressUpdate,
  MasteryView,
  QuestLogView,
  StarChartView,
} from "@origin-companion/shared";

import { apiGet, apiSend } from "@/services/api";

export const getMastery = () => apiGet<MasteryView>("/api/progression/mastery");
export const getStarChart = () => apiGet<StarChartView>("/api/progression/star-chart");
export const getQuestLog = () => apiGet<QuestLogView>("/api/progression/quests");
export const setManualProgress = (update: ManualProgressUpdate) =>
  apiSend<ManualProgressEntry | null>("PUT", "/api/progression/manual", update);
export const clearManualProgress = () => apiSend<{ removed: number }>("DELETE", "/api/progression/manual");
