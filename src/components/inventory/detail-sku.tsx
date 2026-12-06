"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { EksporExcel } from "@/components/ekspor-excel";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/inventory/status-badge";
import type { DetailSkuRow, SumberData } from "@/lib/inventory/types";
import { cn, formatAngka } from "@/lib/utils";

function badgeKriteria(k: string) {
  const u = k.toUpperCase();
  if (u === "CRITICAL") return "bg-destructive/15 text-destructive border-destructive/30";
  if (u === "ESSENTIAL") return "bg-gold/20 text-gold-ink border-gold/40";
  return "bg-brand-light text-brand-dark border-transparent";
}

export function DetailSkuView({
  rows,
  sumber,
  minggu,
  awal,
}: {
  rows: DetailSkuRow[];
  sumber: SumberData;
  minggu: number[];
  awal?: string;
}) {
  const [cari, setCari] = useState(awal ?? "");
  const [skuAktif, setSkuAktif] = useState(() => rows.find((row) => row.sparepart === awal)?.no);
  const [hanyaRm, setHanyaRm] = useState(false);
  const [mesin, setMesin] = useState("SEMUA");
  const [kriteria, setKriteria] = useState("SEMUA");
  const [pola, setPola] = useState("SEMUA");
  const detail = rows.find((row) => row.no === skuAktif);

  const daftarMesin = useMemo(
    () => ["SEMUA", ...Array.from(new Set(rows.map((r) => r.mesin)))],
    [rows]
  );

  const terfilter = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return rows
      .filter((r) => (mesin === "SEMUA" ? true : r.mesin === mesin))
      .filter((r) => (kriteria === "SEMUA" ? true : r.kriteria.toUpperCase() === kriteria))
      .filter((r) => (pola === "SEMUA" ? true : r.pola === pola))
      .filter((r) => !hanyaRm || r.totalKeluar35 > 0)
      .filter((r) => (q === "" ? true : r.sparepart.toLowerCase().includes(q)));
  }, [rows, cari, mesin, kriteria, pola, hanyaRm]);

  return (
    <div className="space-y-6">
      <header>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold text-ink">Detail SKU</h1>
          <span
            className={cn(
              "inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium",
              sumber === "sheets"
                ? "border-brand/30 bg-brand-light text-brand-dark"
                : "border-gold/40 bg-gold/15 text-gold-ink"
            )}
          >
            Sumber: {sumber === "sheets" ? "Google Sheets" : "fixture (Excel)"}
          </span>
        </div>
        <p className="mt-1 text-sm text-muted">
          Rekomendasi stok dan pemakaian RM historis selama {minggu.length} minggu per SKU.
        </p>
      </header>

      <div id="pemakaian-rm" className="scroll-mt-20">{detail && <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Pemakaian RM mingguan · {detail.sparepart}</CardTitle>
          <p className="text-sm text-muted">DATA_DEMAND (RM) · {detail.mesin} · satuan {detail.satuan || "sesuai spreadsheet"}</p>
          <Link href={`/jadwal-pm?sku=${encodeURIComponent(detail.sparepart)}`} className="text-sm font-semibold text-brand-dark hover:underline">Lihat kebutuhan komponen di kalender</Link>
        </CardHeader>
        <CardContent>
          {detail.demand35.length ? <>
            <dl className="mb-4 grid grid-cols-3 gap-2 text-sm">
              <div className="rounded-lg border border-border p-2"><dt className="text-muted">Total</dt><dd className="font-semibold">{formatAngka(detail.totalKeluar35, 2)}</dd></div>
              <div className="rounded-lg border border-border p-2"><dt className="text-muted">Rata-rata per minggu</dt><dd className="font-semibold">{formatAngka(detail.rataPerMinggu, 3)}</dd></div>
              <div className="rounded-lg border border-border p-2"><dt className="text-muted">Puncak mingguan</dt><dd className="font-semibold">{formatAngka(Math.max(...detail.demand35), 2)}</dd></div>
            </dl>
            <dl className="grid grid-cols-4 gap-2 sm:grid-cols-7 lg:grid-cols-12" aria-label="Jumlah pemakaian per minggu">
              {minggu.map((nomor, index) => <div className="rounded-lg bg-bg px-2 py-2 text-center" key={nomor}><dt className="text-xs text-muted">Minggu {nomor}</dt><dd className="text-sm font-semibold tabular-nums">{detail.demand35[index] === undefined ? "—" : formatAngka(detail.demand35[index], 2)}</dd></div>)}
            </dl>
          </> : <p className="text-sm text-muted">Riwayat mingguan SKU ini belum tersedia di spreadsheet.</p>}
        </CardContent>
      </Card>}</div>

      <Card>
        <CardHeader className="gap-3 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Daftar SKU ({terfilter.length})</CardTitle>
            <EksporExcel file="wares-detail-sku" sheets={() => [
              { nama: "Daftar SKU", kolom: ["Sparepart", "Mesin", "Satuan", "Kriteria", "Pola", "ROP", "Safety stock", "Total RM", "Rata-rata per minggu", "Status"], baris: terfilter.map((r) => [r.sparepart, r.mesin, r.satuan, r.kriteria, r.pola, r.ropRekomendasi, r.ssRekomendasi, r.demand35.length ? r.totalKeluar35 : null, r.demand35.length ? r.rataPerMinggu : null, r.status]) },
              { nama: "Pemakaian mingguan", kolom: ["Sparepart", "Mesin", "Satuan", ...minggu.map((m) => `Minggu ${m}`)], baris: terfilter.map((r) => [r.sparepart, r.mesin, r.satuan, ...minggu.map((_, i) => r.demand35[i] ?? null)]) },
            ]} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Input
              placeholder="Cari sparepart…"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              className="h-9 w-full max-w-xs"
            />
            <Pilih nilai={mesin} set={setMesin} opsi={daftarMesin} />
            <Pilih nilai={kriteria} set={setKriteria} opsi={["SEMUA", "CRITICAL", "ESSENTIAL"]} />
            <Pilih nilai={pola} set={setPola} opsi={["SEMUA", "Intermittent", "Lumpy"]} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={hanyaRm} onChange={(e) => setHanyaRm(e.target.checked)} /> Pernah dipakai untuk RM</label>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-y border-border bg-bg/50 text-left text-xs uppercase tracking-wide text-muted">
                <th className="px-4 py-2.5 font-medium">Sparepart</th>
                <th className="px-3 py-2.5 font-medium">Kriteria</th>
                <th className="px-3 py-2.5 font-medium">Pola</th>
                <th className="px-3 py-2.5 text-right font-medium">ROP</th>
                <th className="px-3 py-2.5 text-right font-medium">SS</th>
                <th className="px-3 py-2.5 text-right font-medium">Total RM ({minggu.length} minggu)</th>
                <th className="px-3 py-2.5 text-right font-medium">Rata-rata / minggu</th>
                <th className="px-4 py-2.5 font-medium">Pemakaian mingguan</th>
              </tr>
            </thead>
            <tbody>
              {terfilter.map((r) => (
                <tr key={r.no} className="border-b border-border/50 last:border-0 hover:bg-bg/40">
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-ink">{r.sparepart}</div>
                    <div className="text-xs text-muted">{r.mesin}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={cn(
                        "inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold",
                        badgeKriteria(r.kriteria)
                      )}
                    >
                      {r.kriteria || "—"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-muted">{r.pola || "—"}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-semibold">
                    {formatAngka(r.ropRekomendasi)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {formatAngka(r.ssRekomendasi, 2)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {r.demand35.length ? `${formatAngka(r.totalKeluar35, 2)} ${r.satuan}` : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{r.demand35.length ? formatAngka(r.rataPerMinggu, 3) : "—"}</td>
                  <td className="px-4 py-2.5">
                    <div className="space-y-2">
                      <RingkasanMingguan jumlah={r.demand35} minggu={minggu} satuan={r.satuan} />
                      <div className="flex flex-wrap items-center gap-2">
                        {r.demand35.length > 0 && <a href="#pemakaian-rm" onClick={() => setSkuAktif(r.no)} className="rounded-md border border-border px-2 py-1.5 text-xs font-semibold text-brand-dark hover:underline" aria-label={`Lihat pemakaian mingguan ${r.sparepart}`}>Lihat per minggu</a>}
                        <StatusBadge status={r.status} />
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
              {terfilter.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-muted">
                    Tidak ada SKU yang cocok dengan filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function RingkasanMingguan({ jumlah, minggu, satuan }: { jumlah: number[]; minggu: number[]; satuan: string }) {
  if (!jumlah.length) return <span className="text-xs text-muted">Data mingguan belum tersedia</span>;

  const terpakai = minggu.flatMap((nomor, index) => jumlah[index] ? [{ nomor, nilai: jumlah[index] }] : []);
  if (!terpakai.length) return <span className="text-xs text-muted">0 {satuan} selama {jumlah.length} minggu</span>;

  return (
    <ul className="flex flex-wrap items-center gap-1.5 text-xs" aria-label="Minggu dengan pemakaian">
      {terpakai.slice(0, 3).map(({ nomor, nilai }) => (
        <li key={nomor} className="rounded-md border border-border bg-bg px-2 py-1 whitespace-nowrap">
          <span className="text-muted">Minggu {nomor}</span>{" "}
          <strong className="tabular-nums text-ink">{formatAngka(nilai, 2)} {satuan}</strong>
        </li>
      ))}
      {terpakai.length > 3 && <li className="text-muted">+{terpakai.length - 3} minggu</li>}
    </ul>
  );
}

function Pilih({
  nilai,
  set,
  opsi,
}: {
  nilai: string;
  set: (v: string) => void;
  opsi: string[];
}) {
  return (
    <select
      value={nilai}
      onChange={(e) => set(e.target.value)}
      className="h-9 rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/40"
    >
      {opsi.map((o) => (
        <option key={o} value={o}>
          {o === "SEMUA" ? "Semua" : o}
        </option>
      ))}
    </select>
  );
}
