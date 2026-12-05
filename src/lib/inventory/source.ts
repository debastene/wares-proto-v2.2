import "server-only";

import { isLocalFinalMode } from "@/lib/local-mode";
import { readLocalFinal } from "@/lib/local/final-source";
import {
  getInventoryDashboard,
  getInventoryDashboardAnalysis,
  getInventoryDashboardCharts,
  getInventoryDemand,
  getInventoryOpOrder,
  getInventoryOpRencana,
  getInventoryPm,
  getInventoryPola,
  getInventoryProyeksi,
  getInventoryRmHasil,
  GoogleSheetsError,
} from "@/lib/google-sheets/client";

import dashboardFixture from "./data/dashboard.json";
import demandFixture from "./data/demand.json";
import opOrderFixture from "./data/op-order.json";
import opRencanaFixture from "./data/op-rencana.json";
import pmOverhaulFixture from "./data/pm-overhaul.json";
import polaFixture from "./data/pola.json";
import proyeksiFixture from "./data/proyeksi.json";
import rmHasilFixture from "./data/rm-hasil.json";
import type {
  AnalisisDashboardInventori,
  DashboardInventory,
  DataDemand,
  GrafikSheetFinal,
  ItemRmHasil,
  OpOrder,
  OpRencana,
  PmSchedule,
  PolaItem,
  ProyeksiStok,
  SumberData,
} from "./types";

export type { DashboardInventory, DataDemand, OpOrder, OpRencana, PmOverhaul, PmSchedule, ProyeksiStok } from "./types";

/**
 * Sumber data inventory.
 *
 * Selama Google Sheet model belum di-deploy, website membaca fixture lokal yang
 * diekstrak dari workbook "WARES Reliability x Inventory Management.xlsx" — angka
 * nyata, cocok persis dengan Excel. Begitu Apps Script siap, cukup set
 * `INVENTORY_SOURCE=sheets` untuk membaca data live. Adapter memilih endpoint
 * khusus inventori bila disetel dan memakai endpoint utama untuk workbook gabungan.
 */
function pakaiSheets(): boolean {
  return isLocalFinalMode() || process.env.INVENTORY_SOURCE?.trim().toLowerCase() === "sheets";
}

export function sumberInventory(): SumberData {
  return pakaiSheets() ? "sheets" : "fixture";
}

export async function ambilDashboardInventory(): Promise<DashboardInventory> {
  if (isLocalFinalMode()) return (await readLocalFinal()).dashboard;
  if (pakaiSheets()) return getInventoryDashboard();
  return dashboardFixture as DashboardInventory;
}

export async function ambilAnalisisDashboardAman(): Promise<AnalisisDashboardInventori | null> {
  try {
    if (isLocalFinalMode()) return (await readLocalFinal()).analysis;
    return await getInventoryDashboardAnalysis();
  } catch (error) {
    console.error("Gagal memuat analisis inventori", error);
    return null;
  }
}

export async function ambilGrafikDashboardAman(): Promise<GrafikSheetFinal[] | null> {
  try {
    if (isLocalFinalMode()) return (await readLocalFinal()).charts;
    return await getInventoryDashboardCharts();
  } catch (error) {
    console.error("Gagal memuat grafik spreadsheet final", error);
    return null;
  }
}

export async function ambilRmHasil(): Promise<{ items: ItemRmHasil[] }> {
  if (isLocalFinalMode()) return { items: (await readLocalFinal()).rmHasil };
  if (pakaiSheets()) return getInventoryRmHasil();
  return rmHasilFixture as { items: ItemRmHasil[] };
}

/** Pola demand dari DATA_SKU TERPAKAI (relatif statis); ikut toggle sumber. */
export async function ambilPolaDemand(): Promise<{ items: PolaItem[] }> {
  if (isLocalFinalMode()) return { items: (await readLocalFinal()).pola };
  if (pakaiSheets()) return getInventoryPola();
  return polaFixture as { items: PolaItem[] };
}

export async function ambilOpOrder(): Promise<OpOrder> {
  if (isLocalFinalMode()) return (await readLocalFinal()).order;
  if (pakaiSheets()) return getInventoryOpOrder();
  return opOrderFixture as OpOrder;
}

export async function ambilOpRencana(): Promise<OpRencana> {
  if (isLocalFinalMode()) return (await readLocalFinal()).rencana;
  if (pakaiSheets()) return getInventoryOpRencana();
  return opRencanaFixture as OpRencana;
}

export async function ambilBiayaSimpan() {
  return isLocalFinalMode() ? (await readLocalFinal()).biayaSimpan : undefined;
}

export async function ambilKalenderPmRm() {
  return isLocalFinalMode() ? (await readLocalFinal()).kalender : null;
}

export async function ambilPmOverhaul(): Promise<PmSchedule> {
  if (isLocalFinalMode()) return (await readLocalFinal()).pm;
  if (pakaiSheets()) return getInventoryPm();
  return pmOverhaulFixture;
}

export async function ambilProyeksiStok(): Promise<ProyeksiStok> {
  if (isLocalFinalMode()) return (await readLocalFinal()).proyeksi;
  if (pakaiSheets()) return getInventoryProyeksi();
  return proyeksiFixture as ProyeksiStok;
}

export async function ambilDataDemand(): Promise<DataDemand> {
  if (isLocalFinalMode()) return (await readLocalFinal()).demand;
  if (pakaiSheets()) return getInventoryDemand();
  return demandFixture as DataDemand;
}

/** Varian tahan-error untuk halaman: tidak pernah melempar ke SSR. */
export async function ambilDashboardInventoryAman(): Promise<
  | { ok: true; data: DashboardInventory; sumber: SumberData }
  | { ok: false; kode: string; pesan: string }
> {
  try {
    const data = await ambilDashboardInventory();
    return { ok: true, data, sumber: sumberInventory() };
  } catch (error) {
    if (error instanceof GoogleSheetsError) {
      return { ok: false, kode: error.code, pesan: error.message };
    }
    console.error("Gagal memuat dashboard inventory", error);
    return { ok: false, kode: "UNKNOWN", pesan: "Data inventory tidak dapat dimuat saat ini." };
  }
}
