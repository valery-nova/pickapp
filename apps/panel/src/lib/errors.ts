const MESSAGES: Record<string, string> = {
  UNAUTHENTICATED: "Tu sesión expiró. Vuelve a entrar.",
  BUSINESS_NOT_FOUND: "Primero crea tu tienda.",
  PRODUCT_NOT_FOUND: "Esa prenda ya no existe.",
  ORDER_NOT_FOUND: "Ese pedido ya no existe.",
  INVALID_ORDER_TRANSITION: "Ese cambio de estado no es válido para este pedido.",
  INSUFFICIENT_STOCK: "No puedes dejar menos unidades que las ya reservadas por pedidos.",
  FILE_TOO_LARGE: "La foto pesa demasiado (máximo 5 MB).",
  INVALID_FILE_TYPE: "Sube una imagen (JPG o PNG).",
  FILE_REQUIRED: "Elige una foto.",
  LLM_API_KEY_MISSING: "La IA no está activada todavía. Puedes llenar los datos a mano.",
  AI_INVALID_JSON: "La IA no pudo leer la foto. Intenta con otra o llena los datos a mano.",
};

/** Turns API error codes into sentences an entrepreneur can act on. */
export function friendlyError(code: string | undefined, fallback = "Algo salió mal. Intenta de nuevo."): string {
  if (!code) return fallback;
  if (code.startsWith("VALIDATION_ERROR")) return "Revisa los datos: hay campos incompletos o inválidos.";
  return MESSAGES[code] ?? fallback;
}
