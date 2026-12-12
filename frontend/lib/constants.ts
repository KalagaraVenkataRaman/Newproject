import type { Crop, LanguageCode } from "@/types";

export const BRAND = {
  name: "AgriSmart AI",
  tagline: "Smart Farming. Healthy Crops. Better Future.",
  headline: "Your Smart Farming Partner.",
} as const;

export const LANGUAGES: { code: LanguageCode; label: string; native: string }[] = [
  { code: "en", label: "English", native: "English" },
  { code: "hi", label: "Hindi", native: "हिन्दी" },
  { code: "te", label: "Telugu", native: "తెలుగు" },
];

/**
 * The 15 initial crop categories. Mirrors database/migrations/002_seed_crops.sql.
 * This list is a static fallback for marketing pages; the app reads crops from the API,
 * and AI-detection availability comes from model_versions, never from this list.
 */
export const INITIAL_CROPS: Pick<Crop, "slug" | "name_en" | "name_hi" | "name_te">[] = [
  { slug: "rice", name_en: "Rice / Paddy", name_hi: "धान", name_te: "వరి" },
  { slug: "tomato", name_en: "Tomato", name_hi: "टमाटर", name_te: "టమాటా" },
  { slug: "chilli", name_en: "Chilli", name_hi: "मिर्च", name_te: "మిరప" },
  { slug: "cotton", name_en: "Cotton", name_hi: "कपास", name_te: "పత్తి" },
  { slug: "papaya", name_en: "Papaya", name_hi: "पपीता", name_te: "బొప్పాయి" },
  { slug: "mango", name_en: "Mango", name_hi: "आम", name_te: "మామిడి" },
  { slug: "banana", name_en: "Banana", name_hi: "केला", name_te: "అరటి" },
  { slug: "potato", name_en: "Potato", name_hi: "आलू", name_te: "బంగాళాదుంప" },
  { slug: "wheat", name_en: "Wheat", name_hi: "गेहूँ", name_te: "గోధుమ" },
  { slug: "maize", name_en: "Maize", name_hi: "मक्का", name_te: "మొక్కజొన్న" },
  { slug: "groundnut", name_en: "Groundnut", name_hi: "मूंगफली", name_te: "వేరుశనగ" },
  { slug: "sugarcane", name_en: "Sugarcane", name_hi: "गन्ना", name_te: "చెరకు" },
  { slug: "soybean", name_en: "Soybean", name_hi: "सोयाबीन", name_te: "సోయాబీన్" },
  { slug: "grapes", name_en: "Grapes", name_hi: "अंगूर", name_te: "ద్రాక్ష" },
  { slug: "onion", name_en: "Onion", name_hi: "प्याज", name_te: "ఉల్లిపాయ" },
];

export const UPLOAD_LIMITS = {
  maxBytes: 8 * 1024 * 1024,
  acceptedTypes: ["image/jpeg", "image/png", "image/webp"] as const,
  minDimension: 224,
} as const;

export const AI_DISCLAIMER =
  "AI results are preliminary and can be wrong. Confirm important decisions — especially any pesticide use — with a qualified agricultural officer or your nearest Krishi Vigyan Kendra.";
