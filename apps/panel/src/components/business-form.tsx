"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { friendlyError } from "@/lib/errors";
import { saveLogo, uploadLogo } from "@/lib/logo";

const KINDS = ["Ropa de mujer", "Ropa de hombre", "Ropa infantil", "Calzado", "Accesorios", "Otro"];

/** One short step: name, what you sell and a contact number. Everything else can be added later. */
export function BusinessForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [phone, setPhone] = useState("");
  const [description, setDescription] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

  function pickLogo(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/businesses", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          category,
          contact_phone: phone.trim(),
          description: description.trim(),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(friendlyError(data.error, "No se pudo crear la tienda."));
      if (logoFile) {
        // The store already exists; if the logo fails she can upload it again from the dashboard.
        try {
          await saveLogo(await uploadLogo(logoFile));
        } catch {
          /* ignored on purpose */
        }
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la tienda.");
      setLoading(false);
    }
  }

  const inputClass =
    "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-200";

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex items-center gap-4">
        <input ref={logoInput} type="file" accept="image/*" onChange={pickLogo} className="sr-only" aria-label="Elegir logo de la tienda" />
        <button
          type="button"
          onClick={() => logoInput.current?.click()}
          aria-label={logoPreview ? "Cambiar logo" : "Subir logo"}
          className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 text-2xl hover:border-red-400"
        >
          {logoPreview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoPreview} alt="Vista previa del logo" className="h-full w-full object-contain" />
          ) : (
            <span aria-hidden>📷</span>
          )}
        </button>
        <div className="text-sm">
          <p className="font-medium text-slate-700">Logo de tu tienda <span className="font-normal text-slate-500">(opcional)</span></p>
          <p className="text-xs text-slate-500">Toca el recuadro para elegir una imagen. Puedes cambiarla después.</p>
        </div>
      </div>

      <label className="block text-sm font-medium text-slate-700">
        Nombre de tu tienda
        <input
          required
          minLength={2}
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ej. Casa Nova Boutique"
          className={inputClass}
        />
      </label>

      <div>
        <p className="text-sm font-medium text-slate-700">¿Qué vendes?</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={category === kind}
              onClick={() => setCategory(category === kind ? "" : kind)}
              className={`rounded-full border px-3 py-1.5 text-sm ${category === kind ? "border-red-600 bg-red-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}
            >
              {kind}
            </button>
          ))}
        </div>
      </div>

      <label className="block text-sm font-medium text-slate-700">
        WhatsApp para tus clientas <span className="font-normal text-slate-500">(opcional)</span>
        <input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" placeholder="Ej. 70000000" className={inputClass} />
      </label>

      <details className="text-sm text-slate-700">
        <summary className="cursor-pointer font-medium text-slate-700">Agregar una descripción (opcional)</summary>
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          placeholder="Cuenta en una frase qué hace especial a tu tienda"
          className={inputClass}
        />
      </details>

      {error ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      <button disabled={loading || name.trim().length < 2} className="w-full rounded-xl bg-red-600 px-4 py-3 text-base font-semibold text-white hover:bg-red-700 disabled:opacity-60">
        {loading ? "Creando tu tienda…" : "Crear mi tienda"}
      </button>
    </form>
  );
}
