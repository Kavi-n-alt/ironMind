export type EnergyMode = "Low Energy" | "Normal" | "Beast Mode";
export type TargetRole = "Software Engineer" | "Data Analyst" | "AI Engineer";
export type DifficultyTier = "Warm-up" | "Working Set" | "PR";
export type Verdict = "PASS" | "RETRY" | "UNKNOWN";

export interface RoleOption {
  id: TargetRole;
  label: string;
  available: boolean;
  tagline: string;
}

export const ROLE_OPTIONS: RoleOption[] = [
  {
    id: "Software Engineer",
    label: "Software Engineer",
    available: true,
    tagline: "DSA, core patterns, and clean code reps.",
  },
  {
    id: "Data Analyst",
    label: "Data Analyst",
    available: false,
    tagline: "SQL, metrics, and insight drills.",
  },
  {
    id: "AI Engineer",
    label: "AI Engineer",
    available: false,
    tagline: "Prompts, evals, and RAG reps.",
  },
];

export const ENERGY_MODES: { mode: EnergyMode; duration: string; hint: string }[] = [
  { mode: "Low Energy", duration: "5 min", hint: "Warm-up" },
  { mode: "Normal", duration: "15 min", hint: "Working Set" },
  { mode: "Beast Mode", duration: "25 min", hint: "PR Sprint" },
];

export interface ModuleItem {
  id: string;
  role: TargetRole;
  day: number;
  difficulty: DifficultyTier;
  title: string;
  estimated_minutes: number;
  video_url: string;
  cheat_sheet: string[];
  task_prompt: string;
}

export interface ModulesResponse {
  role: TargetRole | null;
  modules: ModuleItem[];
}

export interface RepHistoryItem {
  id: string;
  module_id: string | null;
  role: TargetRole;
  energy_mode: EnergyMode;
  task_prompt: string;
  user_code: string;
  verdict: Verdict;
  feedback: string;
  confidence_after: number;
  created_at: string;
}

export interface StatsResponse {
  reps_logged: number;
  confidence: number;
  current_streak: number;
  longest_streak: number;
  recent_reps: RepHistoryItem[];
}

export interface RepSubmissionPayload {
  module_id: string | null;
  role: TargetRole;
  task_prompt: string;
  user_code: string;
  energy_mode: EnergyMode;
}

export interface RepReviewResponse {
  id: string;
  module_id: string | null;
  role: TargetRole;
  energy_mode: EnergyMode;
  verdict: Verdict;
  feedback: string;
  confidence_after: number;
  reps_logged: number;
  current_streak: number;
  longest_streak: number;
  created_at: string;
}

export interface ProfileRepItem {
  id: string;
  module_id: string | null;
  module_title: string | null;
  difficulty: DifficultyTier | null;
  role: TargetRole;
  energy_mode: EnergyMode;
  verdict: Verdict;
  confidence_after: number;
  feedback: string;
  created_at: string;
}

export interface ProfileResponse {
  user_id: string;
  email: string | null;
  display_name: string;
  target_role: TargetRole;
  confidence_score: number;
  reps_logged: number;
  passed_reps: number;
  current_streak: number;
  longest_streak: number;
  difficulty_counts: Record<string, number>;
  role_counts: Record<string, number>;
  completed_reps: ProfileRepItem[];
}
