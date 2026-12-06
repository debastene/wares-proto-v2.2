import Link from "next/link";
import { FilePlus2, Inbox } from "lucide-react";

import { RiwayatList } from "@/components/riwayat-list";
import { EksporExcel } from "@/components/ekspor-excel";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requireProfile } from "@/lib/auth";
import { isLocalFinalMode } from "@/lib/local-mode";
import { readLocalFinal } from "@/lib/local/final-source";
import { ambilDaftarRiwayat } from "@/lib/queries";

export const metadata = { title: "Riwayat — WARES" };

type BarisPengeluaran = Awaited<ReturnType<typeof readLocalFinal>>["historyRM"][number] & { catatan?: string };

function TabelPengeluaran({ rows, denganCatatan = false }: { rows: BarisPengeluaran[]; denganCatatan?: boolean }) {
  if (rows.length === 0) return null;
  return (
    <div className="card-surface overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-border">
            {["Tanggal", "Sparepart", "Jumlah"].map((label) => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}
            {denganCatatan && <th className="px-4 py-3 font-medium">Keterangan</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr className="border-b border-border last:border-0" key={row.baris}>
              <td className="whitespace-nowrap px-4 py-3">{row.tanggal}</td>
              <td className="px-4 py-3">{row.nama}</td>
              <td className="px-4 py-3 tabular-nums">{row.jumlah}</td>
              {denganCatatan && <td className="px-4 py-3">{row.catatan || "Tanpa keterangan"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function RiwayatPage() {
  const profile = await requireProfile();
  if (isLocalFinalMode()) {
    let sumber: Awaited<ReturnType<typeof readLocalFinal>> | null = null;
    if (profile.is_admin) {
      try {
        sumber = await readLocalFinal();
      } catch {
        sumber = null;
      }
    }
    const transaksi = sumber?.transactions.filter((row) => row.jenis === "KELUAR") ?? [];

    return (
      <section className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1>{profile.is_admin ? "Riwayat Permintaan" : "Riwayat Saya"}</h1>
          <EksporExcel file="wares-riwayat" disabled={profile.is_admin && !sumber} sheets={sumber ? [
            { nama: "Transaksi keluar", kolom: ["Tanggal", "Sparepart", "Jumlah", "Keterangan"], baris: transaksi.map((r) => [r.tanggal, r.nama, r.jumlah, r.catatan]) },
            { nama: "Riwayat RM", kolom: ["Tanggal", "Sparepart", "Jumlah"], baris: sumber.historyRM.map((r) => [r.tanggal, r.nama, r.jumlah]) },
          ] : [{ nama: "Riwayat saya", kolom: ["Tanggal", "Sparepart", "Jumlah"], baris: [] }]} />
        </div>
        {profile.is_admin ? (
          <>
            <p className="text-sm text-muted">Pengeluaran barang dari tab TRANSAKSI spreadsheet final.</p>
            {!sumber && <Alert variant="warning">Jurnal spreadsheet final belum bisa dimuat.</Alert>}
            {sumber && (
              <>
                <p className="card-surface p-5 text-sm font-medium">{transaksi.length} transaksi keluar tercatat di TRANSAKSI.</p>
                <TabelPengeluaran rows={transaksi} denganCatatan />
                <details className="card-surface p-5">
                  <summary className="cursor-pointer font-semibold">
                    Riwayat pengeluaran RM ({sumber.historyRM.length} catatan)
                  </summary>
                  <p className="my-3 text-sm text-muted">Sumber data historis dari tab DATA_KELUAR (RM).</p>
                  <TabelPengeluaran rows={sumber.historyRM} />
                </details>
              </>
            )}
          </>
        ) : (
          <Alert variant="warning">Riwayat per pengguna memerlukan akun WARES yang terhubung.</Alert>
        )}
      </section>
    );
  }
  const { items: daftar, errorPesan } = await ambilDaftarRiwayat();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1>{profile.is_admin ? "Riwayat Permintaan" : "Riwayat Saya"}</h1>
          <p className="mt-1.5 text-sm text-muted">
            {profile.is_admin
              ? "Seluruh Surat Pengambilan Barang yang pernah diajukan."
              : "Surat Pengambilan Barang yang pernah kamu ajukan."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <EksporExcel file="wares-riwayat" disabled={!!errorPesan} sheets={[{
            nama: "Riwayat permintaan", kolom: ["Tanggal dibuat", "Pekerjaan", "Lokasi", "Jenis barang", "Diminta", "Diberikan", ...(profile.is_admin ? ["Pemohon"] : [])],
            baris: daftar.map((r) => [r.created_at, r.pekerjaan, r.lokasi_pekerjaan, r.jumlah_item, r.total_permintaan, r.total_diberikan, ...(profile.is_admin ? [r.nama_pemilik ?? ""] : [])]),
          }]} />
          <Button asChild className="w-full sm:w-auto">
            <Link href="/buat-permintaan">
              <FilePlus2 className="h-4 w-4" />
              Buat Permintaan
            </Link>
          </Button>
        </div>
      </div>

      {errorPesan ? (
        <Alert variant="warning">
          {errorPesan}{" "}
          <Link href="/riwayat" className="underline">
            Muat ulang
          </Link>
        </Alert>
      ) : null}

      {daftar.length === 0 && !errorPesan ? (
        <div className="card-surface flex flex-col items-center justify-center px-4 py-14 text-center sm:px-6 sm:py-16">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-light text-brand-dark">
            <Inbox className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold">Belum ada permintaan</h2>
          <p className="mt-1.5 max-w-sm text-sm text-muted">
            Permintaan yang kamu simpan akan muncul di sini, lengkap dengan tombol untuk mengunduh ulang
            PDF-nya.
          </p>
          <Button asChild className="mt-6 w-full sm:w-auto">
            <Link href="/buat-permintaan">
              <FilePlus2 className="h-4 w-4" />
              Buat Permintaan Pertama
            </Link>
          </Button>
        </div>
      ) : daftar.length > 0 ? (
        <RiwayatList daftar={daftar} isAdmin={profile.is_admin} />
      ) : null}
    </div>
  );
}
