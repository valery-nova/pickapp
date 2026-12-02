/**
 * Demo showcase data: five stores with varied products (fashion, makeup, perfume, skincare, body and hair care).
 * Single source of truth for both the demo seed (store.ts) and the image generator
 * (scripts/generate-mock-assets.ts), so every product has a matching illustration under public/mock.
 */

import { existsSync } from "node:fs";

export type ArtTemplate =
  | "perfumeRect"
  | "perfumeRound"
  | "perfumeTall"
  | "bodyMist"
  | "rollOn"
  | "miniSet"
  | "lipstick"
  | "mascara"
  | "palette"
  | "compact"
  | "foundation"
  | "nailPolish"
  | "creamJar"
  | "dropper"
  | "tube"
  | "pumpBottle"
  | "soapBar"
  | "dress"
  | "bag"
  | "tote";

export interface Palette {
  bg: [string, string];
  main: string;
  shade: string;
  accent: string;
  liquid: string;
}

export type BrandMark = "house" | "sunrise" | "gem" | "drop" | "flower";

export interface MockProduct {
  name: string;
  description: string;
  category: string;
  tags: string[];
  price: number;
  stock: number;
  featured?: boolean;
  variants?: string[];
  art: { template: ArtTemplate; palette: Palette };
}

export interface MockOrder {
  customer: { name: string; email: string; phone: string };
  status: "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
  daysAgo: number;
  items: Array<{ product: number; quantity: number }>;
  notes?: string;
}

export interface MockStore {
  slug: string;
  name: string;
  description: string;
  category: string;
  owner: { email: string; fullName: string; clerkUserId: string };
  contactEmail: string;
  contactPhone: string;
  brand: { primary: string; secondary: string; mark: BrandMark; dark?: boolean };
  products: MockProduct[];
  orders: MockOrder[];
  liveTitle: string;
}

const pal = (bg1: string, bg2: string, main: string, shade: string, accent: string, liquid: string): Palette => ({
  bg: [bg1, bg2],
  main,
  shade,
  accent,
  liquid,
});

const GOLD = "#d4af37";

