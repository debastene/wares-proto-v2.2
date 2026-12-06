import Link from "next/link";

import { DashboardHeader, DashboardInventoryView } from "@/components/inventory/dashboard-inventory";
import { AnalisisDashboardView } from "@/components/inventory/analisis-dashboard";
import { FilterDashboardSku } from "@/components/inventory/filter-dashboard-sku";
import { GrafikDashboardPerSku, GrafikSpreadsheetFinal } from "@/components/inventory/grafik-spreadsheet-final";
import { StatusBadge } from "@/components/inventory/status-badge";
import { Alert } from "@/components/ui/alert";
import { requireProfile } from "@/lib/auth";
import { ambilGrafikDashboardSku } from "@/lib/inventory/dashboard-sku";
import { ambilAnalisisDashboardAman, ambilDashboardInventoryAman, ambilGrafikDashboardAman, sumberInventory } from "@/lib/inventory/source";
import { bisaLihatBiaya, peranDariProfile } from "@/lib/roles";

export const metadata = { title: "Dashboard Inventori — WARES" };

const GRAFIK_MAINTENANCE = new Set([
  "DASHBOARD", "DATA_SKU TERPAKAI", "TRANSAKSI", "BOM",
  "PM_BAGGING", "PM_JAHIT", "PM_BAGCODING ", "PM_RECAP", "PM_MESIN", "OP_PM", "KALENDER_PM_RM",
  "DATA_KELUAR (RM)", "DATA_DEMAND (RM)", "RM_HASIL", "OP_ORDER",
]);

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ sku?: string | string[] }> }) {
  const [profile, { sku }, hasil] = await Promise.all([requireProfile(), searchParams, ambilDashboardInventoryAman()]);
  const bolehLihatAnalisis = bisaLihatBiaya(peranDariProfile(profile));
  const modeLive = sumberInventory() === "sheets";
  const tampilkanAnalisis = modeLive && bolehLihatAnalisis;
  const terpilih = hasil.ok && typeof sku === "string" ? hasil.data.items.find(({ no }) => String(no) === sku) : undefined;
  const opsi = hasil.ok ? hasil.data.items
    .map(({ no, sparepart, mesin }) => ({ no, sparepart, mesin }))
    .sort((a, b) => a.sparepart.localeCompare(b.sparepart, "id") || a.mesin.localeCompare(b.mesin, "id")) : [];
  const filter = <FilterDashboardSku opsi={opsi} terpilih={terpilih?.no} />;

  if (hasil.ok && terpilih) {
    const grafikSku = await ambilGrafikDashboardSku(terpilih);
    return (
      <div className="space-y-6">
        <DashboardHeader ringkasan={hasil.data.ringkasan} sumber={hasil.sumber} />
        {filter}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="break-words text-xl font-semibold text-ink">{terpilih.sparepart}</h2>
            <p className="mt-1 text-sm text-muted">{terpilih.mesin} · {terpilih.satuan}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={terpilih.status} />
            <Link href={`/detail-sku?sku=${encodeURIComponent(terpilih.sparepart)}`} prefetch={false} className="text-sm font-semibold text-brand-dark hover:underline">
              Lihat Detail SKU
            </Link>
          </div>
        </div>
        <GrafikDashboardPerSku grafik={grafikSku} sku={terpilih} />
      </div>
    );
  }

  const [analisis, grafik] = await Promise.all([
    tampilkanAnalisis ? ambilAnalisisDashboardAman() : null,
    modeLive ? ambilGrafikDashboardAman() : null,
  ]);
  const grafikTerlihat = bolehLihatAnalisis
    ? grafik
    : grafik?.filter(({ sheet }) => GRAFIK_MAINTENANCE.has(sheet)) ?? null;
  const bagianGrafik = <GrafikSpreadsheetFinal grafik={grafikTerlihat} modeLive={modeLive} />;
  if (hasil.ok) {
    return (
      <DashboardInventoryView data={hasil.data} sumber={hasil.sumber}
        filterGrafik={sku === undefined ? filter : <div className="space-y-2">{filter}<p className="text-sm text-muted">SKU tidak ditemukan. Dashboard menampilkan keseluruhan SKU.</p></div>}
        grafik={bagianGrafik}>
        {tampilkanAnalisis && <AnalisisDashboardView analisis={analisis} />}
      </DashboardInventoryView>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-ink">Status Inventaris WARES</h1>
      <Alert variant="destructive">
        Data dashboard inventori belum dapat dimuat. {hasil.pesan}
      </Alert>
      {bagianGrafik}
    </div>
  );
}
