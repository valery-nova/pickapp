"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { InventoryDTO, ProductDTO } from "@pickapp/contracts";
import { friendlyError } from "@/lib/errors";
import { formatMoney } from "@/lib/format";
import { resizeImage } from "@/lib/image";

const CATEGORIES = ["Blusas", "Vestidos", "Pantalones", "Faldas", "Chompas y abrigos", "Ropa deportiva", "Calzado", "Accesorios"];
const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "Única"];
const PLACEHOLDER = "/brand/product-placeholder.svg";

function productImage(product: ProductDTO) {
  return product.images[0]?.url ?? product.image_url ?? PLACEHOLDER;
}

type Props = { products: ProductDTO[]; inventory: InventoryDTO[] };

/** "Mi tienda": the garments the entrepreneur sells, with one simple form to add or edit them. */
export function StoreBuilder({ products, inventory }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<ProductDTO | "new" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function toggleVisible(product: ProductDTO) {
    setBusyId(product.id);
    setError(null);
    try {
      const response = await fetch(`/api/products/${product.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: product.status === "published" ? "draft" : "published" }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(friendlyError(data.error));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar la prenda.");
    } finally {
      setBusyId(null);
    }
  }

  function saved(message: string) {
    setEditing(null);
    setNotice(message);
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Tus prendas</h2>
          <p className="text-sm text-slate-600">Lo que ves aquí es lo que tus clientas ven en tu tienda.</p>
        </div>
        <button onClick={() => setEditing("new")} className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">
          + Agregar prenda
        </button>
      </div>

      {notice ? <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p> : null}
      {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

      {products.length === 0 ? (
        <div className="mt-6 rounded-3xl border-2 border-dashed border-slate-300 bg-white p-8 text-center sm:p-12">
          <p className="text-4xl" aria-hidden>👗</p>
          <h3 className="mt-3 text-lg font-semibold text-slate-900">Sube tu primera prenda</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">Toma una foto, ponle nombre y precio, y listo: ya aparece en tu tienda. Después puedes agregar tallas y cantidades.</p>
          <button onClick={() => setEditing("new")} className="mt-5 rounded-xl bg-red-600 px-5 py-3 font-semibold text-white hover:bg-red-700">
            Agregar mi primera prenda
          </button>
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {products.map((product) => {
            const stock = inventory.find((item) => item.product_id === product.id);
            const visible = product.status === "published";
            const available = stock?.available_quantity ?? 0;
            const stockLabel = !stock ? "Sin stock cargado" : available <= 0 ? "Agotado" : stock.low_stock ? `Quedan ${available}` : `${available} disponibles`;
            const stockTone = !stock || available <= 0 ? "text-red-700" : stock.low_stock ? "text-amber-700" : "text-slate-600";
            return (
              <li key={product.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={productImage(product)} alt={product.name} className={`aspect-[4/5] w-full object-cover ${visible ? "" : "opacity-60"}`} />
                  <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-xs font-semibold ${visible ? "bg-emerald-600 text-white" : "bg-slate-700 text-white"}`}>
                    {visible ? "Visible" : "Oculta"}
                  </span>
                </div>
                <div className="p-3">
                  <p className="truncate font-semibold text-slate-900">{product.name}</p>
                  <p className="text-lg font-bold text-slate-900">{formatMoney(product.price, product.currency)}</p>
                  {product.variants.length > 0 ? (
                    <p className="mt-1 text-xs text-slate-500">Tallas: {product.variants.map((variant) => variant.name).join(" · ")}</p>
                  ) : null}
                  <p className={`mt-1 text-xs font-medium ${stockTone}`}>{stockLabel}</p>
                  <div className="mt-3 flex gap-2">
                    <button onClick={() => setEditing(product)} className="flex-1 rounded-lg bg-slate-900 px-2 py-2 text-xs font-semibold text-white hover:bg-slate-700">Editar</button>
                    <button
                      onClick={() => toggleVisible(product)}
                      disabled={busyId === product.id}
                      className="flex-1 rounded-lg bg-slate-100 px-2 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200 disabled:opacity-60"
                    >
                      {visible ? "Ocultar" : "Mostrar"}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing ? (
        <ProductForm
          key={editing === "new" ? "new" : editing.id}
          product={editing === "new" ? null : editing}
          stock={editing === "new" ? null : (inventory.find((item) => item.product_id === editing.id) ?? null)}
          onClose={() => setEditing(null)}
          onSaved={saved}
        />
      ) : null}
    </div>
  );
}

