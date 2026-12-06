import "server-only";

import { ambilDataDemand, ambilKalenderPmRm, ambilOpOrder, ambilProyeksiStok } from "./source";
import type { GrafikSheetFinal, ItemDashboard } from "./types";

export type GrafikDashboardSku = GrafikSheetFinal & { keterangan: string };

const kunci = (value: string) => value.trim().toUpperCase().replace(/\s+/g, " ");

function cariKomponen<T extends { nama: string; mesin?: string }>(rows: T[], sku: ItemDashboard) {
  const cocok = rows.filter(({ nama }) => kunci(nama) === kunci(sku.sparepart));
  if (cocok.length === 1) return cocok[0];
  const satuMesin = cocok.filter(({ mesin }) => mesin && kunci(mesin) === kunci(sku.mesin));
  return satuMesin.length === 1 ? satuMesin[0] : undefined;
}

export async function ambilGrafikDashboardSku(sku: ItemDashboard): Promise<GrafikDashboardSku[]> {
  const [demand, proyeksi, kalender, order] = await Promise.all([
    ambilDataDemand().catch(() => null),
    ambilProyeksiStok().catch(() => null),
    ambilKalenderPmRm().catch(() => null),
    ambilOpOrder().catch(() => null),
  ]);
  const riwayat = cariKomponen(demand?.items ?? [], sku);
  const stok = cariKomponen(proyeksi?.series.map((item) => ({ ...item, mesin: item.bagian })) ?? [], sku);
  const komponen = cariKomponen(kalender?.components.map(([nama, mesin], index) => ({ nama, mesin, index })) ?? [], sku);
  const pesanan = cariKomponen(order?.series.map((item) => ({ ...item, mesin: item.bagian })) ?? [], sku);

  return [
    {
      sheet: "DASHBOARD", title: "Posisi stok pada tanggal review", type: "bar", unit: sku.satuan,
      series: ["Jumlah"],
      points: [
        { label: "Stok fisik", values: [sku.stokFisik] },
        { label: "Pesanan berjalan", values: [sku.pesananJalan] },
        { label: "Posisi persediaan", values: [sku.posisiPersediaan] },
        { label: "Target S", values: [sku.targetS] },
        { label: "Saran pesan", values: [sku.jumlahPesan] },
      ],
      keterangan: "Bandingkan posisi persediaan dengan Target S untuk melihat selisih terhadap target pada tanggal review.",
    },
    {
      sheet: "DATA_DEMAND (RM)", title: "Pemakaian RM mingguan", type: "line", unit: sku.satuan,
      series: ["Pemakaian aktual"],
      points: demand && riwayat ? demand.minggu.map((minggu, index) => ({
        label: `Minggu ${minggu}`, values: [riwayat.mingguan[index] ?? null],
      })) : [],
      keterangan: "Angka menunjukkan jumlah pemakaian historis per minggu. Nilai 0 berarti tidak ada pemakaian tercatat pada minggu itu.",
    },
    {
      sheet: "OP_STOK", title: "Proyeksi stok dan Target S", type: "line", unit: sku.satuan,
      series: ["Stok proyeksi", "Target S acuan"],
      points: proyeksi && stok ? proyeksi.reviewDates.map((tanggal, index) => {
        const proyeksiStok = stok.stok[index] ?? null;
        return { label: tanggal, values: [proyeksiStok, proyeksiStok === null ? null : sku.targetS] };
      }) : [],
      keterangan: "Stok proyeksi di bawah nol menunjukkan kekurangan. Target S memakai angka acuan dari tanggal review Dashboard.",
    },
    kalender && komponen ? {
      sheet: "KALENDER_PM_RM", title: "Rencana kebutuhan PM, RM, dan pesanan", type: "line", unit: sku.satuan,
      series: ["PM terjadwal", "Estimasi RM", "Rencana pesan"],
      points: kalender.periods.map(([awal, , jumlah]) => ({
        label: awal, values: jumlah[komponen.index] ?? [null, null, null],
      })),
      keterangan: "Tanggal menunjukkan awal periode. PM adalah kebutuhan terjadwal, RM adalah estimasi kebutuhan, dan rencana pesan menunjukkan jumlah yang disarankan.",
    } : {
      sheet: "OP_ORDER", title: "Rencana pesanan per review", type: "line", unit: sku.satuan,
      series: ["Rencana pesan"],
      points: order && pesanan ? order.reviewDates.map((tanggal, index) => ({
        label: tanggal, values: [pesanan.qty[index] ?? null],
      })) : [],
      keterangan: "Angka menunjukkan jumlah pesanan yang direncanakan pada setiap tanggal review.",
    },
  ];
}
