"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

import { gayaTooltip, useWarnaGrafik, type WarnaGrafik } from "@/components/dashboard/warna-grafik";
import { EksporExcel } from "@/components/ekspor-excel";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { GrafikDashboardSku } from "@/lib/inventory/dashboard-sku";
import type { GrafikSheetFinal, ItemDashboard } from "@/lib/inventory/types";
import { formatAngka } from "@/lib/utils";

const kelompok = [
  { id: "grafik-stok", label: "SKU & Stok", sheets: ["DASHBOARD", "OP_STOK", "TRANSAKSI", "DATA_SKU TERPAKAI", "DATA_ALL SKU", "BOM", "EXISTING"] },
  { id: "grafik-pm", label: "Pemeliharaan Terjadwal", sheets: ["KALENDER_PM_RM", "PM_MESIN", "OP_PM", "PM_VIEW", "PM_RECAP", "PM_BAGGING", "PM_JAHIT", "PM_BAGCODING"] },
  { id: "grafik-rm", label: "Kebutuhan RM & Pesanan", sheets: ["DATA_KELUAR (RM)", "DATA_DEMAND (RM)", "RM_HASIL", "OP_ORDER"] },
  { id: "grafik-biaya", label: "Biaya & Evaluasi", sheets: ["ECONOMIC", "COMPARISON", "PERBANDINGAN", "OP_RENCANA", "COST", "sheet", "STOCKOUT", "SERVICE LEVEL"] },
];
const interpretasi: Record<string, string> = {
  KALENDER_PM_RM: "Garis PM menunjukkan jumlah jenis komponen yang dijadwalkan. Garis RM menghitung SKU dengan estimasi kebutuhan positif. Kedua garis dapat menghitung SKU yang sama.",
  DASHBOARD: "Kritis berarti posisi stok diperkirakan kurang untuk kebutuhan selama lead time. Pesan sekarang berarti ada rekomendasi order pada tanggal review. Cukup berarti posisi persediaan mencapai target.",
  OP_STOK: "Puncak menunjukkan periode ketika lebih banyak modal tertahan dalam proyeksi stok. Cek status SKU untuk mengetahui kecukupan tiap barang.",
  TRANSAKSI: "Angka menghitung baris PESAN, MASUK, dan KELUAR yang tercatat di tab TRANSAKSI. Riwayat RM lama tersedia di grafik terpisah.",
  "DATA_SKU TERPAKAI": "Komposisi SKU yang dikelola model saat ini. Bagian yang lebih besar punya lebih banyak jenis sparepart di katalog.",
  "DATA_ALL SKU": "Komposisi katalog historis per bagian. Gunakan SKU model untuk melihat cakupan inventaris yang saat ini dikelola.",
  BOM: "Batang lebih panjang menunjukkan daftar komponen mesin yang lebih banyak. Grafik menghitung jenis komponen dalam BOM.",
  EXISTING: "Bandingkan nilai material masuk dan keluar yang tercatat. Selisih keduanya belum memperhitungkan saldo awal.",
  PM_MESIN: "Puncak menandai periode dengan kebutuhan overhaul atau penggantian tambahan lebih tinggi. Lihat Jadwal PM untuk jumlah setiap komponen.",
  OP_PM: "Puncak menandai interval review aktif dengan rencana penggunaan PM lebih tinggi. Total mencampur satuan, jadi gunakan kalender untuk memilih SKU.",
  PM_VIEW: "Grafik menampilkan kebutuhan PM pada periode yang dipilih di spreadsheet. Satuan tiap komponen tersedia di kalender.",
  PM_RECAP: "Nilai yang lebih tinggi menunjukkan lebih banyak jenis sparepart dengan jadwal PM pada kelompok mesin itu.",
  PM_BAGGING: "Interval yang lebih pendek menandakan komponen Bagging lebih sering perlu dijadwalkan untuk perawatan.",
  PM_JAHIT: "Interval yang lebih pendek menandakan komponen Mesin Jahit lebih sering perlu dijadwalkan untuk perawatan.",
  PM_BAGCODING: "Interval menunjukkan jarak hari antar-PM untuk komponen Mesin Bagcoding yang tampil.",
  "DATA_KELUAR (RM)": "Puncak menunjukkan bulan dengan lebih banyak catatan pengeluaran RM. Grafik menghitung catatan, sedangkan Detail SKU menunjukkan jumlah pemakaian.",
  "DATA_DEMAND (RM)": "Setiap titik menunjukkan banyaknya jenis SKU yang dipakai pada minggu itu. Pilih SKU di Detail SKU untuk melihat kuantitasnya.",
  RM_HASIL: "Kriteria Critical dan Essential membantu menentukan prioritas ketersediaan. Grafik menghitung jenis SKU per kriteria.",
  OP_ORDER: "Nilai tinggi menandakan lebih banyak jenis sparepart direkomendasikan untuk dipesan pada tanggal review tersebut.",
  ECONOMIC: "Bandingkan manfaat dan biaya tahunan menurut asumsi workbook. Nilai pada grafik adalah hasil model ekonomi.",
  COMPARISON: "Bandingkan Existing dan WARES pada asumsi biaya kekurangan yang sama. Pilihan dengan biaya lebih rendah dapat berubah sesuai asumsi.",
  PERBANDINGAN: "Bandingkan biaya pesan dan simpan antara metode Existing dan WARES pada dasar perhitungan di spreadsheet.",
  OP_RENCANA: "Batang menunjukkan komponen biaya yang dibaca dari rencana persediaan. Gunakan Biaya & Evaluasi untuk menelusuri biaya per SKU.",
  COST: "Rata-rata harga per mesin menunjukkan perbedaan nilai unit sparepart. Holding cost per SKU tersedia pada Biaya & Evaluasi.",
  sheet: "Bagian tanpa referensi harga memperlihatkan data yang masih perlu dilengkapi sebelum harga dipakai untuk keputusan pembelian.",
  STOCKOUT: "Nilai lebih rendah berarti estimasi biaya kebutuhan yang tidak terpenuhi lebih kecil dalam skenario yang dibandingkan.",
  "SERVICE LEVEL": "Bandingkan estimasi kekurangan RM di tiap target service level sebelum menentukan target persediaan.",
};
const warnaSeri = ["#247ecc", "#e1a625", "#2f9d79", "#9666cd", "#de7157", "#168da0", "#7586a0"];
const angkaSumbu = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });

