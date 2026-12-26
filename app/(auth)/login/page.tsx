import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth";
import { currentUser } from "@/lib/auth";
import { capabilities } from "@/lib/settings";
export const metadata: Metadata = { title: "Masuk" };
export default async function P({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const s = await searchParams, c = await capabilities();
  if (await currentUser()) redirect("/dashboard");
  return <><h1 className="mb-6 text-2xl font-bold">Masuk</h1><AuthForm mode="login" token={s.token} google={c.google} smtp={c.smtp} error={s.error === "google" ? "Masuk dengan Google tidak berhasil. Coba lagi." : ""} /></>;
}
