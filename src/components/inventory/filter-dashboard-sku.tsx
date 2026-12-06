"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, ChevronsUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { ItemDashboard } from "@/lib/inventory/types";
import { cn } from "@/lib/utils";

export type PilihanDashboardSku = Pick<ItemDashboard, "no" | "sparepart" | "mesin">;

export function FilterDashboardSku({ opsi, terpilih }: { opsi: PilihanDashboardSku[]; terpilih?: number }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [memuat, mulai] = useTransition();
  const aktif = opsi.find((sku) => sku.no === terpilih);

  function pilih(no?: number) {
    setBuka(false);
    if (no !== terpilih) mulai(() => router.push(no === undefined ? "/dashboard" : `/dashboard?sku=${no}`, { scroll: false }));
  }

  return (
    <div className="w-full min-w-0 sm:max-w-md">
      <p id="filter-dashboard-label" className="mb-1.5 text-sm font-semibold text-ink">Filter grafik SKU</p>
      <Popover open={buka} onOpenChange={setBuka}>
        <PopoverTrigger asChild>
          <Button
            id="filter-dashboard-pilihan" type="button" variant="outline"
            aria-labelledby="filter-dashboard-label filter-dashboard-pilihan"
            aria-busy={memuat}
            className="h-10 w-full justify-between px-3 font-normal"
          >
            <span className="min-w-0 truncate">{aktif?.sparepart ?? "Keseluruhan SKU"}</span>
            <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(28rem,calc(100vw-2rem))] p-0" align="start">
          <Command>
            <CommandInput placeholder="Cari nama sparepart atau mesin…" />
            <CommandList>
              <CommandEmpty>SKU yang cocok tidak ditemukan.</CommandEmpty>
              <CommandGroup>
                <CommandItem value="Keseluruhan SKU" onSelect={() => pilih()}>
                  <Check aria-hidden className={cn("size-4 shrink-0", aktif && "invisible")} />
                  Keseluruhan SKU
                </CommandItem>
              </CommandGroup>
              <CommandGroup heading="Sparepart">
                {opsi.map(({ no, sparepart, mesin }) => (
                  <CommandItem key={no} value={String(no)} keywords={[sparepart, mesin]} onSelect={() => pilih(no)}>
                    <Check aria-hidden className={cn("size-4 shrink-0", aktif?.no !== no && "invisible")} />
                    <span className="min-w-0">
                      <span className="block font-medium">{sparepart}</span>
                      <span className="block text-xs text-muted">{mesin}</span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {memuat && <span role="status" className="mt-1 block text-xs text-muted">Memuat grafik…</span>}
    </div>
  );
}
