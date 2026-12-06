import Link from "next/link";
import { EksporExcel } from "@/components/ekspor-excel";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";
import { isLocalFinalMode } from "@/lib/local-mode";
import { bisaLihatBiaya, peranDariProfile } from "@/lib/roles";

export const metadata = { title: "Panduan WARES" };

export default async function PanduanPage() {
  const profile = await requireProfile();
  const baca = isLocalFinalMode();
  const panduan = [
    { href: "/jadwal-pm", label: "Cari kebutuhan berdasarkan tanggal", langkah: "Pilih tanggal, mesin, dan jenis kebutuhan di Jadwal PM. Cari nama SKU untuk melihat jumlah PM, estimasi RM, dan rencana pesan pada minggu yang sama." },
    { href: "/detail-sku", label: "Telusuri riwayat pemakaian", langkah: "Masukkan nama sparepart di Detail SKU. Buka Lihat per minggu untuk melihat jumlah RM mingguan, total, dan rata-ratanya." },
    { href: "/stok", label: "Cek stok sebelum membuat permintaan", langkah: "Cocokkan nama, satuan, dan stok pada Informasi Stok. Pada Buat Permintaan, pilih kelompok mesin dan material. Isi tujuan pekerjaan serta jumlah yang diperlukan." },
    ...(bisaLihatBiaya(peranDariProfile(profile)) ? [{ href: "/biaya", label: "Telusuri holding cost", langkah: "Buka Biaya & Evaluasi lalu cari komponen. Periksa biaya acuan dan estimasi tahunan pada stok fisik masing-masing komponen." }] : []),
  ];

  return <div className="space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h1>Panduan WARES</h1><p className="mt-1 text-sm text-muted">Langkah penggunaan fitur inventaris dan permintaan.</p></div>
      <EksporExcel file="wares-panduan" sheets={[{
        nama: "Panduan", kolom: ["Kebutuhan", "Langkah penggunaan", "Halaman"],
        baris: panduan.map(({ label, langkah, href }) => [label, langkah, href]),
      }]} />
    </header>
    {baca && <p className="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-muted">Mode baca spreadsheet final aktif. Penyimpanan permintaan dan stok belum tersedia pada mode ini.</p>}
    <div className="grid gap-4 md:grid-cols-2">
      {panduan.map(({ href, label, langkah }) => <Card key={href}><CardHeader className="pb-2"><CardTitle className="text-base">{label}</CardTitle></CardHeader><CardContent className="space-y-3 text-sm"><p className="text-muted">{langkah}</p><Link href={href} className="font-semibold text-brand-dark hover:underline">Buka fitur</Link></CardContent></Card>)}
    </div>
  </div>;
}
