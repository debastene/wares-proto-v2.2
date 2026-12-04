"use client";

import { useEffect } from "react";

const JEDA_SEGAR_MS = 60_000;

export function useSegarkanSaatTerlihat(segarkan: () => void, aktif: boolean) {
  useEffect(() => {
    if (!aktif) return;
    let terakhir = Date.now();

    function bacaUlang() {
      if (document.hidden) return;
      terakhir = Date.now();
      segarkan();
    }

    function saatTerlihat() {
      if (Date.now() - terakhir >= JEDA_SEGAR_MS) bacaUlang();
    }

    const timer = window.setInterval(bacaUlang, JEDA_SEGAR_MS);
    document.addEventListener("visibilitychange", saatTerlihat);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", saatTerlihat);
    };
  }, [aktif, segarkan]);
}
