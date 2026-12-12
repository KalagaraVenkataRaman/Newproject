/**
 * General seasonal guidance for Indian cropping seasons. Broad, widely-taught
 * extension practices only — no product names or doses.
 */
export interface SeasonTip {
  season: string;
  period: string;
  tips: string[];
}

export function seasonFor(date = new Date()): SeasonTip {
  const m = date.getMonth() + 1; // 1–12
  if (m >= 6 && m <= 9)
    return {
      season: "Kharif season",
      period: "June – September",
      tips: [
        "Keep field drains open so water doesn't stand around roots after heavy rain.",
        "Walk your field every week after rains and check the underside of leaves.",
        "Use certified seed from a trusted source for late sowings.",
      ],
    };
  if (m === 10 || m === 11)
    return {
      season: "Kharif harvest · Rabi sowing",
      period: "October – November",
      tips: [
        "Harvest at maturity and dry grain well before storing it.",
        "Get your soil tested before rabi sowing — your local Soil Health Card lab can help.",
        "Remove and destroy crop residue that showed disease, rather than leaving it in the field.",
      ],
    };
  if (m === 12 || m <= 2)
    return {
      season: "Rabi season",
      period: "December – February",
      tips: [
        "On very cold nights, a light irrigation can help protect crops from frost.",
        "Foggy, humid spells keep leaves wet — inspect crops closely during these periods.",
        "Irrigate at critical growth stages rather than on a fixed schedule.",
      ],
    };
  return {
    season: "Zaid / summer",
    period: "March – May",
    tips: [
      "Irrigate early morning or evening to reduce water loss in the heat.",
      "Mulching helps the soil hold moisture through hot days.",
      "Deep summer ploughing of empty fields exposes soil pests to the sun.",
    ],
  };
}
