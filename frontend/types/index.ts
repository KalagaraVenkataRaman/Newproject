// Shared domain types. Mirror backend/app/schemas/*.py.

export type LanguageCode = "en" | "hi" | "te";
export type UserRole = "farmer" | "expert" | "admin";
export type ReportStatus = "processing" | "completed" | "uncertain" | "rejected" | "failed";
/** likely: calibrated top-1 above validated threshold; possible: retake/consult; unsure: no usable prediction */
export type ConfidenceBand = "likely" | "possible" | "unsure";

export interface ApiErrorBody {
  error: { code: string; message: string; details?: { field: string; message: string }[] | unknown };
}

export interface TokenResponse {
  access_token: string | null;
  token_type: "bearer";
  expires_in: number | null;
  requires_email_confirmation: boolean;
}

export interface FarmerProfile {
  phone: string | null;
  village: string | null;
  district: string | null;
  state: string | null;
  pincode: string | null;
  latitude: number | null;
  longitude: number | null;
  preferred_language: LanguageCode;
  farm_size_acres: number | null;
  farming_interests: string[];
}

export interface Me {
  id: string;
  email: string | null;
  full_name: string | null;
  role: UserRole;
  farmer: FarmerProfile;
  profile_completion: number;
}

export type ProfileUpdate = Partial<Omit<FarmerProfile, "preferred_language">> & {
  full_name?: string;
  preferred_language?: LanguageCode;
};

export interface Crop {
  id: string;
  slug: string;
  name_en: string;
  name_hi: string | null;
  name_te: string | null;
  scientific_name: string | null;
  /** true only if a validated production model exists for this crop */
  ai_detection_available: boolean;
  model_version: string | null;
}

export interface NotificationItem {
  id: string;
  kind: "diagnosis" | "weather" | "consultation" | "system" | "tip";
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

export interface CountItem {
  key: string;
  label: string;
  count: number;
}

export interface RecentReport {
  id: string;
  crop_name: string | null;
  status: ReportStatus;
  confidence_band: ConfidenceBand | null;
  top_label: string | null;
  created_at: string;
}

export interface Dashboard {
  total_reports: number;
  reports_this_month: number;
  by_status: CountItem[];
  by_crop: CountItem[];
  recent_reports: RecentReport[];
  unread_notifications: number;
  notifications: NotificationItem[];
  ai_supported_crops: number;
  total_crops: number;
}

export interface WeatherDay {
  date: string;
  temp_max_c: number | null;
  temp_min_c: number | null;
  rain_mm: number | null;
  rain_probability: number | null;
}

export interface Weather {
  provider: string;
  fetched_at: string;
  latitude: number;
  longitude: number;
  temperature_c: number | null;
  humidity_pct: number | null;
  wind_kmh: number | null;
  precipitation_mm: number | null;
  condition: string;
  daily: WeatherDay[];
  advice: { level: "info" | "caution"; title: string; detail: string }[];
}

export type Likelihood = "likely" | "possible" | "unlikely";

export interface PhotoAnalysis {
  engine: string;
  is_plant: boolean;
  crop_matches: boolean;
  detected_crop: string | null;
  image_issue: string | null;
  summary: string;
  overall_confidence: ConfidenceBand;
  possible_conditions: { name: string; name_en: string; likelihood: Likelihood; reasoning: string }[];
  visible_symptoms: string[];
  recommended_checks: string[];
  management: string[];
  prevention: string[];
  chemical_note: string;
  when_to_get_expert: string;
  language: LanguageCode;
}

export interface DetectResult {
  status: "rejected" | "model_unavailable" | "completed";
  message: string;
  crop: Crop;
  analysis: PhotoAnalysis | null;
  report_id: string | null;
  quality: { width: number; height: number; blur_score: number; brightness: number; passed: boolean; problems: string[] };
}

export interface Health {
  status: "ok";
  version: string;
  environment: string;
  auth_provider: "local" | "supabase";
}
