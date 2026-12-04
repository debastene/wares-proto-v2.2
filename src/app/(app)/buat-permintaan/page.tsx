import { RequisitionForm } from "@/components/requisition-form";
import { Alert } from "@/components/ui/alert";
import { requireProfile } from "@/lib/auth";
import { isLocalFinalMode, LOCAL_FINAL_READONLY_MESSAGE } from "@/lib/local-mode";

export const metadata = { title: "Buat Permintaan — WARES" };

export default async function BuatPermintaanPage({
  searchParams,
}: {
  searchParams: Promise<{ pesan?: string }>;
}) {
  const query = await searchParams;
  const profile = await requireProfile();
  const finalLokal = isLocalFinalMode();

  return (
    <div className="space-y-6">
      {query.pesan === "akses-dashboard-ditolak" ||
      query.pesan === "akses-input-stok-ditolak" ? (
        <Alert variant="warning">
          Halaman tersebut hanya bisa diakses oleh administrator.
        </Alert>
      ) : null}

      {finalLokal && <Alert variant="warning">{LOCAL_FINAL_READONLY_MESSAGE}</Alert>}
      <RequisitionForm profile={profile} readOnly={finalLokal} />
    </div>
  );
}
