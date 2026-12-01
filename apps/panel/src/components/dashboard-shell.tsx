"use client";

import { useState, type ReactNode } from "react";
import { LogoUploader } from "@/components/logo-uploader";

export type DashboardTab = "tienda" | "pedidos" | "live" | "resumen";

type Props = {
  businessName: string;
  logoUrl: string | null;
  storeSlug: string;
  productCount: number;
  publishedCount: number;
  pendingOrders: number;
  initialTab: DashboardTab;
  panels: Record<DashboardTab, ReactNode>;
};

/** Dashboard frame: store link, "first steps" guide and four plain-language tabs. */
export function DashboardShell({ businessName, logoUrl, storeSlug, productCount, publishedCount, pendingOrders, initialTab, panels }: Props) {
  const [tab, setTab] = useState<DashboardTab>(initialTab);
  const [copied, setCopied] = useState(false);

  const tabs: Array<{ id: DashboardTab; label: string; badge?: number }> = [
    { id: "tienda", label: "Mi tienda" },
    { id: "pedidos", label: "Pedidos", badge: pendingOrders },
    { id: "live", label: "LIVE" },
    { id: "resumen", label: "Resumen" },
  ];

  const steps = [
    { done: true, label: "Crear tu tienda" },
    { done: productCount >= 1, label: "Subir tu primera prenda" },
    { done: publishedCount >= 3, label: "Tener al menos 3 prendas visibles" },
  ];
  const doneCount = steps.filter((step) => step.done).length;

  function select(next: DashboardTab) {
    setTab(next);
    window.history.replaceState(null, "", next === "tienda" ? "/dashboard" : `/dashboard?tab=${next}`);
  }

  async function copyLink() {
    const url = `${window.location.origin}/store/${storeSlug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copia este enlace:", url);
    }
  }

  return (
    <div>
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <LogoUploader businessName={businessName} logoUrl={logoUrl}>
          <p className="text-sm font-semibold uppercase tracking-wide text-red-600">Panel de emprendedora</p>
          <h1 className="mt-1 truncate text-2xl font-bold text-slate-900 sm:text-3xl">{businessName}</h1>
        </LogoUploader>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <a href={`/store/${storeSlug}`} target="_blank" rel="noreferrer" className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700">
            Ver mi tienda ↗
          </a>
          <button onClick={copyLink} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50">
            {copied ? "¡Enlace copiado!" : "Copiar enlace para compartir"}
          </button>
        </div>
      </section>

      {doneCount < steps.length ? (
        <section className="mt-4 rounded-3xl border border-red-100 bg-red-50 p-5" aria-label="Primeros pasos">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold text-slate-900">Arma tu tienda en 3 pasos</h2>
            <span className="text-sm font-medium text-red-700">{doneCount} de {steps.length}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-red-100" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneCount}>
            <div className="h-full rounded-full bg-red-600 transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
          </div>
          <ol className="mt-3 space-y-1.5 text-sm">
            {steps.map((step) => (
              <li key={step.label} className={`flex items-center gap-2 ${step.done ? "text-slate-500" : "font-medium text-slate-900"}`}>
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${step.done ? "bg-emerald-600 text-white" : "border border-slate-400 text-transparent"}`} aria-hidden>✓</span>
                <span className={step.done ? "line-through" : ""}>{step.label}</span>
                {step.done ? <span className="sr-only">(hecho)</span> : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <div role="tablist" aria-label="Secciones del panel" className="mt-6 flex gap-1 overflow-x-auto border-b border-slate-200 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((item) => (
          <button
            key={item.id}
            role="tab"
            id={`tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`panel-${item.id}`}
            onClick={() => select(item.id)}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${tab === item.id ? "border-red-600 text-red-700" : "border-transparent text-slate-600 hover:text-slate-900"}`}
          >
            {item.label}
            {item.badge ? <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs text-white">{item.badge}</span> : null}
          </button>
        ))}
      </div>

      {tabs.map((item) => (
        <section key={item.id} role="tabpanel" id={`panel-${item.id}`} aria-labelledby={`tab-${item.id}`} hidden={tab !== item.id} className="mt-6">
          {panels[item.id]}
        </section>
      ))}
    </div>
  );
}
