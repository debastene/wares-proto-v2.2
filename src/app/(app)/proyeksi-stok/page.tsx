import { ProyeksiStokView, type SeriProyeksi } from "@/components/inventory/proyeksi-stok";
import { Alert } from "@/components/ui/alert";
import { requireProfile } from "@/lib/auth";
import {
  ambilDashboardInventory,
  ambilOpOrder,
  ambilProyeksiStok,
  sumberInventory,
} from "@/lib/inventory/source";

export const metadata = { title: "Proyeksi Stok — WARES" };

const kunci = (s: string) => s.trim().toUpperCase().replace(/\s+/g, " ");

export default async function ProyeksiStokPage({ searchParams }: { searchParams: Promise<{ sku?: string }> }) {
  await requireProfile();
  const { sku } = await searchParams;

  try {
    const [dash, proy, order] = await Promise.all([
      ambilDashboardInventory(),
      ambilProyeksiStok(),
      ambilOpOrder().catch(() => null),
    ]);

    const petaDash = new Map(
      dash.items.map((it) => [kunci(it.sparepart), it])
    );
    const petaOrder = new Map((order?.series ?? []).map((it) => [kunci(it.nama), it.qty]));
    const kolomOrder = new Map(order?.reviewDates.map((date, index) => [date, index]));

    const series: SeriProyeksi[] = proy.series.map((s) => {
      const d = petaDash.get(kunci(s.nama));
      const qty = petaOrder.get(kunci(s.nama));
      return {
        ...s,
        bagian: d?.mesin || s.bagian,
        satuan: d?.satuan ?? "",
        ecr: d?.ecr ?? "",
        targetS: d?.targetS ?? null,
        status: d?.status ?? "",
        pesan: proy.reviewDates.map((date) => qty?.[kolomOrder.get(date) ?? -1] ?? null),
      };
    });

    return (
      <ProyeksiStokView
        reviewDates={proy.reviewDates}
        series={series}
        nilaiStok={proy.nilaiStok}
        sumber={sumberInventory()}
        skuAwal={sku}
      />
    );
  } catch (error) {
    console.error("Gagal memuat Proyeksi Stok", error);
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold text-ink">Proyeksi Stok</h1>
        <Alert variant="destructive">Data proyeksi stok tidak dapat dimuat saat ini.</Alert>
      </div>
    );
  }
}
