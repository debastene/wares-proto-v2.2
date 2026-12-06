"use client";

import Link from "next/link";
import { useId, useMemo, useState, type ReactNode } from "react";
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { gayaTooltip, useWarnaGrafik } from "@/components/dashboard/warna-grafik";
import { EksporExcel } from "@/components/ekspor-excel";
import { StatusBadge } from "@/components/inventory/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { SeriesProyeksi, SumberData } from "@/lib/inventory/types";
import { cn, formatAngka, formatRupiah, tanggalIndonesia } from "@/lib/utils";

export type SeriProyeksi = SeriesProyeksi & {
  targetS: number | null;
  status: string;
  satuan: string;
  ecr: string;
  pesan: (number | null)[];
};

type Review = { tanggal: string; index: number };
type Risiko = "semua" | "kurang" | "bawah-target" | "cukup";
const angkaSingkat = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });
const gayaFilter = "h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand";
const tglPendek = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const nilai = (angka: number | null, desimal = 3) => angka === null ? "—" : formatAngka(angka, desimal);

function kekuranganPada(sku: SeriProyeksi, index: number) {
  if (sku.kekurangan) return sku.kekurangan[index] ?? null;
  const stok = sku.stok[index];
  return stok == null ? null : stok <= -0.5 ? Math.abs(stok) : 0;
}

function rangkum(sku: SeriProyeksi, review: Review[]) {
  const kurang = review.filter(({ index }) => (kekuranganPada(sku, index) ?? 0) > 0);
  const stok = review.flatMap(({ index }) => sku.stok[index] == null ? [] : [sku.stok[index]]);
  const minimum = stok.length ? Math.min(...stok) : null;
  const bawahTarget = sku.targetS !== null && minimum !== null && minimum < sku.targetS;
  return { sku, kurang, minimum, bawahTarget, lengkap: stok.length === review.length };
}