function labelPendek(label: string, max = 19) {
  if (/^\d{4}-\d\d-\d\d$/.test(label)) return label.split("-").slice(1).reverse().join("/");
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}

function formatNilai(value: number, unit: string) {
  if (unit.startsWith("Rp")) return `Rp ${formatAngka(value, 2)}${unit.slice(2)}`;
  return `${formatAngka(value, 2)} ${unit}`;
}

function GrafikDekatLayar({ height, children }: { height: number; children: ReactNode }) {
  const wadah = useRef<HTMLDivElement>(null);
  const [terlihat, setTerlihat] = useState(false);
  useEffect(() => {
    if (!wadah.current) return;
    if (typeof IntersectionObserver !== "function") {
      setTerlihat(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setTerlihat(entry.isIntersecting), { rootMargin: "280px 0px" });
    observer.observe(wadah.current);
    return () => observer.disconnect();
  }, []);
  return <div ref={wadah} className="min-w-0 border-t border-border pt-3" style={{ height }}>
    {terlihat ? children : null}
  </div>;
}

function Grafik({ data, warna, keterangan }: { data: GrafikSheetFinal; warna: WarnaGrafik; keterangan?: string }) {
  const format = (value: number) => formatNilai(value, data.unit);
  const tick = { fontSize: 11, fill: warna.sumbu };
  const bar = data.type === "bar";
  const pie = data.type === "pie";
  const points = pie ? data.points.filter(({ values }) => (values[0] ?? 0) > 0) : data.points;
  const punyaData = points.some(({ values }) => values.some((value) => value !== null));
  const kritis = data.sheet === "DASHBOARD" ? data.points.find(({ label }) => label === "Kritis")?.values[0] : undefined;
  const warnaBagian = (label: string, index: number) => {
    if (data.sheet === "DASHBOARD") {
      if (label === "Kritis") return "#d95a4b";
      if (label === "Pesan sekarang") return "#e1a625";
      if (label === "Cukup") return "#2f9d79";
    }
    return warnaSeri[index % warnaSeri.length];
  };

  return (
    <Card className="min-w-0">
      <CardHeader className="gap-1 pb-3">
        <div className="flex items-baseline justify-between gap-2">
          <h4 className="text-base font-semibold leading-snug text-ink">{data.title}</h4>
          <span className="shrink-0 text-xs text-muted">{data.unit}</span>
        </div>
        <p className="font-mono text-[11px] text-muted">{data.sheet.trim()}</p>
      </CardHeader>
      <CardContent>
        {data.sheet === "TRANSAKSI" && punyaData && (
          <dl className="mb-4 grid grid-cols-3 gap-2">
            {points.map(({ label, values }) => (
              <div className="rounded-lg border border-border bg-bg px-2.5 py-2.5" key={label}>
                <dt className="text-xs font-medium text-muted">{label}</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums text-ink">{formatAngka(values[0] ?? 0)}</dd>
              </div>
            ))}
          </dl>
        )}
        {punyaData ? (
          <>
            <GrafikDekatLayar height={bar ? Math.max(224, points.length * 25 + 50) : 232}>
              <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={40}>
                {pie ? (
                  <PieChart>
                    <Pie
                      data={points.map(({ label, values }) => ({ label, nilai: values[0] }))}
                      dataKey="nilai" nameKey="label" innerRadius="54%" outerRadius="81%"
                      paddingAngle={points.length > 1 ? 2 : 0} stroke={warna.permukaan} isAnimationActive={false}
                    >
                      {points.map(({ label }, index) => (
                        <Cell key={label} fill={warnaBagian(label, index)} />
                      ))}
                    </Pie>
                    <Tooltip {...gayaTooltip(warna)} formatter={format} />
                  </PieChart>
                ) : bar ? (
                  <BarChart data={points} layout="vertical" margin={{ top: 4, right: 12, bottom: 3 }}>
                    <CartesianGrid horizontal={false} stroke={warna.grid} strokeDasharray="3 4" />
                    <XAxis type="number" tick={tick} tickLine={false} tickFormatter={(value) => angkaSumbu.format(value)} />
                    <YAxis
                      type="category" dataKey="label" width={118} tick={tick} tickLine={false}
                      tickFormatter={(label) => labelPendek(label, 16)} interval={0}
                    />
                    <Tooltip {...gayaTooltip(warna)} formatter={format} cursor={{ fill: warna.grid, opacity: 0.35 }} />
                    {data.series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
                    {data.series.map((name, index) => (
                      <Bar key={name} dataKey={`values[${index}]`} name={name} fill={warnaSeri[index]} radius={[0, 4, 4, 0]} maxBarSize={26} isAnimationActive={false} />
                    ))}
                  </BarChart>
                ) : (
                  <LineChart data={points} margin={{ top: 10, right: 18, bottom: 3 }}>
                    <CartesianGrid vertical={false} stroke={warna.grid} strokeDasharray="3 4" />
                    <XAxis dataKey="label" tick={tick} tickLine={false} tickFormatter={(label) => labelPendek(label)} minTickGap={18} interval="preserveStartEnd" />
                    <YAxis width={48} tick={tick} tickLine={false} tickFormatter={(value) => angkaSumbu.format(value)} />
                    <Tooltip {...gayaTooltip(warna)} formatter={format} />
                    {data.series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
                    {data.series.map((name, index) => (
                      <Line
                        key={name} dataKey={`values[${index}]`} name={name} type="linear" stroke={warnaSeri[index]}
                        strokeWidth={2.5} dot={points.length <= 12} isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                )}
              </ResponsiveContainer>
            </GrafikDekatLayar>
            {pie && (
              <ul className="grid gap-2 text-xs sm:grid-cols-2">
                {points.map(({ label, values }, index) => (
                  <li className="flex items-center justify-between gap-2" key={label}>
                    <span className="flex items-center gap-2 text-muted">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: warnaBagian(label, index) }} />
                      {label}
                    </span>
                    <span className="font-semibold tabular-nums text-ink">{formatAngka(values[0] ?? 0)}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className="flex min-h-44 items-center justify-center border-t border-border text-sm text-muted">
            Belum ada angka yang bisa ditampilkan.
          </p>
        )}
        <p className="mt-3 rounded-lg bg-bg px-3 py-2 text-xs leading-relaxed text-muted">
          <strong className="text-ink">Cara baca</strong>{" "}
          {typeof kritis === "number" ? `${formatAngka(kritis)} SKU berstatus kritis. ` : ""}
          {keterangan ?? interpretasi[data.sheet.trim()] ?? "Bandingkan nilai antarperiode atau kategori. Arahkan penunjuk ke grafik untuk membaca nilai per titik."}
        </p>
      </CardContent>
    </Card>
  );
}

export function GrafikDashboardPerSku({ grafik, sku }: { grafik: GrafikDashboardSku[]; sku: ItemDashboard }) {
  const warna = useWarnaGrafik();
  return (
    <section className="space-y-4" aria-labelledby="grafik-sku">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-semibold text-ink" id="grafik-sku">Grafik per SKU</h3>
        <EksporExcel label="Unduh grafik SKU" file={`wares-dashboard-sku-${sku.no}`} sheets={() => [{
          nama: "Grafik SKU",
          kolom: ["Sparepart", "Mesin", "Tab sumber", "Grafik", "Periode atau kategori", "Seri", "Satuan", "Nilai"],
          baris: grafik.flatMap((chart) => chart.points.flatMap(({ label, values }) =>
            chart.series.map((seri, index) => [sku.sparepart, sku.mesin, chart.sheet, chart.title, label, seri, chart.unit, values[index] ?? null])
          )),
        }]} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {grafik.map((data) => <Grafik key={data.sheet} data={data} warna={warna} keterangan={data.keterangan} />)}
      </div>
    </section>
  );
}

export function GrafikSpreadsheetFinal({ grafik, modeLive }: {
  grafik: GrafikSheetFinal[] | null;
  modeLive: boolean;
}) {
  const warna = useWarnaGrafik();
  const tampil = grafik?.filter(({ sheet, points }) =>
    sheet.trim() !== "TRANSAKSI" || points.some(({ values }) => (values[0] ?? 0) > 0)
  );
  const perSheet = new Map((tampil ?? []).map((data) => [data.sheet.trim(), data]));
  const sections = kelompok.map(({ id, label, sheets }) => ({ id, label, charts: sheets.flatMap((sheet) => perSheet.get(sheet) ?? []) })).filter(({ charts }) => charts.length > 0);
  const terkelompok = new Set(kelompok.flatMap(({ sheets }) => sheets));
  const lain = (tampil ?? []).filter(({ sheet }) => !terkelompok.has(sheet.trim()));
  if (lain.length) sections.push({ id: "grafik-lain", label: "Grafik Lainnya", charts: lain });

  return (
    <section className="space-y-4" aria-labelledby="grafik-final">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-ink" id="grafik-final">Grafik spreadsheet final</h2>
          {tampil && <p className="mt-1 text-sm text-muted">{tampil.length} grafik tersedia.</p>}
        </div>
        {grafik && <EksporExcel label="Unduh data grafik" file="wares-data-grafik" sheets={() => [{
          nama: "Data grafik",
          kolom: ["Kategori", "Tab sumber", "Grafik", "Periode atau kelompok", "Seri", "Satuan", "Nilai"],
          baris: sections.flatMap(({ label, charts }) => charts.flatMap((chart) => chart.points.flatMap((p) =>
            chart.series.map((s, i) => [label, chart.sheet.trim(), chart.title, p.label, s, chart.unit, p.values[i] ?? null])
          ))),
        }]} />}
      </div>
      {grafik ? (
        <>
          <nav aria-label="Kelompok grafik" className="flex flex-wrap gap-2 border-y border-border py-2">
            {sections.map(({ id, label }) => <a key={id} href={`#${id}`} className="rounded-lg px-3 py-2 text-sm font-medium text-brand-dark hover:bg-brand-light">{label}</a>)}
          </nav>
          {sections.map(({ id, label, charts }) => (
            <section key={id} id={id} aria-labelledby={`${id}-judul`} className="scroll-mt-20 space-y-3 border-b border-border pb-5 pt-3 last:border-b-0">
              <h3 id={`${id}-judul`} className="text-lg font-semibold text-ink">{label}</h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {charts.map((data) => <Grafik key={data.sheet} data={data} warna={warna} />)}
              </div>
            </section>
          ))}
        </>
      ) : (
        <Alert variant="warning">
          {modeLive ? "Grafik spreadsheet final belum dapat dimuat." : "Koneksi ke spreadsheet final belum aktif."}
        </Alert>
      )}
    </section>
  );
}
