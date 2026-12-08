export type Role = "athlete" | "coach" | "admin";

export interface Profile {
  id: string;
  full_name: string | null;
  email?: string | null;
  role: Role;
  sex?: "homme" | "femme" | null;
  birth_date?: string | null;
  height_cm?: number | null;
  main_sport?: string | null;
  invite_code?: string | null;
  avatar_url?: string | null;
  phone?: string | null;
  city?: string | null;
  level?: string | null;
  experience_years?: number | null;
  sessions_per_week?: number | null;
  goals?: string | null;
  other_sports?: string | null;
  emergency_name?: string | null;
  emergency_phone?: string | null;
  onboarded_at?: string | null;
}

export interface AthleteHealth {
  user_id: string;
  qaap: Record<string, boolean>;
  conditions: string | null;
  injuries: string | null;
  surgeries: string | null;
  medications: string | null;
  allergies: string | null;
  contraindications: string | null;
  pain_now: string | null;
  doctor_name: string | null;
  certificate_date: string | null;
  other: string | null;
  share_with_coach: boolean;
  updated_at: string;
}

export interface Exercise {
  id: string;
  name: string;
  sports: string[];
  level: string;
  description: string | null;
  instructions: string[];
  simplifications: string[];
  progressions: string[];
  key_points: string[];
  success_criteria: string[];
  common_mistakes: string[];
  primary_muscles: string[];
  secondary_muscles: string[];
  equipment: string[];
  video_url: string | null;
  image_url: string | null;
  court_diagram?: { template: string; format?: string; notes?: string } | null;
}

export type SessionStatus = "prevue" | "faite" | "annulee";

export interface WorkoutSession {
  id: string;
  user_id: string;
  title: string;
  date: string;
  sport: string | null;
  duration_min: number | null;
  rpe: number | null;
  status: SessionStatus;
  notes: string | null;
  created_by?: string | null;
}

export interface SessionExercise {
  id: string;
  session_id: string;
  exercise_id: string | null;
  custom_name: string | null;
  position: number;
  sets: number | null;
  reps: string | null;
  load: string | null;
  rest_sec: number | null;
  notes: string | null;
  done: boolean;
  set_logs?: SetLog[] | null;
  block_id?: string | null;
  quality?: string | null;
  intensity_type?: string | null;
  intensity_value?: number | null;
  tempo?: string | null;
  exercises?: { id: string; name: string } | null;
}

export interface SetLog {
  reps: string;
  load: string;
  rpe?: string;
  done: boolean;
}

export interface SessionBlock {
  id: string;
  session_id: string;
  position: number;
  name: string | null;
  format: string;
  duration_sec: number | null;
  interval_sec: number | null;
  work_sec: number | null;
  rest_sec: number | null;
  rounds: number | null;
  cap_sec: number | null;
  description: string | null;
  score: string | null;
}

export interface BodyMeasurement {
  id: string;
  date: string;
  weight_kg: number | null;
  body_fat_pct: number | null;
  muscle_pct: number | null;
  water_pct: number | null;
  neck_cm: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  hips_cm: number | null;
  arm_cm: number | null;
  thigh_cm: number | null;
  calf_cm: number | null;
  notes: string | null;
}

export interface SleepLog {
  id: string;
  date: string;
  bedtime: string | null;
  wake_time: string | null;
  duration_min: number | null;
  quality: number | null;
  awakenings: number | null;
  notes: string | null;
}

export interface NutritionProfile {
  user_id: string;
  goal: "perte" | "maintien" | "prise";
  activity_level: "sedentaire" | "leger" | "modere" | "eleve" | "tres_eleve";
  morphology: "ectomorphe" | "mesomorphe" | "endomorphe";
  sport_type: "force" | "endurance" | "mixte";
  custom_kcal: number | null;
}

export interface Food {
  id: string;
  name: string;
  kcal_100g: number;
  protein_100g: number;
  carbs_100g: number;
  fat_100g: number;
  owner_id: string | null;
}

export type Meal = "petit_dejeuner" | "dejeuner" | "collation" | "diner";

export interface FoodLog {
  id: string;
  date: string;
  meal: Meal;
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

// ---------- Phase II ----------
export interface TrainingGroup {
  id: string;
  coach_id: string;
  name: string;
  description: string | null;
  sport: string | null;
}

export interface GroupSession {
  id: string;
  group_id: string;
  title: string;
  date: string;
  start_time: string | null;
  plan: string | null;
  coach_notes: string | null;
}

export type AttendanceStatus = "present" | "absent" | "excuse" | "retard";

export interface Attendance {
  group_session_id: string;
  athlete_id: string;
  status: AttendanceStatus;
  comment: string | null;
}

export interface SessionComment {
  id: string;
  session_id: string;
  author_id: string;
  body: string;
  created_at: string;
}

export interface RosterMember {
  id: string;
  coach_id: string;
  full_name: string;
  level: string | null;
  birth_year: number | null;
  parent_contact: string | null;
}

export interface CoachNote {
  id: string;
  coach_id: string;
  athlete_id: string | null;
  roster_id: string | null;
  body: string;
  visible_to_athlete: boolean;
  created_at: string;
}