function ProductForm({
  product,
  stock,
  onClose,
  onSaved,
}: {
  product: ProductDTO | null;
  stock: InventoryDTO | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(product ? productImage(product) : null);
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [sizes, setSizes] = useState<string[]>(product?.variants.map((variant) => variant.name) ?? []);
  const [quantity, setQuantity] = useState(String(stock?.quantity ?? 1));
  const [description, setDescription] = useState(product?.description ?? "");
  const [visible, setVisible] = useState(product ? product.status === "published" : true);
  const [aiUsed, setAiUsed] = useState(product?.ai_generated ?? false);
  const [busy, setBusy] = useState<"idle" | "ai" | "save">("idle");
  const [error, setError] = useState<string | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const priceNumber = Number(price.replace(",", "."));
  const nameError = touched && name.trim().length < 2 ? "Escribe el nombre de la prenda." : null;
  const priceError = touched && !(priceNumber > 0) ? "Escribe un precio mayor a 0." : null;
  const categoryOptions = category && !CATEGORIES.includes(category) ? [...CATEGORIES, category] : CATEGORIES;
  const sizeOptions = [...SIZES, ...sizes.filter((size) => !SIZES.includes(size))];

  function toggleSize(size: string) {
    setSizes((current) => (current.includes(size) ? current.filter((item) => item !== size) : [...current, size]));
  }

  async function pickFile(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    if (!picked) return;
    const resized = await resizeImage(picked);
    setFile(resized);
    setPreview(URL.createObjectURL(resized));
    setAiNote(null);
  }

  async function completeWithAi() {
    if (!file) return;
    setBusy("ai");
    setError(null);
    setAiNote(null);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("description", description);
      const response = await fetch("/api/products/draft", { method: "POST", body: form });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(friendlyError(data.error, "No se pudo usar la IA."));
      const draft = data.draft;
      if (!name.trim() && draft.name) setName(draft.name);
      if (!description.trim() && draft.description) setDescription(draft.description);
      if (!category && draft.category) setCategory(draft.category);
      if (!price && draft.suggested_price) setPrice(String(draft.suggested_price));
      setAiUsed(true);
      setAiNote("La IA completó los campos vacíos. Revisa nombre, precio y descripción antes de guardar: ella no conoce tus precios ni tus tallas.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo usar la IA.");
    } finally {
      setBusy("idle");
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (name.trim().length < 2 || !(priceNumber > 0)) return;
    setBusy("save");
    setError(null);
    try {
      let imageUrl: string | undefined;
      if (file) {
        const upload = new FormData();
        upload.set("file", file);
        const uploaded = await fetch("/api/upload", { method: "POST", body: upload });
        const uploadedData = await uploaded.json().catch(() => ({}));
        if (!uploaded.ok) throw new Error(friendlyError(uploadedData.error, "No se pudo subir la foto."));
        imageUrl = uploadedData.url;
      }
      const body = {
        name: name.trim(),
        description: description.trim(),
        category,
        price: priceNumber,
        status: visible ? "published" : "draft",
        ai_generated: aiUsed,
        initial_stock: Math.max(0, Math.floor(Number(quantity) || 0)),
        variants: sizes.map((size) => ({ name: size })),
        ...(imageUrl ? { image_url: imageUrl } : {}),
      };
      const response = await fetch(product ? `/api/products/${product.id}` : "/api/products", {
        method: product ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(friendlyError(data.error, "No se pudo guardar la prenda."));
      onSaved(product ? "Cambios guardados." : visible ? "¡Listo! Tu prenda ya está en tu tienda." : "Prenda guardada como oculta.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar la prenda.");
      setBusy("idle");
    }
  }

  const inputClass = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-200";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form
        onSubmit={save}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-form-title"
        className="flex max-h-[95vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 id="product-form-title" className="text-lg font-semibold text-slate-900">{product ? "Editar prenda" : "Agregar prenda"}</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-full px-2 py-1 text-slate-500 hover:bg-slate-100">✕</button>
        </div>

        <div className="space-y-5 overflow-y-auto px-5 py-5">
          <div>
            <p className="text-sm font-medium text-slate-700">1. Foto</p>
            <input ref={fileRef} type="file" accept="image/*" onChange={pickFile} className="sr-only" aria-label="Elegir foto de la prenda" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-2 flex w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 hover:border-red-400"
            >
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Vista previa" className="max-h-64 w-full object-contain" />
              ) : (
                <span className="py-10 text-center text-sm text-slate-600">
                  <span className="block text-3xl" aria-hidden>📷</span>
                  Toca para elegir una foto
                </span>
              )}
            </button>
            {preview ? <p className="mt-1 text-xs text-slate-500">Toca la foto para cambiarla.</p> : null}
            {file ? (
              <button
                type="button"
                onClick={completeWithAi}
                disabled={busy !== "idle"}
                className="mt-2 rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
              >
                {busy === "ai" ? "Leyendo la foto…" : "✨ Completar con IA (opcional)"}
              </button>
            ) : null}
            {aiNote ? <p className="mt-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{aiNote}</p> : null}
          </div>

          <label className="block text-sm font-medium text-slate-700">
            2. Nombre
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Ej. Vestido midi floral" className={inputClass} aria-invalid={Boolean(nameError)} />
            {nameError ? <span className="mt-1 block text-xs text-red-700">{nameError}</span> : null}
          </label>

          <label className="block text-sm font-medium text-slate-700">
            3. Precio
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 mt-0.5 -translate-y-1/2 text-slate-500">Bs</span>
              <input value={price} onChange={(event) => setPrice(event.target.value)} inputMode="decimal" placeholder="0" className={`${inputClass} pl-10`} aria-invalid={Boolean(priceError)} />
            </div>
            {priceError ? <span className="mt-1 block text-xs text-red-700">{priceError}</span> : null}
          </label>

          <div>
            <p className="text-sm font-medium text-slate-700">4. Tipo de prenda</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {categoryOptions.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={category === option}
                  onClick={() => setCategory(category === option ? "" : option)}
                  className={`rounded-full border px-3 py-1.5 text-sm ${category === option ? "border-red-600 bg-red-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-slate-700">5. Tallas disponibles</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {sizeOptions.map((size) => (
                <button
                  key={size}
                  type="button"
                  aria-pressed={sizes.includes(size)}
                  onClick={() => toggleSize(size)}
                  className={`min-w-12 rounded-xl border px-3 py-2 text-sm font-medium ${sizes.includes(size) ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="quantity" className="text-sm font-medium text-slate-700">6. ¿Cuántas unidades tienes?</label>
            <div className="mt-1 flex items-center gap-2">
              <button type="button" onClick={() => setQuantity(String(Math.max(0, (Number(quantity) || 0) - 1)))} aria-label="Una menos" className="h-11 w-11 rounded-xl border border-slate-300 text-xl text-slate-700 hover:bg-slate-50">−</button>
              <input id="quantity" value={quantity} onChange={(event) => setQuantity(event.target.value.replace(/\D/g, ""))} inputMode="numeric" className="h-11 w-20 rounded-xl border border-slate-300 text-center text-base text-slate-900" />
              <button type="button" onClick={() => setQuantity(String((Number(quantity) || 0) + 1))} aria-label="Una más" className="h-11 w-11 rounded-xl border border-slate-300 text-xl text-slate-700 hover:bg-slate-50">+</button>
            </div>
            {stock && stock.reserved_quantity > 0 ? <p className="mt-1 text-xs text-slate-500">{stock.reserved_quantity} reservadas por pedidos pendientes.</p> : null}
          </div>

          <label className="block text-sm font-medium text-slate-700">
            Descripción <span className="font-normal text-slate-500">(opcional)</span>
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} placeholder="Tela, color, cómo calza…" className={inputClass} />
          </label>

          <label className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
            <input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} className="mt-0.5 h-5 w-5 accent-red-600" />
            <span>
              <strong className="text-slate-900">Mostrar en mi tienda</strong>
              <span className="block text-xs text-slate-500">Si lo desmarcas, la prenda queda oculta hasta que la muestres.</span>
            </span>
          </label>

          {error ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
        </div>

        <div className="flex gap-3 border-t border-slate-200 bg-white px-5 py-4">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-300 px-4 py-3 font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
          <button disabled={busy !== "idle"} className="flex-1 rounded-xl bg-red-600 px-4 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-60">
            {busy === "save" ? "Guardando…" : product ? "Guardar cambios" : "Guardar prenda"}
          </button>
        </div>
      </form>
    </div>
  );
}
