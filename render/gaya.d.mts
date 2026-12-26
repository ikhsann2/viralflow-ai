type Peta = Record<string, string>;
export const ANIM: Peta, TRANSISI: Peta, LATAR: Peta, FONT: Peta, SOROT: Peta, ENERGI: Peta;
export const GAYA: Record<string, { nama: string; untuk: string; anim: string[]; transisi: string[]; latar: string[]; font: string; sorot: string[]; energi: string; musik: string }>;
export function sarankan(text: string): string;
export function susun(s: { gaya?: string; anim?: string[]; transisi?: string[]; latar?: string[]; font?: string; sorot?: string[]; energi?: string }, text: string): { gaya: string; anim: string[]; transisi: string[]; latar: string[]; font: string; sorot: string[]; energi: string; musik: string; seed: number };
