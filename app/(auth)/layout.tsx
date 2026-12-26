import Link from "next/link";
import { Logo } from "@/components/ui";
export default function L({ children }: { children: React.ReactNode }) { return <main className="grid min-h-dvh place-items-center px-4 py-10"><div className="w-full max-w-[400px]"><Link href="/" className="mb-8 inline-block"><Logo /></Link>{children}</div></main>; }
