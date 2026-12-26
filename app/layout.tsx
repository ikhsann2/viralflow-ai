import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
const jakarta = localFont({ variable: "--font-jakarta", src: [
  { path: "./fonts/PlusJakartaSans_400Regular.ttf", weight: "400" }, { path: "./fonts/PlusJakartaSans_500Medium.ttf", weight: "500" },
  { path: "./fonts/PlusJakartaSans_600SemiBold.ttf", weight: "600" }, { path: "./fonts/PlusJakartaSans_700Bold.ttf", weight: "700" }, { path: "./fonts/PlusJakartaSans_800ExtraBold.ttf", weight: "800" } ] });
export const metadata: Metadata = { title: { default: "ViralFlow AI", template: "%s - ViralFlow AI" }, description: "Riset tren, tulis ide, edit video, dan rencanakan konten TikTok dan Instagram dalam satu tempat." };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="id" className={jakarta.variable}><body>{children}</body></html>;
}
