import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth";
import { currentUser } from "@/lib/auth";
import { capabilities } from "@/lib/settings";
export const metadata: Metadata = { title: "Atur ulang password" };
export default async function P({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const s = await searchParams, c = await capabilities();
  if (await currentUser()) redirect("/dashboard");
  return <><h1 className="mb-6 text-2xl font-bold">Atur ulang password</h1><AuthForm mode="forgot" token={s.token} google={c.google} smtp={c.smtp} error={s.error === "google" ? "Masuk dengan Google tidak berhasil. Coba lagi." : ""} /></>;
}
