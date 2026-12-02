"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { saveLogo, uploadLogo } from "@/lib/logo";

/** Business logo in the dashboard header: click it (or the text button) to upload, change or remove it. */
export function LogoUploader({ businessName, logoUrl, children }: { businessName: string; logoUrl: string | null; children: ReactNode }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar el logo.");
    } finally {
      setBusy(false);
    }
  }

  function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void change(async () => saveLogo(await uploadLogo(file)));
  }

  return (
    <div>
      <div className="flex items-center gap-4">
        <input ref={inputRef} type="file" accept="image/*" onChange={onPick} className="sr-only" aria-label="Elegir imagen del logo" />
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            aria-label={logoUrl ? "Cambiar logo" : "Subir logo"}
            className="block h-16 w-16 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm focus-visible:outline-2 focus-visible:outline-red-500 disabled:opacity-60 sm:h-20 sm:w-20"
          >
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt={`Logo de ${businessName}`} className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center bg-slate-900 text-xl font-bold text-white" aria-hidden>
                {businessName.slice(0, 2).toUpperCase()}
              </span>
            )}
          </button>
          <span className="pointer-events-none absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-red-600 text-xs text-white" aria-hidden>
            {busy ? "…" : "📷"}
          </span>
        </div>
        <div className="min-w-0">
          {children}
          <p className="mt-1 text-xs text-slate-500">
            <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} className="font-semibold text-red-700 hover:underline disabled:opacity-60">
              {busy ? "Subiendo…" : logoUrl ? "Cambiar logo" : "Subir mi logo"}
            </button>
            {logoUrl && !busy ? (
              <>
                {" · "}
                <button type="button" onClick={() => void change(() => saveLogo(""))} className="text-slate-500 hover:underline">
                  Quitar
                </button>
              </>
            ) : null}
          </p>
        </div>
      </div>
      {error ? <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
