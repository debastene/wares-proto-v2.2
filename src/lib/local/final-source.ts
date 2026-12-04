import "server-only";

import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createContext, Script } from "node:vm";

import type { MasterDataItem, StockSnapshot } from "@/lib/google-sheets/client";
import type { DashboardInventory, GrafikSheetFinal } from "@/lib/inventory/types";

const workbookId = "1A1XrhoU3YEliRLcJzG3lLYd81usM4fydK7Wl4gBRwMc";
const refreshMs = 120_000;
type Cell = string | number | boolean | Date;
type Grids = Record<string, Cell[][]>;
type Transaksi = { baris: number; tanggal: string; nama: string; jenis: string; jumlah: number; catatan: string };
type Snapshot = {
  charts: GrafikSheetFinal[];
  stock: StockSnapshot;
  master: MasterDataItem[];
  transactions: Transaksi[];
  fetchedAt: number;
};

type SnapshotCache = { last?: Snapshot; loading?: Promise<Snapshot>; nextAttempt: number };
const processCache = globalThis as typeof globalThis & { waresLocalFinalCache?: SnapshotCache };
const cache = processCache.waresLocalFinalCache ??= { nextAttempt: 0 };

function readWorkbook(bytes: Buffer): Promise<Grids> {
  return new Promise((resolve, reject) => {
    const file = path.resolve("scripts/read-local-final.py");
    const python = process.env.WARES_LOCAL_PYTHON?.trim() || "python";
    const child = spawn(python, [file], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    const output: Buffer[] = [];
    const errors: Buffer[] = [];
    const timeout = setTimeout(() => child.kill(), 40_000);
    child.stdout.on("data", (chunk: Buffer) => output.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => errors.push(chunk));
    child.stdin.on("error", () => undefined);
    child.on("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timeout);
      if (code !== 0) {
        reject(new Error("Pembaca XLSX final gagal: " + Buffer.concat(errors).toString("utf8").trim().slice(-400)));
        return;
      }
      try {
        const grids = JSON.parse(Buffer.concat(output).toString("utf8"), (_key, value) =>
          value && typeof value === "object" && typeof value.date === "string"
            ? new Date(value.date + "T12:00:00+07:00")
            : value
        ) as Grids;
        resolve(grids);
      } catch (error) {
        reject(error);
      }
    });
    child.stdin.end(bytes);
  });
}

function textValue(value?: Cell): string {
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value ?? "").trim();
}

async function fetchSnapshot(): Promise<Snapshot> {
  const url = new URL(`https://docs.google.com/spreadsheets/d/${workbookId}/export`);
  url.searchParams.set("format", "xlsx");
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(90_000) });
  const type = response.headers.get("content-type") ?? "";
  if (!response.ok || !type.includes("spreadsheetml")) {
    await response.body?.cancel();
    throw new Error("Ekspor Google Sheets final belum dapat dibaca.");
  }
  const grids = await readWorkbook(Buffer.from(await response.arrayBuffer()));
  const workbook = {
    getSheetByName(name: string) {
      const rows = grids[name];
      if (!rows) return null;
      return {
        getLastRow: () => rows.length,
        getDataRange: () => ({ getValues: () => rows }),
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
  const script = await readFile(path.resolve("google-apps-script/Code.gs"), "utf8");
  const result = new Script(
    script + "\nJSON.stringify({ dashboard: getInventoryDashboard_(), charts: getInventoryDashboardCharts_().charts });",
    { filename: "Code.gs" }
  ).runInContext(createContext(context), { timeout: 8_000 }) as string;
  const { dashboard, charts } = JSON.parse(result) as { dashboard: DashboardInventory; charts: GrafikSheetFinal[] };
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
  const master = dashboard.items.map((item): MasterDataItem => {
    const row = catalog.get(item.sparepart);
    return {
      id: String(item.no), no: item.no, material_number: "", nama_barang: item.sparepart,
      kategori: textValue(row?.[1]) || item.mesin, klasifikasi: textValue(row?.[2]),
      satuan: textValue(row?.[4]) || item.satuan, rack: null, area: "", lokasi: "", status: "AKTIF",
    };
  });
  return {
    fetchedAt, charts, master, transactions,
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

export async function readLocalFinal() {
  if (!cache.loading && Date.now() >= cache.nextAttempt) {
    cache.nextAttempt = Date.now() + 15_000;
    cache.loading = fetchSnapshot().then((snapshot) => {
      cache.last = snapshot;
      cache.nextAttempt = snapshot.fetchedAt + refreshMs;
      return snapshot;
    }).finally(() => { cache.loading = undefined; });
    void cache.loading.catch((error: unknown) => console.error("Penyegaran workbook final gagal", error));
  }
  if (cache.last) return cache.last;
  if (cache.loading) return cache.loading;
  throw new Error("Workbook final belum termuat. Coba muat ulang sebentar lagi.");
}
