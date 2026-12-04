import { DashboardInventoryView } from "@/components/inventory/dashboard-inventory";
import { AnalisisDashboardView } from "@/components/inventory/analisis-dashboard";
import { Alert } from "@/components/ui/alert";
import { requireProfile } from "@/lib/auth";
import { ambilAnalisisDashboardAman, ambilDashboardInventoryAman, sumberInventory } from "@/lib/inventory/source";
import { bisaLihatBiaya, peranDariProfile } from "@/lib/roles";

export const metadata = { title: "Dashboard Inventori — WARES" };

export default async function DashboardPage() {
  const profile = await requireProfile();
  const tampilkanAnalisis = sumberInventory() === "sheets" && bisaLihatBiaya(peranDariProfile(profile));
  const [hasil, analisis] = await Promise.all([
    ambilDashboardInventoryAman(),
    tampilkanAnalisis ? ambilAnalisisDashboardAman() : null,
  ]);
  if (hasil.ok) {
    return (
      <DashboardInventoryView data={hasil.data} sumber={hasil.sumber}>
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
    </div>
  );
}