export function ProyeksiStokView({ reviewDates, series, nilaiStok, sumber, skuAwal }: {
  reviewDates: string[];
  series: SeriProyeksi[];
  nilaiStok: (number | null)[];
  sumber: SumberData;
  skuAwal?: string;
}) {
  const warna = useWarnaGrafik();
  const [cari, setCari] = useState(skuAwal ?? "");
  const [mesin, setMesin] = useState("");
  const [ecr, setEcr] = useState("");
  const [status, setStatus] = useState("");
  const [risiko, setRisiko] = useState<Risiko>("semua");
  const [dari, setDari] = useState("");
  const [sampai, setSampai] = useState("");
  const [skuDipilih, setSkuDipilih] = useState(skuAwal ?? "");

  const start = Math.max(0, reviewDates.indexOf(dari));
  const endIndex = reviewDates.indexOf(sampai);
  const end = endIndex < start ? reviewDates.length - 1 : endIndex;
  const review = useMemo(() => reviewDates.slice(start, end + 1).map((tanggal, offset) => ({ tanggal, index: start + offset })), [reviewDates, start, end]);
  const opsi = (kolom: "bagian" | "ecr" | "status") => [...new Set(series.map((s) => s[kolom]).filter(Boolean))].sort();
  const hasil = useMemo(() => {
    const q = cari.trim().toLocaleLowerCase("id-ID");
    return series
      .filter((s) => (!mesin || s.bagian === mesin) && (!ecr || s.ecr === ecr) && (!status || s.status === status) && s.nama.toLocaleLowerCase("id-ID").includes(q))
      .map((s) => rangkum(s, review))
      .filter((r) => {
        if (risiko === "kurang") return r.kurang.length > 0;
        if (risiko === "bawah-target") return r.bawahTarget;
        if (risiko === "cukup") return r.lengkap && r.minimum !== null && r.sku.targetS !== null && !r.bawahTarget && r.kurang.length === 0;
        return true;
      })
      .sort((a, b) => {
        const tanggalA = a.kurang[0]?.tanggal ?? "9999";
        const tanggalB = b.kurang[0]?.tanggal ?? "9999";
        return tanggalA.localeCompare(tanggalB) || b.kurang.length - a.kurang.length || Number(b.bawahTarget) - Number(a.bawahTarget) || a.sku.nama.localeCompare(b.sku.nama, "id");
      });
  }, [cari, mesin, ecr, status, risiko, series, review]);
  const terpilih = hasil.find(({ sku }) => sku.nama === skuDipilih) ?? hasil[0];
  const sku = terpilih?.sku;
  const data = sku ? review.map(({ tanggal, index }) => ({
    tanggal, stok: sku.stok[index] ?? null, target: sku.targetS,
    kurang: kekuranganPada(sku, index), tiba: sku.tiba?.[index] ?? null, pesan: sku.pesan[index] ?? null,
  })) : [];
  const dataRingkas = review.map(({ tanggal, index }) => ({
    tanggal, nilai: nilaiStok[index] ?? null,
    kurang: hasil.filter(({ sku: item }) => (kekuranganPada(item, index) ?? 0) > 0).length,
  }));
  const SKUkurang = hasil.filter(({ kurang }) => kurang.length).length;
  const bawahTarget = hasil.filter((r) => r.bawahTarget).length;
  const reviewPertama = dataRingkas.find((r) => r.kurang > 0)?.tanggal;
  const adaHarga = dataRingkas.some((r) => r.nilai !== null);
  const adaStok = data.some((r) => r.stok !== null);
  const tautSku = sku ? encodeURIComponent(sku.nama) : "";
  const tick = { fontSize: 11, fill: warna.sumbu };

  function bersihkan() {
    setCari(""); setMesin(""); setEcr(""); setStatus(""); setRisiko("semua");
    setDari(""); setSampai(""); setSkuDipilih("");
  }

  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Proyeksi Stok</h1>
        <p className="mt-1 text-sm text-muted">Telusuri kapan stok diperkirakan kurang, jumlah kebutuhan, dan rencana penerimaan per sparepart.</p>
        {reviewDates.length > 0 && <p className="mt-1 text-sm text-muted">{reviewDates.length} review aktif di OP_STOK · {tanggalIndonesia(reviewDates[0])} sampai {tanggalIndonesia(reviewDates[reviewDates.length - 1])}.</p>}
      </div>
      <span className={cn("rounded-full border px-2.5 py-1 text-xs font-medium", sumber === "sheets" ? "border-brand/30 bg-brand-light text-brand-dark" : "border-gold/40 bg-gold/15 text-gold-ink")}>
        Sumber {sumber === "sheets" ? "Google Sheets final" : "fixture (Excel)"}
      </span>
    </header>

    {reviewDates.length === 0 ? <p className="rounded-xl border border-border p-5 text-sm text-muted">Belum ada tanggal review aktif di OP_STOK.</p> : <>
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 pb-3">
          <CardTitle className="text-base">Filter proyeksi</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" type="button" onClick={bersihkan}>Reset filter</Button>
            <EksporExcel file="wares-proyeksi-stok" sheets={() => [
              { nama: "Prioritas SKU", kolom: ["Sparepart", "Mesin", "Satuan", "Status dashboard", "Target S", "Stok terendah", "Kekurangan pertama", "Review kurang"], baris: hasil.map((r) => [r.sku.nama, r.sku.bagian, r.sku.satuan, r.sku.status, r.sku.targetS, r.minimum, r.kurang[0]?.tanggal ?? null, r.kurang.length]) },
              { nama: "Review SKU terpilih", kolom: ["Tanggal review", "Sparepart", "Satuan", "Stok proyeksi", "Target S", "Kekurangan", "Tiba pada interval", "Rencana pesan"], baris: data.map((r) => [r.tanggal, sku?.nama ?? "", sku?.satuan ?? "", r.stok, r.target, r.kurang, r.tiba, r.pesan]) },
              { nama: "Ringkasan review", kolom: ["Tanggal review", "SKU kurang dalam filter", "Nilai stok semua SKU (Rp)"], baris: dataRingkas.map((r) => [r.tanggal, r.kurang, r.nilai]) },
            ]} />
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Filter id="proyeksi-cari" label="Cari sparepart"><Input id="proyeksi-cari" className="h-9" placeholder="Nama atau tipe sparepart…" value={cari} onChange={(e) => setCari(e.target.value)} /></Filter>
          <Pilihan label="Mesin" value={mesin} set={setMesin} options={opsi("bagian")} />
          <Pilihan label="Kelas ECR" value={ecr} set={setEcr} options={opsi("ecr")} />
          <Pilihan label="Status dashboard" value={status} set={setStatus} options={opsi("status")} />
          <Filter id="proyeksi-risiko" label="Risiko proyeksi"><select id="proyeksi-risiko" className={gayaFilter} value={risiko} onChange={(e) => setRisiko(e.target.value as Risiko)}>
            <option value="semua">Semua risiko</option><option value="kurang">Ada proyeksi kekurangan</option>
            <option value="bawah-target">Pernah di bawah target S</option><option value="cukup">Selalu mencapai target S</option>
          </select></Filter>
          <TanggalFilter label="Review awal" dates={reviewDates} value={reviewDates[start]} set={(value) => {
            setDari(value); if (sampai && value > sampai) setSampai("");
          }} />
          <TanggalFilter label="Review akhir" dates={reviewDates.slice(start)} value={reviewDates[end]} set={setSampai} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Ringkasan hasil filter">
        <Kpi label="SKU dalam filter" value={formatAngka(hasil.length)} />
        <Kpi label="SKU diproyeksikan kurang" value={formatAngka(SKUkurang)} />
        <Kpi label="SKU di bawah target S" value={formatAngka(bawahTarget)} />
        <Kpi label="Kekurangan pertama" value={reviewPertama ? tanggalIndonesia(reviewPertama) : "—"} />
      </div>

      {!sku ? <p className="rounded-xl border border-border p-5 text-sm text-muted">Tidak ada SKU yang cocok dengan filter ini.</p> : <>
        <Card>
          <CardHeader className="gap-3 pb-3">
            <CardTitle className="text-base">Stok fisik proyeksi dan target S</CardTitle>
            <Filter id="proyeksi-sku" label="SKU yang ditampilkan"><select id="proyeksi-sku" className={cn(gayaFilter, "max-w-lg")} value={sku.nama} onChange={(e) => setSkuDipilih(e.target.value)}>
              {hasil.map(({ sku: item }) => <option key={item.nama}>{item.nama}</option>)}
            </select></Filter>
            <p className="text-sm text-muted">
              {sku.bagian}{sku.satuan && ` · ${sku.satuan}`}{sku.targetS !== null && ` · Target S acuan ${nilai(sku.targetS)}`} · Stok terendah {nilai(terpilih.minimum)}.
            </p>
            <p className="text-sm text-muted">Target S berlaku pada tanggal acuan DASHBOARD. OP_STOK mencatat kekurangan saat stok proyeksi negatif sedikitnya 0,5 unit.</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-brand-dark">
              <Link className="hover:underline" href={`/detail-sku?sku=${tautSku}`}>Detail pemakaian SKU</Link>
              <Link className="hover:underline" href={`/jadwal-pm?sku=${tautSku}`}>Jadwal PM untuk SKU ini</Link>
            </div>
          </CardHeader>
          <CardContent>
            {adaStok ? <div className="h-[310px] min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart data={data} margin={{ left: 0, right: 12, top: 10 }}>
                  <CartesianGrid stroke={warna.grid} strokeDasharray="3 4" vertical={false} />
                  <XAxis dataKey="tanggal" tickFormatter={tglPendek} tick={tick} minTickGap={22} />
                  <YAxis tick={tick} width={52} domain={[(min: number) => Math.min(0, min), (max: number) => Math.max(0, max)]} />
                  <Tooltip {...gayaTooltip(warna)} labelFormatter={(label) => tanggalIndonesia(String(label))} formatter={(v) => `${nilai(Number(v))} ${sku.satuan}`} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <ReferenceLine y={0} stroke={warna.sumbu} strokeDasharray="3 4" />
                  <Line type="linear" dataKey="stok" name="Stok fisik proyeksi" stroke={warna.seri[0]} strokeWidth={2} dot={data.length <= 8} isAnimationActive={false} />
                  {sku.targetS !== null && <Line type="linear" dataKey="target" name="Target S acuan" stroke={warna.seri[2]} strokeWidth={2} strokeDasharray="6 4" dot={data.length === 1} isAnimationActive={false} />}
                </LineChart>
              </ResponsiveContainer>
            </div> : <p className="text-sm text-muted">OP_STOK belum memuat angka untuk SKU dan periode ini.</p>}
          </CardContent>
        </Card>

        <section className="grid gap-4 lg:grid-cols-2" aria-label="Grafik risiko dan nilai stok">
          <GrafikRingkas judul="SKU kekurangan per review" catatan="Sesuai filter SKU dan rentang review." data={dataRingkas} kolom="kurang" tick={tick} warna={warna} />
          {adaHarga && <GrafikRingkas judul="Nilai stok positif per review" catatan="Total semua SKU dari OP_STOK. Filter tanggal berlaku." data={dataRingkas} kolom="nilai" tick={tick} warna={warna} />}
        </section>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Prioritas SKU dalam periode</CardTitle>
            <p className="text-sm text-muted">SKU dengan tanggal kekurangan paling awal tampil di atas. Pilih nama SKU untuk melihat grafik dan rincian review.</p>
          </CardHeader>
          <CardContent className="max-h-[360px] overflow-auto p-0">
            <table className="w-full min-w-[670px] text-sm">
              <thead className="sticky top-0 bg-bg text-left text-xs text-muted"><tr><th className="px-4 py-3">Sparepart</th><th className="px-3 py-3">Status dashboard</th><th className="px-3 py-3 text-right">Stok terendah</th><th className="px-3 py-3">Kekurangan pertama</th><th className="px-4 py-3 text-right">Review kurang</th></tr></thead>
              <tbody>{hasil.map((r) => <tr key={r.sku.nama} className={cn("border-t border-border/60", sku.nama === r.sku.nama && "bg-brand-light/30")}>
                <td className="px-4 py-2"><a href="#detail-proyeksi" className="font-semibold text-brand-dark hover:underline" onClick={() => setSkuDipilih(r.sku.nama)}>{r.sku.nama}</a><span className="block text-xs text-muted">{r.sku.bagian}</span></td>
                <td className="px-3 py-2"><StatusBadge status={r.sku.status} /></td>
                <td className="px-3 py-2 text-right tabular-nums">{nilai(r.minimum)} {r.minimum !== null && r.sku.satuan}</td>
                <td className="px-3 py-2">{r.kurang[0] ? tanggalIndonesia(r.kurang[0].tanggal) : "—"}</td>
                <td className="px-4 py-2 text-right tabular-nums">{r.kurang.length}</td>
              </tr>)}</tbody>
            </table>
          </CardContent>
        </Card>

        <Card id="detail-proyeksi" className="scroll-mt-20">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Rincian review · {sku.nama}</CardTitle>
            <p className="text-sm text-muted">Penerimaan mengikuti interval OP_STOK. Rencana pesan mengikuti tanggal review OP_ORDER. Satuan {sku.satuan || "sesuai spreadsheet"}.</p>
          </CardHeader>
          <CardContent className="max-h-[390px] overflow-auto p-0">
            <table className="w-full min-w-[630px] text-sm">
              <thead className="sticky top-0 bg-bg text-xs text-muted"><tr><th className="px-4 py-3 text-left">Tanggal review</th><th className="px-3 py-3 text-right">Stok proyeksi</th><th className="px-3 py-3 text-right">Kekurangan</th><th className="px-3 py-3 text-right">Tiba pada interval</th><th className="px-4 py-3 text-right">Rencana pesan</th></tr></thead>
              <tbody>{data.map((row) => <tr key={row.tanggal} className="border-t border-border/60">
                <td className="px-4 py-2">{tanggalIndonesia(row.tanggal)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{nilai(row.stok)}</td>
                <td className={cn("px-3 py-2 text-right tabular-nums", (row.kurang ?? 0) > 0 && "font-semibold text-destructive")}>{nilai(row.kurang)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{nilai(row.tiba)}</td>
                <td className="px-4 py-2 text-right tabular-nums">{nilai(row.pesan)}</td>
              </tr>)}</tbody>
            </table>
          </CardContent>
        </Card>
      </>}
    </>}
  </div>;
}

function Filter({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return <div className="min-w-0 space-y-1.5"><label htmlFor={id} className="block text-xs font-semibold text-ink">{label}</label>{children}</div>;
}

function Pilihan({ label, value, set, options }: { label: string; value: string; set: (value: string) => void; options: string[] }) {
  const id = useId();
  return <Filter id={id} label={label}><select id={id} className={gayaFilter} value={value} onChange={(e) => set(e.target.value)}>
    <option value="">Semua</option>{options.map((option) => <option key={option}>{option}</option>)}
  </select></Filter>;
}

function TanggalFilter({ label, dates, value, set }: { label: string; dates: string[]; value: string; set: (value: string) => void }) {
  const id = useId();
  return <Filter id={id} label={label}><select id={id} className={gayaFilter} value={value} onChange={(e) => set(e.target.value)}>
    {dates.map((date) => <option key={date} value={date}>{tanggalIndonesia(date)}</option>)}
  </select></Filter>;
}

function Kpi({ label, value }: { label: string; value: string }) {
  return <Card><CardContent className="p-4 sm:p-4"><p className="text-xs font-semibold text-muted">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{value}</p></CardContent></Card>;
}

function GrafikRingkas({ judul, catatan, data, kolom, tick, warna }: {
  judul: string; catatan: string; kolom: "nilai" | "kurang";
  data: { tanggal: string; nilai: number | null; kurang: number }[];
  tick: { fontSize: number; fill: string }; warna: ReturnType<typeof useWarnaGrafik>;
}) {
  return <Card className="min-w-0">
    <CardHeader className="pb-3"><CardTitle className="text-base">{judul}</CardTitle><p className="text-sm text-muted">{catatan}</p></CardHeader>
    <CardContent><div className="h-52 min-w-0"><ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <LineChart data={data} margin={{ left: 0, right: 12 }}>
        <CartesianGrid vertical={false} stroke={warna.grid} strokeDasharray="3 4" />
        <XAxis dataKey="tanggal" tickFormatter={tglPendek} tick={tick} minTickGap={23} />
        <YAxis tick={tick} width={52} allowDecimals={false} tickFormatter={(v) => angkaSingkat.format(Number(v))} />
        <Tooltip {...gayaTooltip(warna)} labelFormatter={(label) => tanggalIndonesia(String(label))} formatter={(v) => kolom === "nilai" ? formatRupiah(Number(v)) : `${formatAngka(Number(v))} SKU`} />
        <Line type="linear" dataKey={kolom} name={kolom === "nilai" ? "Nilai stok" : "SKU kekurangan"} stroke={kolom === "nilai" ? warna.seri[0] : warna.seri[1]} strokeWidth={2} dot={data.length <= 6} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer></div></CardContent>
  </Card>;
}
