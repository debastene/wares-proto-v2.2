import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { createContext, Script } from "node:vm";
import { Workbook, type Cell as ExcelCell } from "exceljs";
import { after } from "next/server";
import { unstable_cache } from "next/cache";

import type { MasterDataItem, StockSnapshot } from "@/lib/google-sheets/client";
import type {
  AnalisisDashboardInventori, BiayaSimpanSku, DashboardInventory, DataDemand, GrafikSheetFinal, ItemRmHasil, JumlahKalender, KalenderData,
  OpOrder, OpRencana, PmSchedule, PolaItem, ProyeksiStok,
} from "@/lib/inventory/types";

const workbookId = "1A1XrhoU3YEliRLcJzG3lLYd81usM4fydK7Wl4gBRwMc";
const refreshMs = 120_000;
type Cell = string | number | boolean | Date;
type Grids = Record<string, Cell[][]>;
type Transaksi = { baris: number; tanggal: string; nama: string; jenis: string; jumlah: number; catatan: string };
type PengeluaranRM = Pick<Transaksi, "baris" | "tanggal" | "nama" | "jumlah">;
type ModelSnapshot = {
  dashboard: DashboardInventory;
  analysis: AnalisisDashboardInventori;
  charts: GrafikSheetFinal[];
  rmHasil: ItemRmHasil[];
  pola: PolaItem[];
  order: OpOrder;
  rencana: OpRencana;
  pm: PmSchedule;
  proyeksi: ProyeksiStok;
  demand: DataDemand;
};
type Snapshot = ModelSnapshot & {
  stock: StockSnapshot;
  master: MasterDataItem[];
  transactions: Transaksi[];
  historyRM: PengeluaranRM[];
  biayaSimpan: BiayaSimpanSku[];
  kalender: KalenderData | null;
  fetchedAt: number;
};

type SnapshotCache = { last?: Snapshot; loading?: Promise<Snapshot>; nextAttempt: number };
const processCache = globalThis as typeof globalThis & { waresFinalModelCacheV6?: SnapshotCache };
const cache = processCache.waresFinalModelCacheV6 ??= { nextAttempt: 0 };

function rawValue(cell: ExcelCell): Cell {
  const value = cell.formula ? cell.result : cell.value;
  if (value == null) return "";
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value : "";
  if (typeof value !== "object") return value;
  if ("error" in value) return value.error;
  return cell.text;
}

