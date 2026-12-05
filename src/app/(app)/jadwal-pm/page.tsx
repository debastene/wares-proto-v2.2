import { JadwalPmView } from "@/components/inventory/jadwal-pm";
import { KalenderPemakaian } from "@/components/inventory/kalender-pemakaian";
import { Alert } from "@/components/ui/alert";
import { requireProfile } from "@/lib/auth";
import { ambilKalenderPmRm, ambilPmOverhaul, sumberInventory } from "@/lib/inventory/source";
import { tanggalIndonesia } from "@/lib/utils";

export const metadata = { title: "Jadwal PM & Overhaul — WARES" };

export default async function JadwalPmPage({ searchParams }: { searchParams: Promise<{ sku?: string }> }) {
  await requireProfile();
  const { sku } = await searchParams;
  const hariIni = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(new Date());
  const kalender = await ambilKalenderPmRm().catch((error: unknown) => {
    console.error("Gagal memuat kalender PM–RM dari spreadsheet final", error);
    return null;
  });
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-ink">Jadwal PM &amp; Overhaul</h1>
        {kalender && <p className="mt-1 text-sm text-muted">{tanggalIndonesia(kalender.periods[0][0])} – {tanggalIndonesia(kalender.periods[kalender.periods.length - 1][1])} · Google Sheets final, KALENDER_PM_RM.</p>}
      </header>
      {kalender ? <KalenderPemakaian data={kalender} hariIni={hariIni} sku={sku} /> : <Alert variant="warning">Kalender PM–RM belum dapat dibaca dari tab KALENDER_PM_RM. Jadwal PM yang tersedia dapat dilihat di bawah.</Alert>}
      <SheetPm />
    </div>
  );
}

async function SheetPm() {
  try {
    const data = await ambilPmOverhaul();
    return <details className="rounded-xl border border-border bg-surface p-4"><summary className="cursor-pointer font-semibold text-ink">Jadwal PM dari spreadsheet final</summary><div className="mt-4"><JadwalPmView data={data} sumber={sumberInventory()} /></div></details>;
  } catch (error) {
    console.error("Gagal memuat Jadwal PM & Overhaul", error);
    return (
      <div className="space-y-4">
        <Alert variant="destructive">Data jadwal PM &amp; overhaul tidak dapat dimuat saat ini.</Alert>
      </div>
    );
  }
}
