"use client";

import { startTransition, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";

import { useSegarkanSaatTerlihat } from "@/components/use-segarkan-saat-terlihat";

const HALAMAN_INVENTORI = new Set([
  "/dashboard", "/detail-sku", "/proyeksi-stok", "/jadwal-pm", "/rencana-pesanan", "/biaya",
]);

export function SegarkanInventori({ aktif }: { aktif: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const segarkan = useCallback(() => {
    startTransition(() => router.refresh());
  }, [router]);

  useSegarkanSaatTerlihat(segarkan, aktif && HALAMAN_INVENTORI.has(pathname));
  return null;
}
