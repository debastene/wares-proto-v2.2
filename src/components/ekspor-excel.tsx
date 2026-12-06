"use client";

import { Download, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import type { TabelExcel } from "@/lib/ekspor-excel";

export function EksporExcel({ file, sheets, label = "Unduh Excel", disabled = false }: {
  file: string;
  sheets: TabelExcel[] | (() => TabelExcel[]);
  label?: string;
  disabled?: boolean;
}) {
  const [siap, setSiap] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState("");

  useEffect(() => setSiap(true), []);

  async function unduh() {
    setSibuk(true);
    setPesan("");
    try {
      const response = await fetch("/api/ekspor-excel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file, sheets: typeof sheets === "function" ? sheets() : sheets }),
      });
      if (!response.ok) {
        const { error } = await response.json().catch(() => ({}));
        throw new Error(error || "Excel belum bisa diunduh.");
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `${file}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    } catch (error) {
      setPesan(error instanceof Error ? error.message : "Excel belum bisa diunduh.");
    } finally {
      setSibuk(false);
    }
  }

  return <div className="flex flex-wrap items-center gap-2">
    <Button type="button" size="sm" variant="outline" disabled={!siap || disabled || sibuk} onClick={unduh}>
      {sibuk ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
      {sibuk ? "Menyiapkan Excel…" : label}
    </Button>
    {pesan && <p role="alert" className="text-xs text-destructive">{pesan}</p>}
  </div>;
}
