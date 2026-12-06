import { Workbook } from "exceljs";
import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

const MAX_BYTES = 1_500_000;
const nilai = z.union([z.string().max(6_000), z.number().finite(), z.boolean(), z.null()]);
const dokumen = z.object({
  file: z.string().regex(/^[a-z0-9-]{1,75}$/),
  sheets: z.array(z.object({
    nama: z.string().trim().min(1).max(31).regex(/^[^\\/?*:[\]]+$/),
    kolom: z.array(z.string().trim().min(1).max(150)).min(1).max(100),
    baris: z.array(z.array(nilai).max(100)).max(12_500),
  })).min(1).max(10),
}).refine(({ sheets }) => new Set(sheets.map(({ nama }) => nama.toLowerCase())).size === sheets.length &&
  sheets.every(({ kolom, baris }) => baris.every((row) => row.length === kolom.length)) &&
  sheets.reduce((total, { kolom, baris }) => total + kolom.length * baris.length, 0) <= 100_000);

async function bacaRequest(request: Request) {
  if (!request.body || Number(request.headers.get("content-length")) > MAX_BYTES) throw new Error("Ukuran data ekspor terlalu besar.");
  const reader = request.body.getReader();
  const potongan: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > MAX_BYTES) {
      await reader.cancel();
      throw new Error("Ukuran data ekspor terlalu besar.");
    }
    potongan.push(value);
  }
  return JSON.parse(Buffer.concat(potongan).toString("utf8"));
}

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ error: "Buka halaman WARES untuk mengunduh Excel." }, { status: 403 });
  }

  let data;
  try {
    data = dokumen.parse(await bacaRequest(request));
  } catch {
    return NextResponse.json({ error: "Data ekspor tidak valid atau terlalu besar." }, { status: 400 });
  }

  try {
    const buku = new Workbook();
    buku.creator = "WARES";
    for (const { nama, kolom, baris } of data.sheets) {
      const sheet = buku.addWorksheet(nama, { views: [{ state: "frozen", ySplit: 1, showGridLines: false }] });
      sheet.addRow(kolom);
      sheet.addRows(baris);
      sheet.getRow(1).height = 24;
      sheet.getRow(1).eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF176447" } };
        cell.font = { name: "Calibri", bold: true, color: { argb: "FFFFFFFF" } };
        cell.alignment = { vertical: "middle", wrapText: true };
      });
      kolom.forEach((judul, index) => {
        const lebar = Math.max(judul.length, ...baris.slice(0, 60).map((row) => String(row[index] ?? "").length));
        sheet.getColumn(index + 1).width = Math.max(11, Math.min(55, lebar + 3));
      });
      if (baris.length) sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: baris.length + 1, column: kolom.length } };
    }
    const isi = await buku.xlsx.writeBuffer();
    return new Response(new Uint8Array(isi), { headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${data.file}.xlsx"`,
      "Cache-Control": "private, no-store",
    } });
  } catch (error) {
    console.error("Gagal membentuk workbook WARES", error);
    return NextResponse.json({ error: "Excel belum bisa dibuat. Coba lagi." }, { status: 500 });
  }
}
