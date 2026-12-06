import type { TabelExcel } from "@/lib/ekspor-excel";
import type { RequestValues } from "@/lib/schemas";

function jumlah(value: number | string | undefined) {
  if (value === "" || value == null || !Number.isFinite(Number(value))) return null;
  return Number(value);
}

export function tabelPermintaan(data: RequestValues, tanggal?: string): TabelExcel[] {
  return [
    {
      nama: "Draft permintaan", kolom: ["Isian", "Nilai"],
      baris: [["Tanggal", tanggal ?? ""], ["Jenis pekerjaan", data.kategori.join(", ")], ["Pekerjaan", data.pekerjaan], ["Lokasi", data.lokasi], ["Penyerah", data.nama_penyerah], ["Penerima atau PIC", data.nama_penerima]],
    },
    {
      nama: "Daftar barang", kolom: ["Kode", "Sparepart", "Kategori", "Satuan", "Jumlah diminta", "Jumlah diberikan"],
      baris: data.items.filter((it) => it.nama_barang.trim()).map((it) => [it.kode_barang ?? "", it.nama_barang, it.kategori_barang, it.satuan, jumlah(it.jumlah_permintaan), jumlah(it.jumlah_diberikan)]),
    },
  ];
}
