"use client";

import { Clapperboard, RefreshCw, WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#07070b] px-6 text-center text-white">
      <div className="glass-panel max-w-md space-y-5 rounded-3xl p-8 shadow-2xl">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f5c518] text-[#09090d] shadow-[0_0_28px_rgba(245,197,24,0.45)]">
          <Clapperboard className="h-8 w-8 stroke-[2.2]" />
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-white/8 px-3.5 py-1 text-xs font-bold text-[#f5c518] ring-1 ring-[#f5c518]/30">
          <WifiOff className="h-3.5 w-3.5" />
          <span>Sin conexión · Offline</span>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            SigmaIMDb sin conexión
          </h1>
          <p className="text-sm leading-relaxed text-white/65">
            No pudimos conectar con el servidor de catálogo. Verifica tu conexión a internet e
            inténtalo de nuevo para cargar películas, series y tráilers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#f5c518] px-6 py-3 text-sm font-extrabold text-[#09090d] shadow-lg shadow-[#f5c518]/30 transition hover:bg-[#ffcf2e]"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Reintentar</span>
        </button>
      </div>
    </main>
  );
}