export const MOCK_STORES: MockStore[] = [
  {
    slug: "casa-nova",
    name: "Casa Nova",
    description: "Accesorios, ropa y productos seleccionados para mujeres emprendedoras.",
    category: "Moda y accesorios",
    owner: { email: "demo@pickapp.local", fullName: "Valentina Nova", clerkUserId: "demo-entrepreneur" },
    contactEmail: "hola@casanova.bo",
    contactPhone: "+591 70000000",
    brand: { primary: "#e11d48", secondary: "#fb7185", mark: "house" },
    liveTitle: "Nueva colección primavera",
    orders: [],
    // These four products (names, prices, stock, order) are relied on by the automated tests; keep them as they are.
    products: [
      {
        name: "Vestido Midi Floral",
        description: "Vestido midi con estampado floral, corte ligero y detalles en cintura. Ideal para looks de día o eventos.",
        category: "Ropa",
        tags: ["vestido", "floral", "midi", "mujer"],
        price: 189,
        stock: 8,
        featured: true,
        art: { template: "dress", palette: pal("#fff1f2", "#fecdd3", "#e11d48", "#9f1239", "#fda4af", "#fb7185") },
      },
      {
        name: "Bolso Tejido Natural",
        description: "Bolso tejido a mano en fibra natural con cierre de botón. Perfecto para mercado, playa o paseo.",
        category: "Accesorios",
        tags: ["bolso", "tejido", "natural", "handmade"],
        price: 95,
        stock: 12,
        featured: true,
        art: { template: "bag", palette: pal("#fefce8", "#fde68a", "#b45309", "#78350f", "#fcd34d", "#d97706") },
      },
      {
        name: "Labial Matte Cereza",
        description: "Labial mate de larga duración con acabado suave y color cereza versátil.",
        category: "Belleza",
        tags: ["labial", "mate", "beauty", "cereza"],
        price: 45,
        stock: 20,
        art: { template: "lipstick", palette: pal("#fff1f2", "#fda4af", "#1f2937", "#111827", GOLD, "#be123c") },
      },
      {
        name: "Tote Canvas Minimal",
        description: "Tote de canvas resistente con interior reforzado y tiras cortas ajustables.",
        category: "Accesorios",
        tags: ["tote", "canvas", "minimal", "trabajo"],
        price: 120,
        stock: 5,
        art: { template: "tote", palette: pal("#f8fafc", "#e2e8f0", "#d6c7a8", "#a8946c", "#1e3a5f", "#1e3a5f") },
      },
    ],
  },
  {
    slug: "aurora-beauty",
    name: "Aurora Beauty",
    description: "Maquillaje profesional y accesorios de belleza: labiales, bases, paletas y más para todos los tonos de piel.",
    category: "Maquillaje",
    owner: { email: "aurora@pickapp.local", fullName: "Aurora Salinas", clerkUserId: "demo-entrepreneur-aurora" },
    contactEmail: "ventas@aurorabeauty.bo",
    contactPhone: "+591 71111111",
    brand: { primary: "#f97316", secondary: "#ec4899", mark: "sunrise" },
    liveTitle: "Tutorial: maquillaje de noche",
    products: [
      {
        name: "Labial Mate Rosa Nude",
        description: "Labial mate cremoso de larga duración, color rosa nude que favorece todos los tonos de piel.",
        category: "Labios",
        tags: ["labial", "mate", "nude", "rosa"],
        price: 52,
        stock: 24,
        featured: true,
        variants: ["Rosa Nude", "Coral", "Ciruela"],
        art: { template: "lipstick", palette: pal("#fff7ed", "#fed7aa", "#111827", "#030712", GOLD, "#c98b8b") },
      },
      {
        name: "Labial Líquido Rojo Intenso",
        description: "Labial líquido de acabado satinado con color intenso desde la primera capa. No transfiere.",
        category: "Labios",
        tags: ["labial", "líquido", "rojo"],
        price: 58,
        stock: 15,
        art: { template: "nailPolish", palette: pal("#fef2f2", "#fecaca", "#991b1b", "#450a0a", "#111827", "#dc2626") },
      },
      {
        name: "Base Líquida Cobertura Media",
        description: "Base de cobertura media modulable con acabado natural y 12 horas de duración. Apta para piel mixta.",
        category: "Rostro",
        tags: ["base", "rostro", "cobertura", "natural"],
        price: 120,
        stock: 18,
        featured: true,
        variants: ["Claro", "Medio", "Canela", "Oscuro"],
        art: { template: "foundation", palette: pal("#fffbeb", "#fde68a", "#c08457", "#8a5a3b", GOLD, "#e0b48a") },
      },
      {
        name: "Paleta de Sombras Atardecer",
        description: "Paleta de 12 sombras mates y satinadas en tonos cálidos para looks de día y de noche.",
        category: "Ojos",
        tags: ["sombras", "paleta", "ojos", "cálidos"],
        price: 145,
        stock: 9,
        featured: true,
        art: { template: "palette", palette: pal("#fdf2f8", "#fbcfe8", "#4a2c2a", "#2b1a19", "#fde68a", "#f97316") },
      },
      {
        name: "Máscara de Pestañas Volumen Extremo",
        description: "Máscara negra intensa que levanta, separa y da volumen sin grumos. Resistente al agua.",
        category: "Ojos",
        tags: ["máscara", "pestañas", "volumen"],
        price: 68,
        stock: 30,
        art: { template: "mascara", palette: pal("#f5f3ff", "#ddd6fe", "#111827", "#030712", GOLD, "#111827") },
      },
      {
        name: "Rubor en Polvo Melocotón",
        description: "Rubor sedoso de fácil difuminado que aporta un toque de color saludable y duradero.",
        category: "Rostro",
        tags: ["rubor", "polvo", "melocotón"],
        price: 62,
        stock: 3,
        art: { template: "compact", palette: pal("#fff7ed", "#fdba74", "#7c2d12", "#431407", "#fed7aa", "#fb923c") },
      },
      {
        name: "Esmalte Gel Burdeos",
        description: "Esmalte de efecto gel con brillo espejo y secado rápido. Sin necesidad de lámpara.",
        category: "Uñas",
        tags: ["esmalte", "uñas", "burdeos"],
        price: 35,
        stock: 0,
        art: { template: "nailPolish", palette: pal("#faf5ff", "#e9d5ff", "#7f1d1d", "#450a0a", "#111827", "#9f1239") },
      },
      {
        name: "Iluminador Perla Líquido",
        description: "Iluminador líquido de acabado perlado para rostro y escote. Se mezcla con la base o se usa solo.",
        category: "Rostro",
        tags: ["iluminador", "perla", "glow"],
        price: 75,
        stock: 14,
        art: { template: "dropper", palette: pal("#fffbeb", "#fef3c7", "#e7d8c9", "#b8a38d", GOLD, "#f5e6c8") },
      },
    ],
    orders: [
      { customer: { name: "Lucía Fernández", email: "lucia@correo.bo", phone: "70011223" }, status: "pending", daysAgo: 0, items: [{ product: 0, quantity: 2 }, { product: 4, quantity: 1 }], notes: "Entrega en Sopocachi" },
      { customer: { name: "Camila Rojas", email: "camila@correo.bo", phone: "70022334" }, status: "confirmed", daysAgo: 1, items: [{ product: 2, quantity: 1 }, { product: 5, quantity: 1 }] },
      { customer: { name: "Daniela Vargas", email: "daniela@correo.bo", phone: "70033445" }, status: "shipped", daysAgo: 3, items: [{ product: 3, quantity: 1 }] },
      { customer: { name: "Valeria Mamani", email: "valeria@correo.bo", phone: "70044556" }, status: "delivered", daysAgo: 6, items: [{ product: 0, quantity: 1 }, { product: 7, quantity: 2 }] },
      { customer: { name: "Paola Quiroga", email: "paola@correo.bo", phone: "70055667" }, status: "delivered", daysAgo: 10, items: [{ product: 4, quantity: 2 }] },
      { customer: { name: "Andrea Gutiérrez", email: "andrea@correo.bo", phone: "70066778" }, status: "cancelled", daysAgo: 8, items: [{ product: 1, quantity: 1 }] },
    ],
  },
  {
    slug: "essence-parfums",
    name: "Essence Parfums",
    description: "Perfumería fina para ella y para él: fragancias de autor, colonias frescas y sets de descubrimiento.",
    category: "Perfumería",
    owner: { email: "essence@pickapp.local", fullName: "Mariana Ortiz", clerkUserId: "demo-entrepreneur-essence" },
    contactEmail: "contacto@essenceparfums.bo",
    contactPhone: "+591 72222222",
    brand: { primary: "#0f172a", secondary: "#d4af37", mark: "gem", dark: true },
    liveTitle: "Descubre tu fragancia ideal",
    products: [
      {
        name: "Eau de Parfum Noche Ámbar",
        description: "Fragancia oriental de salida cálida con notas de ámbar, vainilla y maderas. Gran duración y estela.",
        category: "Eau de parfum",
        tags: ["perfume", "ámbar", "oriental", "noche"],
        price: 420,
        stock: 10,
        featured: true,
        variants: ["50 ml", "100 ml"],
        art: { template: "perfumeRect", palette: pal("#fffbeb", "#fcd34d", "#92400e", "#451a03", GOLD, "#f59e0b") },
      },
      {
        name: "Perfume Floral Jazmín & Rosa",
        description: "Bouquet floral luminoso de jazmín, rosa de Damasco y almizcle blanco. Elegante y femenino.",
        category: "Eau de parfum",
        tags: ["perfume", "floral", "jazmín", "rosa"],
        price: 310,
        stock: 14,
        featured: true,
        variants: ["50 ml", "100 ml"],
        art: { template: "perfumeRound", palette: pal("#fdf2f8", "#fbcfe8", "#be185d", "#831843", GOLD, "#f472b6") },
      },
      {
        name: "Colonia Cítrica Brisa Marina",
        description: "Colonia fresca de bergamota, limón y notas acuáticas. Ideal para el día a día y el calor.",
        category: "Colonias",
        tags: ["colonia", "cítrica", "fresca", "unisex"],
        price: 260,
        stock: 22,
        art: { template: "perfumeTall", palette: pal("#ecfeff", "#a5f3fc", "#0e7490", "#164e63", "#e2e8f0", "#22d3ee") },
      },
      {
        name: "Eau de Parfum Vainilla Oud",
        description: "Fragancia intensa de vainilla de Madagascar, oud y pimienta rosa. Cálida, envolvente y sofisticada.",
        category: "Eau de parfum",
        tags: ["perfume", "vainilla", "oud", "intenso"],
        price: 480,
        stock: 6,
        featured: true,
        art: { template: "perfumeRect", palette: pal("#1e1b4b", "#4338ca", "#312e81", "#1e1b4b", GOLD, "#6366f1") },
      },
      {
        name: "Body Mist Frutos Rojos",
        description: "Bruma corporal ligera con notas de frambuesa, fresa y peonía. Refresca y perfuma suavemente.",
        category: "Body mist",
        tags: ["body mist", "frutos rojos", "bruma"],
        price: 95,
        stock: 40,
        art: { template: "bodyMist", palette: pal("#fff1f2", "#fecdd3", "#e11d48", "#9f1239", "#fda4af", "#fb7185") },
      },
      {
        name: "Set Miniaturas Descubrimiento",
        description: "Cinco miniaturas de 10 ml con nuestras fragancias más pedidas. El regalo perfecto para elegir tu favorita.",
        category: "Sets de regalo",
        tags: ["set", "regalo", "miniaturas"],
        price: 220,
        stock: 12,
        art: { template: "miniSet", palette: pal("#fefce8", "#fef08a", "#7c3aed", "#4c1d95", GOLD, "#a78bfa") },
      },
      {
        name: "Perfume Fresco Hombre Cedro",
        description: "Fragancia masculina de cedro, salvia y cuero suave. Sobria, fresca y de gran versatilidad.",
        category: "Perfumes para él",
        tags: ["perfume", "hombre", "cedro", "amaderado"],
        price: 380,
        stock: 2,
        art: { template: "perfumeTall", palette: pal("#f1f5f9", "#cbd5e1", "#1e293b", "#0f172a", "#94a3b8", "#334155") },
      },
      {
        name: "Roll-on Aromático Lavanda",
        description: "Perfume roll-on de bolsillo con lavanda y vainilla. Práctico para llevar y retocar durante el día.",
        category: "Roll-on",
        tags: ["roll-on", "lavanda", "viaje"],
        price: 55,
        stock: 35,
        art: { template: "rollOn", palette: pal("#faf5ff", "#e9d5ff", "#7e22ce", "#581c87", "#e9d5ff", "#c084fc") },
      },
    ],
    orders: [
      { customer: { name: "Carolina Pérez", email: "carolina@correo.bo", phone: "70101010" }, status: "pending", daysAgo: 0, items: [{ product: 0, quantity: 1 }], notes: "Regalo: incluir tarjeta" },
      { customer: { name: "Fernanda Soliz", email: "fernanda@correo.bo", phone: "70202020" }, status: "confirmed", daysAgo: 2, items: [{ product: 1, quantity: 1 }, { product: 4, quantity: 2 }] },
      { customer: { name: "Rodrigo Calle", email: "rodrigo@correo.bo", phone: "70303030" }, status: "processing", daysAgo: 3, items: [{ product: 6, quantity: 1 }] },
      { customer: { name: "Natalia Vega", email: "natalia@correo.bo", phone: "70404040" }, status: "delivered", daysAgo: 7, items: [{ product: 3, quantity: 1 }, { product: 5, quantity: 1 }] },
      { customer: { name: "Gabriela Ríos", email: "gabriela@correo.bo", phone: "70505050" }, status: "delivered", daysAgo: 12, items: [{ product: 2, quantity: 2 }] },
    ],
  },
  {
    slug: "glow-lab",
    name: "Glow Lab",
    description: "Skincare con ingredientes activos: sérums, hidratantes y protectores solares para una rutina simple y efectiva.",
    category: "Cuidado de la piel",
    owner: { email: "glow@pickapp.local", fullName: "Sofía Alarcón", clerkUserId: "demo-entrepreneur-glow" },
    contactEmail: "hola@glowlab.bo",
    contactPhone: "+591 73333333",
    brand: { primary: "#0d9488", secondary: "#34d399", mark: "drop" },
    liveTitle: "Rutina de skincare paso a paso",
    products: [
      {
        name: "Sérum Vitamina C 30 ml",
        description: "Sérum antioxidante con vitamina C al 15% que ilumina, unifica el tono y previene las manchas.",
        category: "Sérums",
        tags: ["sérum", "vitamina c", "iluminador"],
        price: 165,
        stock: 16,
        featured: true,
        art: { template: "dropper", palette: pal("#fff7ed", "#fed7aa", "#d97706", "#92400e", "#111827", "#f59e0b") },
      },
      {
        name: "Crema Hidratante Ácido Hialurónico",
        description: "Crema de textura ligera con ácido hialurónico que hidrata 48 horas sin dejar sensación grasa.",
        category: "Hidratantes",
        tags: ["crema", "hidratante", "hialurónico"],
        price: 130,
        stock: 20,
        featured: true,
        art: { template: "creamJar", palette: pal("#f0fdfa", "#99f6e4", "#0f766e", "#134e4a", "#ccfbf1", "#5eead4") },
      },
      {
        name: "Limpiador Facial en Gel",
        description: "Gel limpiador suave que elimina impurezas y maquillaje sin resecar. Apto para piel sensible.",
        category: "Limpieza",
        tags: ["limpiador", "gel", "piel sensible"],
        price: 85,
        stock: 28,
        art: { template: "pumpBottle", palette: pal("#ecfdf5", "#a7f3d0", "#059669", "#065f46", "#d1fae5", "#6ee7b7") },
      },
      {
        name: "Protector Solar FPS 50",
        description: "Protector solar facial de amplio espectro, textura fluida y sin residuo blanco. Base perfecta bajo el maquillaje.",
        category: "Protección solar",
        tags: ["protector solar", "fps 50", "diario"],
        price: 110,
        stock: 25,
        featured: true,
        art: { template: "tube", palette: pal("#fefce8", "#fde047", "#f59e0b", "#b45309", "#ffffff", "#fbbf24") },
      },
      {
        name: "Contorno de Ojos Cafeína",
        description: "Contorno de ojos con cafeína y péptidos que reduce ojeras y bolsas. Aplicador metálico refrescante.",
        category: "Contorno de ojos",
        tags: ["contorno", "ojos", "cafeína"],
        price: 98,
        stock: 4,
        art: { template: "dropper", palette: pal("#f5f3ff", "#ddd6fe", "#6d28d9", "#4c1d95", "#e9d5ff", "#a78bfa") },
      },
      {
        name: "Mascarilla Arcilla Purificante",
        description: "Mascarilla de arcilla verde que absorbe el exceso de grasa y afina los poros en 10 minutos.",
        category: "Mascarillas",
        tags: ["mascarilla", "arcilla", "poros"],
        price: 72,
        stock: 18,
        art: { template: "creamJar", palette: pal("#ecfccb", "#bef264", "#4d7c0f", "#365314", "#d9f99d", "#84cc16") },
      },
      {
        name: "Tónico Calmante Centella",
        description: "Tónico sin alcohol con centella asiática que calma, repara y prepara la piel para el sérum.",
        category: "Tónicos",
        tags: ["tónico", "centella", "calmante"],
        price: 90,
        stock: 0,
        art: { template: "perfumeTall", palette: pal("#f0fdf4", "#bbf7d0", "#15803d", "#14532d", "#dcfce7", "#4ade80") },
      },
      {
        name: "Exfoliante Suave AHA",
        description: "Exfoliante químico suave con ácido glicólico que renueva la piel y mejora la textura sin irritar.",
        category: "Tratamientos",
        tags: ["exfoliante", "aha", "renovador"],
        price: 105,
        stock: 11,
        art: { template: "dropper", palette: pal("#fdf4ff", "#f5d0fe", "#a21caf", "#701a75", "#fae8ff", "#e879f9") },
      },
    ],
    orders: [
      { customer: { name: "Mónica Aguilar", email: "monica@correo.bo", phone: "70606060" }, status: "pending", daysAgo: 0, items: [{ product: 0, quantity: 1 }, { product: 3, quantity: 1 }] },
      { customer: { name: "Alejandra Cruz", email: "alejandra@correo.bo", phone: "70707070" }, status: "confirmed", daysAgo: 1, items: [{ product: 1, quantity: 2 }] },
      { customer: { name: "Ximena Arce", email: "ximena@correo.bo", phone: "70808080" }, status: "shipped", daysAgo: 4, items: [{ product: 2, quantity: 1 }, { product: 5, quantity: 1 }] },
      { customer: { name: "Lorena Paz", email: "lorena@correo.bo", phone: "70909090" }, status: "delivered", daysAgo: 9, items: [{ product: 3, quantity: 2 }, { product: 4, quantity: 1 }] },
    ],
  },
  {
    slug: "bloom-natural",
    name: "Bloom Natural",
    description: "Cuidado de cuerpo y cabello con ingredientes naturales: argán, karité, coco y avena. Hecho con cariño.",
    category: "Cuerpo y cabello",
    owner: { email: "bloom@pickapp.local", fullName: "Elena Montaño", clerkUserId: "demo-entrepreneur-bloom" },
    contactEmail: "info@bloomnatural.bo",
    contactPhone: "+591 74444444",
    brand: { primary: "#7c3aed", secondary: "#c084fc", mark: "flower" },
    liveTitle: "Rutina capilar con productos naturales",
    products: [
      {
        name: "Shampoo Nutritivo Argán",
        description: "Shampoo suave con aceite de argán que limpia sin resecar y deja el cabello suave y brillante.",
        category: "Cabello",
        tags: ["shampoo", "argán", "nutritivo"],
        price: 78,
        stock: 30,
        featured: true,
        art: { template: "pumpBottle", palette: pal("#fffbeb", "#fde68a", "#b45309", "#78350f", "#fef3c7", "#f59e0b") },
      },
      {
        name: "Acondicionador Reparador Keratina",
        description: "Acondicionador con keratina vegetal que repara las puntas abiertas y facilita el peinado.",
        category: "Cabello",
        tags: ["acondicionador", "keratina", "reparador"],
        price: 82,
        stock: 26,
        art: { template: "pumpBottle", palette: pal("#fdf2f8", "#fbcfe8", "#be185d", "#831843", "#fce7f3", "#f472b6") },
      },
      {
        name: "Mascarilla Capilar Intensiva",
        description: "Tratamiento intensivo de karité y coco para cabello dañado. Aplica 10 minutos y enjuaga.",
        category: "Cabello",
        tags: ["mascarilla", "capilar", "karité", "coco"],
        price: 95,
        stock: 15,
        featured: true,
        art: { template: "creamJar", palette: pal("#f5f3ff", "#ddd6fe", "#7c3aed", "#4c1d95", "#ede9fe", "#a78bfa") },
      },
      {
        name: "Aceite Capilar Brillo",
        description: "Aceite ligero con vitamina E que controla el frizz y aporta brillo sin engrasar.",
        category: "Cabello",
        tags: ["aceite", "capilar", "brillo", "frizz"],
        price: 68,
        stock: 19,
        art: { template: "dropper", palette: pal("#fffbeb", "#fef3c7", "#a16207", "#713f12", GOLD, "#eab308") },
      },
      {
        name: "Crema Corporal Karité",
        description: "Crema corporal rica en manteca de karité que nutre intensamente y deja la piel suave por 24 horas.",
        category: "Cuerpo",
        tags: ["crema", "corporal", "karité"],
        price: 74,
        stock: 21,
        featured: true,
        art: { template: "creamJar", palette: pal("#fff7ed", "#fed7aa", "#c2410c", "#7c2d12", "#ffedd5", "#fb923c") },
      },
      {
        name: "Jabón Artesanal Avena y Miel",
        description: "Jabón artesanal en barra con avena coloidal y miel. Limpia suavemente y respeta la piel sensible.",
        category: "Cuerpo",
        tags: ["jabón", "artesanal", "avena", "miel"],
        price: 28,
        stock: 50,
        art: { template: "soapBar", palette: pal("#fefce8", "#fde68a", "#d6b370", "#a07d3d", "#fef3c7", "#f59e0b") },
      },
      {
        name: "Loción Corporal Coco & Vainilla",
        description: "Loción ligera de rápida absorción con aroma a coco y vainilla. Hidrata sin dejar sensación pegajosa.",
        category: "Cuerpo",
        tags: ["loción", "coco", "vainilla"],
        price: 70,
        stock: 3,
        art: { template: "pumpBottle", palette: pal("#fafaf9", "#e7e5e4", "#a8a29e", "#57534e", "#f5f5f4", "#d6d3d1") },
      },
      {
        name: "Crema de Manos Almendras",
        description: "Crema de manos de absorción rápida con aceite de almendras. Tamaño ideal para llevar en el bolso.",
        category: "Cuerpo",
        tags: ["crema de manos", "almendras", "viaje"],
        price: 38,
        stock: 33,
        art: { template: "tube", palette: pal("#f0fdf4", "#bbf7d0", "#16a34a", "#14532d", "#ffffff", "#4ade80") },
      },
    ],
    orders: [
      { customer: { name: "Teresa Condori", email: "teresa@correo.bo", phone: "71010101" }, status: "pending", daysAgo: 0, items: [{ product: 0, quantity: 1 }, { product: 1, quantity: 1 }] },
      { customer: { name: "Rosario Flores", email: "rosario@correo.bo", phone: "71020202" }, status: "processing", daysAgo: 2, items: [{ product: 4, quantity: 2 }, { product: 5, quantity: 3 }] },
      { customer: { name: "Ingrid Lara", email: "ingrid@correo.bo", phone: "71030303" }, status: "delivered", daysAgo: 5, items: [{ product: 2, quantity: 1 }] },
      { customer: { name: "Patricia Villca", email: "patricia@correo.bo", phone: "71040404" }, status: "delivered", daysAgo: 11, items: [{ product: 3, quantity: 1 }, { product: 7, quantity: 2 }] },
    ],
  },
];

export function productSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Public URL paths served by the backend under /mock (see src/app.ts). */
export const mockLogoUrl = (storeSlug: string) => `/mock/logos/${storeSlug}.svg`;
export const mockCoverUrl = (storeSlug: string) => `/mock/covers/${storeSlug}.svg`;

const photosDir = new URL("../../../public/mock/photos/", import.meta.url);

/** File name shared by the photo (.jpg) and the illustration (.svg) of a product. */
export const mockProductKey = (storeSlug: string, productName: string) => `${storeSlug}-${productSlug(productName)}`;

/** Always the generated illustration; used as the fallback and by scripts/generate-mock-assets.ts. */
export const mockIllustrationUrl = (storeSlug: string, productName: string) => `/mock/products/${mockProductKey(storeSlug, productName)}.svg`;

/** A real photo (public/mock/photos, see `npm run mock:photos`) when it exists, otherwise the illustration. */
export const mockProductUrl = (storeSlug: string, productName: string) => {
  const key = mockProductKey(storeSlug, productName);
  return existsSync(new URL(`${key}.jpg`, photosDir)) ? `/mock/photos/${key}.jpg` : mockIllustrationUrl(storeSlug, productName);
};
