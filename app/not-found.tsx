import Link from "next/link";
export default function N() { return <main className="grid min-h-dvh place-items-center p-6 text-center"><div><h1 className="text-2xl font-bold">Halaman tidak ditemukan</h1><p className="mt-2 text-mute">Mungkin sudah dihapus, atau alamatnya salah.</p><Link href="/dashboard" className="btn btn-main mt-5">Ke dashboard</Link></div></main>; }
