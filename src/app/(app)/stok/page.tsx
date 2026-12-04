import { StockInfo } from "@/components/stock-info";
import { isLocalFinalMode } from "@/lib/local-mode";

export const metadata = { title: "Informasi Stok — WARES" };

export default function StokPage() {
  const dariFinal = isLocalFinalMode();
  return (
    <div className="space-y-6">
      <div>
        <h1>Informasi Stok</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted">
          {dariFinal
            ? "Stok fisik dan satuan dari tab DASHBOARD di spreadsheet final."
            : "Lihat jumlah material yang tersedia langsung dari database stok gudang."}
        </p>
      </div>
      <StockInfo dariFinal={dariFinal} />
    </div>
  );
}
