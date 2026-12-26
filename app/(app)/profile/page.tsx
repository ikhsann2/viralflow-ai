import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { fdt } from "@/lib/format";
import { ProfileForm } from "@/components/editors";
import { Head } from "@/components/ui";
export const metadata = { title: "Profil" };
export default async function P() {
  const u = await requireUser(), logs = await q<any>("SELECT * FROM audit_logs WHERE user_id=$1 ORDER BY created_at DESC LIMIT 40", [u.id]);
  return <><Head title="Profil" text={u.email} /><div className="grid gap-8 lg:grid-cols-2"><ProfileForm name={u.name} hasPassword={u.has_password} /><section><h2 className="mb-3 text-lg font-bold">Riwayat aktivitas</h2><ul className="panel max-h-[520px] divide-y divide-line overflow-y-auto">{logs.map((x) => <li key={x.id} className="flex justify-between gap-3 px-4 py-3 text-sm"><span><b>{x.action}</b> <span className="text-mute">{x.detail}</span></span><span className="shrink-0 text-mute">{fdt(x.created_at)}</span></li>)}</ul></section></div></>;
}
