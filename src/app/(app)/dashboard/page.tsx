import { DashboardInventoryView } from "@/components/inventory/dashboard-inventory";
import { AnalisisDashboardView } from "@/components/inventory/analisis-dashboard";
import { GrafikSpreadsheetFinal } from "@/components/inventory/grafik-spreadsheet-final";
import { Alert } from "@/components/ui/alert";
import { requireProfile } from "@/lib/auth";
import { ambilAnalisisDashboardAman, ambilDashboardInventoryAman, ambilGrafikDashboardAman, sumberInventory } from "@/lib/inventory/source";
import { bisaLihatBiaya, peranDariProfile } from "@/lib/roles";

export const metadata = { title: "Dashboard Inventori — WARES" };

const GRAFIK_MAINTENANCE = new Set([
  "DASHBOARD", "DATA_SKU TERPAKAI", "TRANSAKSI", "BOM",
  "PM_BAGGING", "PM_JAHIT", "PM_BAGCODING ", "PM_RECAP", "PM_MESIN", "OP_PM", "KALENDER_PM_RM",
  "DATA_KELUAR (RM)", "DATA_DEMAND (RM)", "RM_HASIL", "OP_ORDER",
]);

export default async function DashboardPage() {
  const profile = await requireProfile();
  const bolehLihatAnalisis = bisaLihatBiaya(peranDariProfile(profile));
  const modeLive = sumberInventory() === "sheets";
  const tampilkanAnalisis = modeLive && bolehLihatAnalisis;
  const [hasil, analisis, grafik] = await Promise.all([
    ambilDashboardInventoryAman(),
    tampilkanAnalisis ? ambilAnalisisDashboardAman() : null,
    modeLive ? ambilGrafikDashboardAman() : null,
  ]);
  const grafikTerlihat = bolehLihatAnalisis
    ? grafik
    : grafik?.filter(({ sheet }) => GRAFIK_MAINTENANCE.has(sheet)) ?? null;
  const bagianGrafik = <GrafikSpreadsheetFinal grafik={grafikTerlihat} modeLive={modeLive} />;
  if (hasil.ok) {
    return (
      <DashboardInventoryView data={hasil.data} sumber={hasil.sumber} grafik={bagianGrafik}>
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
