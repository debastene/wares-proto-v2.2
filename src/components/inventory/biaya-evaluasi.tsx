"use client";

import { useMemo, useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EksporExcel } from "@/components/ekspor-excel";
import { Input } from "@/components/ui/input";
import type { BiayaSimpanSku, OpRencana, SumberData } from "@/lib/inventory/types";
import { cn, formatAngka, formatRupiah, tanggalIndonesia } from "@/lib/utils";

export function BiayaEvaluasiView({
  data,
  sumber,
  biayaSimpan,
}: {
  data: OpRencana;
  sumber: SumberData;
  biayaSimpan?: BiayaSimpanSku[];
}) {
  const { params, ringkasan, items } = data;
  const [cari, setCari] = useState("");

  // Biaya simpan & nilai stok bisa diturunkan per SKU; biaya PESAN bersifat
  // per-PO (per review yang memesan), jadi sengaja TIDAK dibagi per SKU.
  const baris = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return items
      .map((it) => ({
        ...it,
        nilaiPesSku: it.dipesanTahunAcuan * it.harga,
        biayaSimpanSku: it.rataStok * it.biayaSimpanUnit,
      }))
      .filter((r) => (q === "" ? true : r.nama.toLowerCase().includes(q)))
      .sort((a, b) => b.biayaSimpanSku - a.biayaSimpanSku);
  }, [items, cari]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Biaya &amp; Evaluasi</h1>
          <p className="mt-1 text-sm text-muted">
            Evaluasi kebijakan (R,S) untuk tahun acuan {params.tahunAcuan}: nilai stok,
            biaya pesan + simpan.
          </p>
        </div>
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
      </header>

      {biayaSimpan !== undefined && <HoldingCost rows={biayaSimpan} totalSku={items.length} />}

      {/* Parameter kebijakan */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Parameter kebijakan</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3 lg:grid-cols-4">
          <Param label="Periode review R" nilai={`${formatAngka(params.periodeReviewHari)} hari`} />
          <Param label="Service level" nilai={`${formatAngka(params.serviceLevel * 100)}%`} />
          <Param label="Biaya pesan / PO" nilai={formatRupiah(params.biayaPesanK)} />
          <Param label="Biaya simpan / tahun" nilai={`${formatAngka(params.biayaSimpanTahun * 100)}%`} />
          <Param label="Mulai review" nilai={tanggalIndonesia(params.tanggalReviewPertama)} />
          <Param label="Akhir horizon" nilai={tanggalIndonesia(params.akhirHorizon)} />
          <Param label="Tahun acuan" nilai={String(params.tahunAcuan)} />
          <Param label="Jumlah review" nilai={formatAngka(params.jumlahReview)} />
        </CardContent>
      </Card>

      {/* Ringkasan biaya tahun acuan */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KartuBiaya label="Jumlah PO" nilai={formatAngka(ringkasan.jumlahPO)} />
        <KartuBiaya label="Total unit dipesan" nilai={formatAngka(ringkasan.totalUnitDipesan)} />
        <KartuBiaya label="Nilai pesanan" nilai={formatRupiah(ringkasan.nilaiPesanan)} />
        <KartuBiaya label="Biaya pesan" nilai={formatRupiah(ringkasan.biayaPesan)} />
        <KartuBiaya label="Rata-rata nilai stok" nilai={formatRupiah(ringkasan.rataNilaiStok)} />
        <KartuBiaya label="Biaya simpan" nilai={formatRupiah(ringkasan.biayaSimpan)} />
        <KartuBiaya
          label="Biaya pesan + simpan"
          nilai={formatRupiah(ringkasan.biayaPesanSimpan)}
          sorot
        />
        <KartuBiaya
          label="Kejadian kekurangan"
          nilai={`${formatAngka(ringkasan.kejadianKekurangan)} SKU`}
        />
      </div>

      {/* Tabel biaya per SKU */}
      <Card>
        <CardHeader className="gap-3 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Biaya pada periode evaluasi</CardTitle>
            <EksporExcel file="wares-biaya-evaluasi" sheets={() => [
              { nama: "Ringkasan", kolom: ["Tahun acuan", "Jumlah PO", "Unit dipesan", "Nilai pesanan (Rp)", "Biaya pesan (Rp)", "Biaya simpan (Rp)"], baris: [[params.tahunAcuan, ringkasan.jumlahPO, ringkasan.totalUnitDipesan, ringkasan.nilaiPesanan, ringkasan.biayaPesan, ringkasan.biayaSimpan]] },
              { nama: "Biaya per SKU", kolom: ["Sparepart", "Mesin", "Satuan", "Harga (Rp/unit)", "Nilai pesanan (Rp)", "Biaya simpan (Rp)"], baris: baris.map((r) => [r.nama, r.bagian, r.satuan, r.harga, r.nilaiPesSku, r.biayaSimpanSku]) },
            ]} />
          </div>
          <Input
            placeholder="Cari sparepart…"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            className="h-9 w-full max-w-xs"
          />
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[840px] text-sm">
            <thead>
              <tr className="border-y border-border bg-bg/50 text-left text-xs uppercase tracking-wide text-muted">
                <th className="px-4 py-2.5 font-medium">Sparepart</th>
                <th className="px-3 py-2.5 text-right font-medium">Harga/unit</th>
                <th className="px-3 py-2.5 text-right font-medium">Nilai pesanan</th>
                <th className="px-4 py-2.5 text-right font-medium">Biaya simpan/thn</th>
              </tr>
            </thead>
            <tbody>
              {baris.map((r) => (
                <tr key={r.no} className="border-b border-border/50 last:border-0 hover:bg-bg/40">
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-ink">{r.nama}</div>
                    <div className="text-xs text-muted">{r.bagian}</div>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatRupiah(r.harga)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatRupiah(r.nilaiPesSku)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-semibold">{formatRupiah(r.biayaSimpanSku)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function HoldingCost({ rows, totalSku }: { rows: BiayaSimpanSku[]; totalSku: number }) {
  const [cari, setCari] = useState("");
  const biayaStok = (row: BiayaSimpanSku) => Math.max(row.stok, 0) * row.perUnit;
  const acuan = rows.reduce((total, row) => total + row.acuan, 0);
  const estimasi = rows.reduce((total, row) => total + biayaStok(row), 0);
  const tampil = rows.filter((row) => `${row.nama} ${row.mesin}`.toLowerCase().includes(cari.trim().toLowerCase()))
    .sort((a, b) => biayaStok(b) - biayaStok(a) || a.nama.localeCompare(b.nama));

  return <section className="space-y-3" aria-labelledby="holding-cost">
    <h2 id="holding-cost" className="text-lg font-semibold">Holding cost</h2>
    <p className="text-sm text-muted">COST menyimpan biaya dan jumlah acuan per komponen. Estimasi tahunan mengikuti stok fisik dari DASHBOARD pada tanggal review. Cakupan {rows.length} dari {totalSku} SKU.</p>
    {rows.length > 0 && <div className="grid gap-3 sm:grid-cols-2">
      <KartuBiaya label="Total holding cost acuan (COST)" nilai={formatRupiah(acuan)} />
      <KartuBiaya label="Estimasi tahunan untuk stok pada review" nilai={formatRupiah(estimasi)} sorot />
    </div>}
    <Card>
      <CardHeader className="gap-3 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Holding cost per komponen</CardTitle>
          <EksporExcel label="Unduh holding cost" file="wares-holding-cost" sheets={() => [{
            nama: "Holding cost per komponen",
            kolom: ["Komponen", "Mesin", "Satuan", "Stok fisik", "Rp/unit/tahun", "Biaya acuan (Rp)", "Estimasi Rp/tahun"],
            baris: tampil.map((r) => [r.nama, r.mesin, r.satuan, r.stok, r.perUnit, r.acuan, biayaStok(r)]),
          }]} />
        </div>
        <Input aria-label="Cari komponen holding cost" placeholder="Cari komponen atau mesin…" className="h-9 max-w-xs" value={cari} onChange={(e) => setCari(e.target.value)} />
      </CardHeader>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full min-w-[660px] text-sm">
          <thead className="border-y border-border bg-bg/50 text-left text-xs text-muted"><tr><th className="px-4 py-2.5">Komponen</th><th className="px-3 py-2.5 text-right">Stok fisik</th><th className="px-3 py-2.5 text-right">Rp/unit/tahun</th><th className="px-3 py-2.5 text-right">Biaya acuan</th><th className="px-4 py-2.5 text-right">Estimasi Rp/tahun</th></tr></thead>
          <tbody>
            {tampil.map((row) => <tr key={`${row.mesin}-${row.nama}`} className="border-b border-border/60 last:border-0">
              <td className="px-4 py-2"><span className="font-medium">{row.nama}</span><span className="block text-xs text-muted">{row.mesin}</span></td>
              <td className="px-3 py-2 text-right tabular-nums">{formatAngka(row.stok, 2)} {row.satuan}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatRupiah(row.perUnit)}</td><td className="px-3 py-2 text-right tabular-nums">{formatRupiah(row.acuan)}</td><td className="px-4 py-2 text-right font-semibold tabular-nums">{formatRupiah(biayaStok(row))}</td>
            </tr>)}
            {tampil.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-muted">{rows.length ? "Tidak ada komponen yang cocok." : "Tab COST belum menyediakan data holding cost yang dapat dicocokkan."}</td></tr>}
          </tbody>
        </table>
      </CardContent>
    </Card>
  </section>;
}

function Param({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-0.5 font-semibold text-ink">{nilai}</p>
    </div>
  );
}

function KartuBiaya({ label, nilai, sorot }: { label: string; nilai: string; sorot?: boolean }) {
  return (
    <Card className={cn(sorot && "border-brand/40 bg-brand-light/50")}>
      <CardContent className="p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
        <p className={cn("mt-1 text-lg font-bold", sorot ? "text-brand-dark" : "text-ink")}>{nilai}</p>
      </CardContent>
    </Card>
  );
}
