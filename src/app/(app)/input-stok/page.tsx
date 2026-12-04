import { AksesTerkunci } from "@/components/akses-terkunci";
import { InputStockForm } from "@/components/input-stock-form";
import { Alert } from "@/components/ui/alert";
import { requireProfile } from "@/lib/auth";
import { isLocalFinalMode, LOCAL_FINAL_READONLY_MESSAGE } from "@/lib/local-mode";

export const metadata = { title: "Input Stok — WARES" };

export default async function InputStokPage() {
  const profile = await requireProfile();
  const finalLokal = isLocalFinalMode();

  // Mekanik tetap boleh membuka halaman, tetapi hanya melihat kerangka buram —
  // formulirnya tidak dirender sama sekali. Route /api/stock/input juga tetap
  // menolak non-admin, jadi tidak ada jalan pintas lewat browser.
  if (!profile.is_admin) {
    return (
      <AksesTerkunci
        judul="Input Stok"
        deskripsi="Pencatatan kedatangan material hanya dapat dilakukan administrator."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1>Input Stok</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted">
          Catat kedatangan material. Halaman ini hanya dapat diakses administrator.
        </p>
      </div>
      {finalLokal && <Alert variant="warning">{LOCAL_FINAL_READONLY_MESSAGE}</Alert>}
      <InputStockForm actorId={profile.id} readOnly={finalLokal} />
    </div>
  );
}
