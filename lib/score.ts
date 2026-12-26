export const FACTORS = {
  trend_momentum: ["Momentum tren", 20], audience_relevance: ["Relevansi audiens", 15], hook_strength: ["Kekuatan hook", 20],
  originality: ["Orisinalitas", 10], engagement_signals: ["Sinyal engagement", 10], competition: ["Ruang persaingan", 5],
  storytelling: ["Potensi cerita", 10], platform_fit: ["Kecocokan platform", 10],
} as const;
export type Factor = keyof typeof FACTORS;
export type Scores = Record<Factor, number | null>;
/** Rata-rata berbobot. Faktor tanpa data tidak ikut dihitung. */
export function totalScore(s: Partial<Scores>): number | null {
  let sum = 0, w = 0;
  for (const k of Object.keys(FACTORS) as Factor[]) {
    const v = s[k];
    if (v === null || v === undefined) continue;
    sum += Math.min(100, Math.max(0, v)) * FACTORS[k][1]; w += FACTORS[k][1];
  }
  return w ? Math.round(sum / w) : null;
}
export const scoreLabel = (n: number) => (n >= 90 ? "Sangat menjanjikan" : n >= 75 ? "Menjanjikan" : n >= 60 ? "Cukup potensial" : "Perlu pengembangan");
