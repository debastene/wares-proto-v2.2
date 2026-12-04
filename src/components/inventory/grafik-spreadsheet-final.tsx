"use client";

import { useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

import { gayaTooltip, useWarnaGrafik, type WarnaGrafik } from "@/components/dashboard/warna-grafik";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { GrafikSheetFinal } from "@/lib/inventory/types";
import { cn, formatAngka } from "@/lib/utils";

const kelompok = [
  { label: "Semua", sheets: [] },
  { label: "SKU & stok", sheets: ["DASHBOARD", "DATA_SKU TERPAKAI", "DATA_ALL SKU", "OP_STOK", "TRANSAKSI", "BOM", "EXISTING"] },
  { label: "Pemeliharaan", sheets: ["PM_BAGGING", "PM_JAHIT", "PM_BAGCODING ", "PM_RECAP", "PM_VIEW", "PM_MESIN", "OP_PM"] },
  { label: "Demand & pesanan", sheets: ["DATA_KELUAR (RM)", "DATA_DEMAND (RM)", "RM_HASIL", "OP_RENCANA", "OP_ORDER"] },
  { label: "Biaya & evaluasi", sheets: ["sheet", "COST", "STOCKOUT", "SERVICE LEVEL", "COMPARISON", "ECONOMIC", "PERBANDINGAN"] },
];
const urutanUtama = ["DASHBOARD", "OP_STOK", "OP_ORDER", "PM_MESIN", "ECONOMIC", "COMPARISON"];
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

function Grafik({ data, warna }: { data: GrafikSheetFinal; warna: WarnaGrafik }) {
  const format = (value: number) => formatNilai(value, data.unit);
  const tick = { fontSize: 11, fill: warna.sumbu };
  const bar = data.type === "bar";
  const pie = data.type === "pie";
  const points = pie ? data.points.filter(({ values }) => (values[0] ?? 0) > 0) : data.points;
  const punyaData = points.some(({ values }) => values.some((value) => value !== null));
  const transaksiKosong = data.sheet === "TRANSAKSI" && punyaData && points.every(({ values }) => values[0] === 0);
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
          <h3 className="text-base font-semibold leading-snug text-ink">{data.title}</h3>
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
        {transaksiKosong ? (
          <p className="text-sm text-muted">0 transaksi tercatat di tab TRANSAKSI.</p>
        ) : punyaData ? (
          <>
            <div className="min-w-0 border-t border-border pt-3" style={{ height: bar ? Math.max(224, points.length * 25 + 50) : 232 }}>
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
            </div>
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
            {data.sheet === "TRANSAKSI" ? "Data tab TRANSAKSI belum dapat dibaca." : "Belum ada angka yang bisa ditampilkan."}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function GrafikSpreadsheetFinal({ grafik, modeLive }: {
  grafik: GrafikSheetFinal[] | null;
  modeLive: boolean;
}) {
  const [pilihan, setPilihan] = useState(kelompok[0].label);
  const warna = useWarnaGrafik();
  const grup = kelompok.find(({ label }) => label === pilihan) ?? kelompok[0];
  const rank = (sheet: string) => {
    const index = urutanUtama.indexOf(sheet);
    return index < 0 ? urutanUtama.length : index;
  };
  const tampil = (grafik ?? [])
    .filter(({ sheet }) => grup.sheets.length === 0 || grup.sheets.includes(sheet))
    .sort((a, b) => rank(a.sheet) - rank(b.sheet));
  const filter = kelompok.filter(({ sheets }) => sheets.length === 0 || grafik?.some(({ sheet }) => sheets.includes(sheet)));

  return (
    <section className="space-y-4" aria-labelledby="grafik-final">
      <div>
        <h2 className="text-xl font-semibold text-ink" id="grafik-final">Grafik spreadsheet final</h2>
        {grafik && <p className="mt-1 text-sm text-muted">{tampil.length} dari {grafik.length} tab Google Sheets</p>}
      </div>
      {grafik ? (
        <>
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-surface p-2" role="group" aria-label="Kelompok grafik">
            {filter.map(({ label }) => (
              <button
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand",
                  pilihan === label ? "bg-brand-light text-brand-dark" : "text-muted hover:bg-subtle hover:text-ink"
                )}
                type="button" key={label} onClick={() => setPilihan(label)} aria-pressed={pilihan === label}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {tampil.map((data) => <Grafik key={data.sheet} data={data} warna={warna} />)}
          </div>
        </>
      ) : (
        <Alert variant="warning">
          {modeLive ? "Grafik spreadsheet final belum dapat dimuat." : "Koneksi ke spreadsheet final belum aktif."}
        </Alert>
      )}
    </section>
  );
}