function displayValue(value: Cell, fmt: string | undefined): string {
  if (typeof value !== "number") return textValue(value);
  if (!fmt || fmt === "General") return String(value);
  const first = fmt.split(";")[0];
  const places = first.match(/\.([0#?]+)/)?.[1];
  const percent = first.includes("%");
  const options: Intl.NumberFormatOptions = {
    maximumFractionDigits: places?.length ?? 0,
    minimumFractionDigits: places?.replace(/[^0]/g, "").length ?? 0,
    useGrouping: first.includes(","),
    style: percent ? "percent" : "decimal",
  };
  return new Intl.NumberFormat("id-ID", options).format(value);
}

async function readWorkbook(bytes: ArrayBuffer) {
  const excel = new Workbook();
  await excel.xlsx.load(bytes);
  const grids: Grids = {};
  const display: Record<string, string[][]> = {};
  excel.eachSheet((sheet) => {
    const values: Cell[][] = [];
    const formatted: string[][] = [];
    const forAnalysis = sheet.name === "ECONOMIC" || sheet.name === "COMPARISON";
    sheet.eachRow((row, rowNo) => {
      const cells: Cell[] = [];
      const labels: string[] = [];
      row.eachCell((cell, columnNo) => {
        const value = rawValue(cell);
        if (value === "") return;
        cells[columnNo - 1] = value;
        if (forAnalysis) labels[columnNo - 1] = displayValue(value, cell.numFmt);
      });
      if (cells.length) values[rowNo - 1] = Array.from(cells, (value) => value ?? "");
      if (labels.length) formatted[rowNo - 1] = Array.from(labels, (value) => value ?? "");
    });
    grids[sheet.name] = Array.from(values, (row) => row ?? []);
    if (forAnalysis) display[sheet.name] = Array.from(formatted, (row) => row ?? []);
  });
  return { grids, display };
}

function paddedDisplay(grid: string[][]) {
  const width = grid.reduce((max, row) => Math.max(max, row.length), 0);
  return grid.map((row) => Array.from({ length: width }, (_, index) => row[index] ?? ""));
}

function textValue(value?: Cell): string {
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value ?? "").trim();
}

function biayaSimpanDariCost(rows: Cell[][], items: DashboardInventory["items"]): BiayaSimpanSku[] {
  const header = rows.findIndex((row) => row.some((value) => textValue(value).toLowerCase() === "holding cost"));
  if (header < 0) return [];
  const biaya = rows[header].findIndex((value) => textValue(value).toLowerCase() === "holding cost");
  const labelKolom = rows[header].slice(0, biaya).map((value) => textValue(value).toLowerCase());
  const kolom = (label: string) => labelKolom.lastIndexOf(label);
  const [mesin, nama, jumlah] = [kolom("mesin"), kolom("sparepart"), kolom("quantity")];
  if (Math.min(mesin, nama, jumlah) < 0) return [];
  const kunci = (bagian: string, sparepart: string) => `${bagian}|${sparepart}`.toUpperCase().replace(/\s+/g, " ");
  const tarif = new Map<string, { perUnit: number; acuan: number }>();
  const ganda = new Set<string>();
  for (const row of rows.slice(header + 1)) {
    const qty = row[jumlah];
    const acuan = row[biaya];
    const bagian = textValue(row[mesin]);
    const sparepart = textValue(row[nama]);
    if (!bagian || !sparepart || typeof qty !== "number" || qty <= 0 || typeof acuan !== "number" || acuan < 0) continue;
    const key = kunci(bagian, sparepart);
    if (tarif.has(key)) ganda.add(key);
    tarif.set(key, { perUnit: acuan / qty, acuan });
  }
  return items.flatMap((item) => {
    const key = kunci(item.mesin, item.sparepart);
    const cocok = ganda.has(key) ? undefined : tarif.get(key);
    return cocok ? [{ ...cocok, nama: item.sparepart, mesin: item.mesin, satuan: item.satuan, stok: item.stokFisik }] : [];
  });
}

function kalenderDariSheet(rows: Cell[][]): KalenderData | null {
  const header = ["Awal periode", "Akhir periode", "SKU", "Mesin", "Satuan", "PM terjadwal", "Estimasi RM", "Rencana pesan"];
  if (!header.every((label, index) => rows[0]?.[index] === label)) return null;
  const tanggal = (value: Cell) => /^\d{4}-\d{2}-\d{2}$/.test(textValue(value));
  const jumlah = (value?: Cell) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
  const komponen = new Map<string, KalenderData["components"][number]>();
  const periode = new Map<string, { akhir: string; kebutuhan: Map<string, JumlahKalender> }>();
  for (const [dari, sampai, sku, bagian, unit, pm, rm, pesan] of rows.slice(1)) {
    if (!textValue(dari) && !textValue(sku)) continue;
    const [awal, akhir, nama, mesin, satuan] = [dari, sampai, sku, bagian, unit].map(textValue);
    const [qtyPm, qtyRm, qtyPesan] = [pm, rm, pesan].map(jumlah);
    if (!tanggal(awal) || !tanggal(akhir) || akhir < awal || !nama || !mesin || !satuan || qtyPm === null || qtyRm === null || qtyPesan === null) return null;
    const key = nama.toUpperCase().replace(/\s+/g, " ");
    const window = periode.get(awal) ?? { akhir, kebutuhan: new Map<string, JumlahKalender>() };
    const item = komponen.get(key);
    if (window.akhir !== akhir || window.kebutuhan.has(key) || (item && (item[1] !== mesin || item[2] !== satuan))) return null;
    window.kebutuhan.set(key, [qtyPm, qtyRm, qtyPesan]);
    periode.set(awal, window);
    komponen.set(key, [nama, mesin, satuan]);
  }
  if (!periode.size || !komponen.size) return null;
  const urutan = [...periode.keys()].sort();
  if (urutan.some((awal, index) => index > 0 && awal <= periode.get(urutan[index - 1])!.akhir)) return null;
  const sku = [...komponen.keys()];
  return {
    components: [...komponen.values()],
    periods: urutan.map((awal) => {
      const { akhir, kebutuhan } = periode.get(awal)!;
      return [awal, akhir, sku.map((key) => kebutuhan.get(key) ?? [0, 0, 0])];
    }),
  };
}

async function fetchSnapshot(): Promise<Snapshot> {
  const url = new URL(`https://docs.google.com/spreadsheets/d/${workbookId}/export`);
  url.searchParams.set("format", "xlsx");
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(55_000) });
  const type = response.headers.get("content-type") ?? "";
  if (!response.ok || !type.includes("spreadsheetml")) {
    await response.body?.cancel();
    throw new Error("Ekspor Google Sheets final belum dapat dibaca.");
  }
  const { grids, display } = await readWorkbook(await response.arrayBuffer());
  const workbook = {
    getSheetByName(name: string) {
      const rows = grids[name];
      if (!rows) return null;
      return {
        getLastRow: () => rows.length,
        getDataRange: () => ({
          getValues: () => rows,
          getDisplayValues: () => paddedDisplay(display[name] ?? rows.map((row) => row.map(textValue))),
        }),
        getRange: (row: number, col: number, height: number, width: number) => ({
          getValues: () => Array.from({ length: height }, (_, y) =>
            Array.from({ length: width }, (_, x) => rows[row + y - 1]?.[col + x - 1] ?? "")
          ),
        }),
      };
    },
  };
  const project = { getProperty: (key: string) => key === "WARES_INVENTORY_SPREADSHEET_ID" ? workbookId : null };
  const dateFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" });
  const context = {
    SpreadsheetApp: { openById: () => workbook },
    PropertiesService: { getScriptProperties: () => project },
    Utilities: { formatDate: (date: Date) => dateFormat.format(date) },
  };
  const script = await readFile(path.join(process.cwd(), "google-apps-script/Code.gs"), "utf8");
  const result = new Script(
    script + `\nJSON.stringify({
      dashboard: getInventoryDashboard_(), analysis: getInventoryDashboardAnalysis_(),
      charts: getInventoryDashboardCharts_().charts, rmHasil: getInventoryRmHasil_(),
      pola: getInventoryPola_(), order: getInventoryOpOrder_(), rencana: getInventoryOpRencana_(),
      pm: getInventoryPm_(), proyeksi: getInventoryProyeksi_(), demand: getInventoryDemand_()
    });`,
    { filename: "Code.gs" }
  ).runInContext(createContext(context), { timeout: 8_000 }) as string;
  const model = JSON.parse(result) as ModelSnapshot;
  const { dashboard } = model;
  const kalender = kalenderDariSheet(grids.KALENDER_PM_RM ?? []);
  if (kalender) model.charts.push({
    sheet: "KALENDER_PM_RM",
    title: "SKU yang dibutuhkan per minggu",
    type: "line",
    unit: "SKU",
    series: ["PM terjadwal", "Estimasi RM"],
    points: kalender.periods.map(([awal, , kebutuhan]) => ({
      label: awal,
      values: [kebutuhan.filter(([pm]) => pm > 0).length, kebutuhan.filter(([, rm]) => rm > 0).length],
    })),
  });
  const catalog = new Map(
    (grids["DATA_SKU TERPAKAI"] ?? []).slice(1)
      .filter((row) => textValue(row[0]))
      .map((row) => [textValue(row[0]), row])
  );
  if (!dashboard.items.length || !catalog.size) throw new Error("Katalog SKU final kosong.");

  const fetchedAt = Date.now();
  const transactions = (grids.TRANSAKSI ?? []).slice(4).flatMap(([date, name, kind, qty, note], index) => {
    const jenis = textValue(kind).toUpperCase();
    if (!textValue(date) || !textValue(name) || !["MASUK", "KELUAR", "PESAN"].includes(jenis) || typeof qty !== "number") return [];
    return [{ baris: index + 5, tanggal: textValue(date), nama: textValue(name), jenis, jumlah: qty, catatan: textValue(note) }];
  });
  const historyRM = (grids["DATA_KELUAR (RM)"] ?? []).slice(1).flatMap(([date, name, , qty], index) => {
    const tanggal = textValue(date);
    const nama = textValue(name);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal) || !nama || typeof qty !== "number" || qty <= 0) return [];
    return [{ baris: index + 2, tanggal, nama, jumlah: qty }];
  }).sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.baris - a.baris);
  const master = dashboard.items.map((item): MasterDataItem => {
    const row = catalog.get(item.sparepart);
    return {
      id: String(item.no), no: item.no, material_number: "", nama_barang: item.sparepart,
      kategori: textValue(row?.[1]) || item.mesin, klasifikasi: textValue(row?.[2]),
      ecr: textValue(row?.[3]) || item.ecr,
      satuan: textValue(row?.[4]) || item.satuan, rack: null, area: "", lokasi: "", status: "AKTIF",
    };
  });
  return {
    ...model, fetchedAt, master, transactions, historyRM,
    biayaSimpan: biayaSimpanDariCost(grids.COST ?? [], dashboard.items),
    kalender,
    stock: {
      items: dashboard.items.map((item, index) => ({
        kode_barang: null, nama_barang: item.sparepart, stok: item.stokFisik,
        kategori: master[index].kategori, satuan: master[index].satuan ?? "",
        lokasi: "", rack: null, area: "",
      })),
      reportSheet: "final · DASHBOARD",
      keterangan: [...new Set(transactions.filter((row) => row.jenis === "MASUK" && row.catatan).map((row) => row.catatan))],
      generatedAt: new Date(fetchedAt).toISOString(),
    },
  };
}

const readSharedFinal = unstable_cache(fetchSnapshot, ["wares-final-workbook-export-v6"], { revalidate: 120 });

export async function readLocalFinal() {
  const production = process.env.NODE_ENV === "production";
  if (!cache.loading && Date.now() >= cache.nextAttempt) {
    cache.nextAttempt = Date.now() + 15_000;
    const load = production ? readSharedFinal : fetchSnapshot;
    cache.loading = load().then((snapshot) => {
      cache.last = snapshot;
      cache.nextAttempt = Math.max(Date.now() + 10_000, snapshot.fetchedAt + refreshMs);
      return snapshot;
    }).finally(() => { cache.loading = undefined; });
    const penyegaran = cache.loading.catch((error: unknown) => console.error("Penyegaran workbook final gagal", error));
    if (production && cache.last) after(async () => { await penyegaran; });
  }
  if (cache.last) return cache.last;
  if (cache.loading) return cache.loading;
  throw new Error("Workbook final belum termuat. Coba muat ulang sebentar lagi.");
}
