import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AnalisisDashboardInventori, TabelAnalisisInventori } from "@/lib/inventory/types";

export function AnalisisDashboardView({ analisis }: { analisis: AnalisisDashboardInventori | null }) {
  if (!analisis) return <Alert variant="warning">Data Economic dan Comparison belum dapat dimuat.</Alert>;

  const biaya = analisis.economic.find((tabel) => tabel.rows.some(([label]) => label.trim() === "BCR"));
  const bcr = biaya?.rows.find(([label]) => label.trim() === "BCR")?.[2];

  return (
    <div className="space-y-4">
      <PanelAnalisis
        judul="Economic"
        tabel={analisis.economic}
        jumlahTabelTerbuka={2}
        ringkasan={biaya && bcr ? `BCR (${biaya.columns[2]}) ${bcr}` : undefined}
      />
      <PanelAnalisis judul="Comparison" tabel={analisis.comparison} jumlahTabelTerbuka={1} />
    </div>
  );
}

function PanelAnalisis({
  judul,
  tabel,
  jumlahTabelTerbuka,
  ringkasan,
}: {
  judul: string;
  tabel: TabelAnalisisInventori[];
  jumlahTabelTerbuka: number;
  ringkasan?: string;
}) {
  return (
    <Card>
      <CardHeader className="gap-2">
        <CardTitle>{judul}</CardTitle>
        {ringkasan && <p className="text-sm font-semibold text-brand-dark">{ringkasan}</p>}
      </CardHeader>
      <CardContent className="space-y-4">
        {tabel.length === 0 && <p className="text-sm text-muted">Data tab {judul} belum tersedia.</p>}
        {tabel.map((data, index) => (
          <details key={data.title} open={index < jumlahTabelTerbuka} className="rounded-lg border border-border">
            <summary className="cursor-pointer px-4 py-3 font-medium text-ink">{data.title}</summary>
            <div className="overflow-x-auto">
              <table aria-label={data.title} className="w-full text-sm">
                <thead className="bg-bg/50 text-left text-muted">
                  <tr>
                    {data.columns.map((kolom, c) => (
                      <th key={c} scope="col" className="min-w-28 border-y border-border px-4 py-2 font-medium">
                        {kolom}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row, i) => (
                    <tr key={i} className="border-b border-border/60 last:border-0">
                      <th scope="row" className="min-w-44 px-4 py-2 text-left font-medium text-ink">{row[0] || "—"}</th>
                      {row.slice(1).map((nilai, c) => (
                        <td key={c} className="px-4 py-2 tabular-nums text-ink">{nilai || "—"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ))}
      </CardContent>
    </Card>
  );
}
