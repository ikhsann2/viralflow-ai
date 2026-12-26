import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { APP_URL, secureCookie } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";
import { ApiError, open } from "@/lib/http";
export const GET = open(async () => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) throw new ApiError(503, "Google Sign-In belum dikonfigurasi.");
  const state = randomToken();
  (await cookies()).set("vf_oauth", state, { httpOnly: true, sameSite: "lax", secure: secureCookie(), path: "/", maxAge: 600 });
  return NextResponse.redirect("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: `${APP_URL()}/api/auth/google/callback`, response_type: "code", scope: "openid email profile", state }));
});
