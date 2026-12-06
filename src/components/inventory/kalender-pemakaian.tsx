"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EksporExcel } from "@/components/ekspor-excel";
import { Input } from "@/components/ui/input";
import type { KalenderData } from "@/lib/inventory/types";
import { cn, formatAngka, tanggalIndonesia } from "@/lib/utils";

const bulan = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
const tanggal = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const durasi = (awal: string, akhir: string) => `${tanggal.format(new Date(awal))} – ${tanggal.format(new Date(akhir))}`;
const jenis = ["Semua", "PM & Overhaul", "Estimasi RM", "Rencana Pesanan"] as const;
const gayaSelect = "h-9 rounded-lg border border-border bg-surface px-3 text-sm text-ink";

export function KalenderPemakaian({ data, hariIni, sku }: { data: KalenderData; hariIni: string; sku?: string }) {
  const sekarang = data.periods.findIndex(([awal, akhir]) => hariIni >= awal && hariIni <= akhir);
  const [periodeTerpilih, setPeriodeTerpilih] = useState(() => data.periods[Math.max(0, sekarang)][0]);
  const [filter, setFilter] = useState(0);
  const [mesin, setMesin] = useState("");
  const [cari, setCari] = useState(sku ?? "");
  const [tanggalCari, setTanggalCari] = useState(sekarang < 0 ? data.periods[0][0] : hariIni);
  const posisi = data.periods.findIndex(([awal]) => awal === periodeTerpilih);
  const pilihan = posisi < 0 ? Math.max(0, sekarang) : posisi;
  const [awal, akhir, jumlah] = data.periods[pilihan];
  const bulanAktif = awal.slice(0, 7);
  const periodeTanggalCari = data.periods.findIndex(([dari, sampai]) => tanggalCari >= dari && tanggalCari <= sampai);
  const daftarBulan = [...new Set(data.periods.map(([tanggalMulai]) => tanggalMulai.slice(0, 7)))];
  const daftarMesin = [...new Set(data.components.map(([, bagian]) => bagian))].sort();
  const posisiBulan = daftarBulan.indexOf(bulanAktif);
  const pencarian = cari.trim().toLowerCase();
  const cocok = data.components.map(([nama, bagian]) => (!mesin || bagian === mesin) && nama.toLowerCase().includes(pencarian));
  const tampil = data.components.flatMap(([nama, bagian, satuan], index) => {
    const nilai = jumlah[index];
    if (!cocok[index]) return [];
    if (filter === 0 ? !nilai.some((angka) => angka > 0) : nilai[filter - 1] <= 0) return [];
    return [{ nama, bagian, satuan, nilai }];
  }).sort((a, b) => b.nilai[filter === 0 ? 0 : filter - 1] - a.nilai[filter === 0 ? 0 : filter - 1] || a.nama.localeCompare(b.nama));

  function pindahBulan(value: string) {
    const index = data.periods.findIndex(([tanggalMulai]) => tanggalMulai.startsWith(value));
    if (index >= 0) pilihPeriode(index);
  }

  function pilihPeriode(index: number) {
    setPeriodeTerpilih(data.periods[index][0]);
    setTanggalCari(data.periods[index][0]);
  }

  return (
    <section className="space-y-5" aria-label="Kalender rencana pemakaian">
      <Card>
        <CardHeader className="gap-3 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-base"><CalendarDays aria-hidden className="h-5 w-5 text-brand-dark" /> Kalender rencana pemakaian</CardTitle>
            <div className="flex items-center gap-1.5">
              <button type="button" aria-label="Bulan sebelumnya" disabled={posisiBulan === 0} onClick={() => pindahBulan(daftarBulan[posisiBulan - 1])} className="rounded-lg border border-border p-2 disabled:opacity-40"><ChevronLeft aria-hidden className="h-4 w-4" /></button>
              <select aria-label="Bulan pemakaian" className={gayaSelect} value={bulanAktif} onChange={(e) => pindahBulan(e.target.value)}>
                {daftarBulan.map((value) => <option key={value} value={value}>{bulan.format(new Date(`${value}-01`))}</option>)}
              </select>
              <button type="button" aria-label="Bulan berikutnya" disabled={posisiBulan === daftarBulan.length - 1} onClick={() => pindahBulan(daftarBulan[posisiBulan + 1])} className="rounded-lg border border-border p-2 disabled:opacity-40"><ChevronRight aria-hidden className="h-4 w-4" /></button>
            </div>
          </div>
          <p className="text-sm text-muted">Pilih minggu untuk melihat daftar komponen. Angka pada kartu menunjukkan banyaknya SKU sesuai mesin dan pencarian.</p>
          <label className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
            Cari kebutuhan pada tanggal
            <Input type="date" className="h-9 w-auto" min={data.periods[0][0]} max={data.periods[data.periods.length - 1][1]} value={tanggalCari} onChange={(e) => {
              const value = e.target.value;
              setTanggalCari(value);
              const index = data.periods.findIndex(([dari, sampai]) => value >= dari && value <= sampai);
              if (index >= 0) setPeriodeTerpilih(data.periods[index][0]);
            }} />
          </label>
          {tanggalCari && periodeTanggalCari < 0 && <p role="status" className="text-sm text-muted">Tanggal tersebut di luar cakupan kalender.</p>}
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {data.periods.map(([dari, sampai, seri], index) => dari.startsWith(bulanAktif) && (
            <button key={dari} type="button" aria-pressed={pilihan === index} onClick={() => pilihPeriode(index)} className={cn("rounded-xl border p-3 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand", pilihan === index ? "border-brand/60 bg-brand-light text-brand-dark" : "border-border bg-bg hover:border-brand/50")}>
              <strong className="block">{durasi(dari, sampai)}</strong>
              <span className="mt-1 block text-xs">{["PM", "RM", "Pesan"].map((label, kolom) => `${label} ${seri.filter((nilai, sku) => cocok[sku] && nilai[kolom] > 0).length}`).join(" · ")}</span>
            </button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="gap-3 pb-3">
          <div>
            <CardTitle className="text-base">Kebutuhan komponen ({tampil.length})</CardTitle>
            <p className="mt-1 text-sm text-muted">{tanggalIndonesia(awal)} – {tanggalIndonesia(akhir)}. PM dijadwalkan untuk interval ini. RM adalah estimasi kebutuhan. Pesanan mengikuti tanggal review OP_ORDER.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <EksporExcel file="wares-jadwal-pm" sheets={() => [{
              nama: "Kebutuhan periode",
              kolom: ["Awal periode", "Akhir periode", "Sparepart", "Mesin", "Satuan", "PM terjadwal", "Estimasi RM", "Rencana pesan"],
              baris: tampil.map((r) => [awal, akhir, r.nama, r.bagian, r.satuan, ...r.nilai]),
            }]} />
            <select aria-label="Jenis kebutuhan" className={gayaSelect} value={filter} onChange={(e) => setFilter(Number(e.target.value))}>
              {jenis.map((label, index) => <option key={label} value={index}>{label}</option>)}
            </select>
            <select aria-label="Filter mesin" className={gayaSelect} value={mesin} onChange={(e) => setMesin(e.target.value)}>
              <option value="">Semua mesin</option>{daftarMesin.map((label) => <option key={label}>{label}</option>)}
            </select>
            <Input aria-label="Cari komponen" className="h-9 w-full max-w-xs" placeholder="Cari komponen…" value={cari} onChange={(e) => setCari(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[580px] text-sm">
            <thead className="border-y border-border bg-bg/50 text-left text-xs text-muted">
              <tr><th className="px-4 py-2.5">Komponen</th><th className="px-3 py-2.5">Satuan</th><th className="px-3 py-2.5 text-right">PM terjadwal</th><th className="px-3 py-2.5 text-right">Estimasi RM</th><th className="px-4 py-2.5 text-right">Rencana pesan</th></tr>
            </thead>
            <tbody>
              {tampil.map(({ nama, bagian, satuan, nilai }) => (
                <tr key={nama} className="border-b border-border/60 last:border-0">
                  <td className="px-4 py-2"><Link className="font-semibold text-brand-dark hover:underline" href={`/detail-sku?sku=${encodeURIComponent(nama)}`}>{nama}</Link><span className="block text-xs text-muted">{bagian}</span></td>
                  <td className="px-3 py-2">{satuan}</td>
                  {nilai.map((angka, index) => <td key={index} className="px-3 py-2 text-right tabular-nums">{formatAngka(angka, index === 1 ? 3 : 0)}</td>)}
                </tr>
              ))}
              {tampil.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-muted">Tidak ada komponen yang cocok untuk minggu dan filter ini.</td></tr>}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </section>
  );
}
