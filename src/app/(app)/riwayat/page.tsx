import Link from "next/link";
import { FilePlus2, Inbox } from "lucide-react";

import { RiwayatList } from "@/components/riwayat-list";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requireProfile } from "@/lib/auth";
import { isLocalFinalMode } from "@/lib/local-mode";
import { readLocalFinal } from "@/lib/local/final-source";
import { ambilDaftarRiwayat } from "@/lib/queries";

export const metadata = { title: "Riwayat — WARES" };

export default async function RiwayatPage() {
  const profile = await requireProfile();
  if (isLocalFinalMode()) {
    let transaksi: Awaited<ReturnType<typeof readLocalFinal>>["transactions"] = [];
    let gagal = false;
    if (profile.is_admin) {
      try {
        transaksi = (await readLocalFinal()).transactions.filter((row) => row.jenis === "KELUAR");
      } catch {
        gagal = true;
      }
    }

    return (
      <section className="space-y-5">
        <h1>{profile.is_admin ? "Riwayat Permintaan" : "Riwayat Saya"}</h1>
        {profile.is_admin ? (
          <>
            <p className="text-sm text-muted">Pengeluaran barang dari tab TRANSAKSI spreadsheet final.</p>
            {gagal && <Alert variant="warning">Jurnal spreadsheet final belum bisa dimuat.</Alert>}
            {!gagal && transaksi.length === 0 && <p className="card-surface p-6">Belum ada transaksi keluar.</p>}
            {transaksi.length > 0 && (
              <div className="card-surface overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {["Tanggal", "Sparepart", "Jumlah", "Keterangan"].map((label) => (
                        <th key={label} className="px-4 py-3 font-medium">{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {transaksi.map((row) => (
                      <tr className="border-b border-border last:border-0" key={row.baris}>
                        <td className="whitespace-nowrap px-4 py-3">{row.tanggal}</td>
                        <td className="px-4 py-3">{row.nama}</td>
                        <td className="px-4 py-3 tabular-nums">{row.jumlah}</td>
                        <td className="px-4 py-3">{row.catatan || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
        <Button asChild className="w-full sm:w-auto">
          <Link href="/buat-permintaan">
            <FilePlus2 className="h-4 w-4" />
            Buat Permintaan
          </Link>
        </Button>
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
