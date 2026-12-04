import { AksesTerkunci } from "@/components/akses-terkunci";
import { MasterDataEditor } from "@/components/master-data-editor";
import { Alert } from "@/components/ui/alert";
import { requireProfile } from "@/lib/auth";
import { isLocalFinalMode, isLocalMode, LOCAL_FINAL_READONLY_MESSAGE } from "@/lib/local-mode";
import { inspectMasterSource } from "@/lib/master-data/config";

export const metadata = { title: "Master Data — WARES" };

export default async function MasterDataPage() {
  const profile = await requireProfile();

  if (!profile.is_admin) {
    return (
      <AksesTerkunci
        judul="Master Data"
        deskripsi="Pengelolaan data material hanya dapat dilakukan administrator."
      />
    );
  }

  // Inspeksi non-throwing: halaman tetap dapat menjelaskan salah konfigurasi
  // MASTER_SOURCE alih-alih gagal render sebelum komponen diagnostik muncul.
  const sourceConfig = inspectMasterSource();
  const finalLokal = isLocalFinalMode();

  return (
    <div className="space-y-6">
      <div>
        <h1>Master Data</h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-6 text-muted">
          {finalLokal
            ? "Identitas SKU aktif dari tab DATA_SKU TERPAKAI di spreadsheet final."
            : "Kelola identitas, lokasi, dan status material dari sumber data gudang yang aktif."}
        </p>
      </div>
      {finalLokal && (
        <Alert variant="warning">
          {LOCAL_FINAL_READONLY_MESSAGE} Kode material, rak, area, dan lokasi belum tersedia di sumber.
        </Alert>
      )}
      <MasterDataEditor
        segarkanOtomatis={finalLokal || (!isLocalMode() && sourceConfig.ok && sourceConfig.source === "sheets")}
        source={finalLokal ? "sheets" : sourceConfig.ok ? sourceConfig.source : null}
        readOnly={finalLokal}
        sourceConfigReason={sourceConfig.ok ? undefined : sourceConfig.reason}
      />
    </div>
  );
}
