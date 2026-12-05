import { BiayaEvaluasiView } from "@/components/inventory/biaya-evaluasi";
import { AksesTerkunci } from "@/components/akses-terkunci";
import { Alert } from "@/components/ui/alert";
import { requireProfile } from "@/lib/auth";
import { ambilBiayaSimpan, ambilOpRencana, sumberInventory } from "@/lib/inventory/source";
import { bisaLihatBiaya, peranDariProfile } from "@/lib/roles";

export const metadata = { title: "Biaya & Evaluasi — WARES" };

export default async function BiayaPage() {
  const profile = await requireProfile();
  if (!bisaLihatBiaya(peranDariProfile(profile))) {
    return <AksesTerkunci judul="Biaya & Evaluasi" deskripsi="Halaman biaya tersedia untuk Warehouse dan Admin." />;
  }
  try {
    const [data, biayaSimpan] = await Promise.all([ambilOpRencana(), ambilBiayaSimpan()]);
    return <BiayaEvaluasiView data={data} sumber={sumberInventory()} biayaSimpan={biayaSimpan} />;
  } catch (error) {
    console.error("Gagal memuat Biaya & Evaluasi", error);
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold text-ink">Biaya &amp; Evaluasi</h1>
        <Alert variant="destructive">Data biaya &amp; evaluasi tidak dapat dimuat saat ini.</Alert>
      </div>
    );
  }
}
