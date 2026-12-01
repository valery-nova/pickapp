/**
 * Draws the demo logos, covers and product illustrations as plain SVG (no fonts, filters or downloads),
 * so they render the same in browsers and in Flutter (flutter_svg). Output: apps/backend/public/mock.
 * Run: npm run mock:assets
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  MOCK_STORES,
  mockIllustrationUrl,
  type ArtTemplate,
  type BrandMark,
  type Palette,
} from "../src/lib/demo/mock-catalog";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "mock");

// --- colour helpers -----------------------------------------------------------

function rgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

/** Linear mix of two hex colours: t=0 is `a`, t=1 is `b`. */
function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = rgb(a);
  const [br, bg, bb] = rgb(b);
  const part = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return `#${part(ar, br)}${part(ag, bg)}${part(ab, bb)}`;
}

const light = (hex: string, t: number) => mix(hex, "#ffffff", t);
const dark = (hex: string, t: number) => mix(hex, "#000000", t);

const stops = (list: Array<[number, string]>) => list.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("");
const lin = (id: string, vertical: boolean, list: Array<[number, string]>) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops(list)}</linearGradient>`;
const radial = (id: string, list: Array<[number, string]>) =>
  `<radialGradient id="${id}" cx="0.35" cy="0.3" r="0.9">${stops(list)}</radialGradient>`;

// --- product scenes (800 x 1000) ----------------------------------------------

const label = (x: number, y: number, w: number, h: number, ink: string) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#ffffff" opacity="0.9"/>` +
  `<rect x="${x + w * 0.18}" y="${y + h * 0.28}" width="${w * 0.64}" height="${Math.max(6, h * 0.1)}" rx="4" fill="${ink}" opacity="0.75"/>` +
  `<rect x="${x + w * 0.3}" y="${y + h * 0.55}" width="${w * 0.4}" height="${Math.max(5, h * 0.07)}" rx="3" fill="${ink}" opacity="0.4"/>`;

const shine = (x: number, y: number, h: number) =>
  `<rect x="${x}" y="${y}" width="14" height="${h}" rx="7" fill="#ffffff" opacity="0.4"/>`;

type Drawer = (p: Palette) => { defs: string; body: string };

const common = (p: Palette) =>
  lin("glass", false, [[0, light(p.main, 0.45)], [0.45, p.main], [1, p.shade]]) +
  lin("liq", true, [[0, p.liquid], [1, mix(p.liquid, p.main, 0.55)]]) +
  lin("metal", false, [[0, light(p.accent, 0.35)], [0.5, p.accent], [1, dark(p.accent, 0.3)]]) +
  lin("body", false, [[0, light(p.main, 0.3)], [0.55, p.main], [1, p.shade]]);

const drawers: Record<ArtTemplate, Drawer> = {
  perfumeRect: (p) => ({
    defs: common(p),
    body:
      `<rect x="270" y="470" width="260" height="330" rx="28" fill="url(#glass)"/>` +
      `<rect x="288" y="560" width="224" height="224" rx="18" fill="url(#liq)" opacity="0.9"/>` +
      shine(296, 490, 290) +
      label(325, 625, 150, 96, p.shade) +
      `<rect x="366" y="428" width="68" height="48" fill="url(#metal)"/>` +
      `<rect x="338" y="316" width="124" height="118" rx="14" fill="url(#metal)"/>` +
      `<rect x="352" y="330" width="12" height="90" rx="6" fill="#ffffff" opacity="0.35"/>`,
  }),
  perfumeRound: (p) => ({
    defs: common(p) + radial("orb", [[0, light(p.liquid, 0.4)], [1, p.liquid]]),
    body:
      `<circle cx="400" cy="640" r="172" fill="url(#glass)"/>` +
      `<circle cx="400" cy="650" r="150" fill="url(#orb)" opacity="0.92"/>` +
      `<ellipse cx="335" cy="575" rx="22" ry="52" fill="#ffffff" opacity="0.38" transform="rotate(25 335 575)"/>` +
      label(335, 650, 130, 80, p.shade) +
      `<rect x="372" y="446" width="56" height="42" fill="url(#metal)"/>` +
      `<rect x="354" y="424" width="92" height="28" rx="8" fill="url(#metal)"/>` +
      `<circle cx="400" cy="372" r="66" fill="url(#metal)"/>` +
      `<ellipse cx="378" cy="352" rx="12" ry="22" fill="#ffffff" opacity="0.4"/>`,
  }),
  perfumeTall: (p) => ({
    defs: common(p),
    body:
      `<rect x="322" y="400" width="156" height="400" rx="28" fill="url(#glass)"/>` +
      `<rect x="338" y="470" width="124" height="312" rx="18" fill="url(#liq)" opacity="0.88"/>` +
      shine(340, 420, 360) +
      label(352, 580, 96, 120, p.shade) +
      `<rect x="372" y="364" width="56" height="42" fill="url(#metal)"/>` +
      `<rect x="338" y="262" width="124" height="108" rx="20" fill="${p.shade}"/>` +
      `<rect x="338" y="326" width="124" height="14" fill="url(#metal)"/>`,
  }),
  bodyMist: (p) => ({
    defs: common(p),
    body:
      `<rect x="316" y="470" width="168" height="330" rx="36" fill="url(#glass)"/>` +
      `<rect x="332" y="540" width="136" height="246" rx="22" fill="url(#liq)" opacity="0.85"/>` +
      shine(326, 490, 290) +
      label(342, 600, 116, 100, p.shade) +
      `<rect x="340" y="378" width="120" height="102" rx="24" fill="url(#body)"/>` +
      `<rect x="368" y="338" width="64" height="46" rx="12" fill="url(#metal)"/>` +
      `<rect x="420" y="348" width="62" height="14" rx="7" fill="url(#metal)"/>`,
  }),
  rollOn: (p) => ({
    defs: common(p),
    body:
      `<rect x="340" y="450" width="120" height="340" rx="46" fill="url(#glass)"/>` +
      `<rect x="354" y="530" width="92" height="244" rx="30" fill="url(#liq)" opacity="0.85"/>` +
      shine(352, 470, 290) +
      label(362, 590, 76, 84, p.shade) +
      `<rect x="352" y="338" width="96" height="122" rx="18" fill="url(#metal)"/>` +
      `<rect x="362" y="352" width="10" height="84" rx="5" fill="#ffffff" opacity="0.4"/>`,
  }),
  miniSet: (p) => {
    const tones = [p.liquid, mix(p.liquid, "#f59e0b", 0.5), mix(p.liquid, "#ec4899", 0.5), mix(p.liquid, "#22d3ee", 0.55), mix(p.liquid, "#16a34a", 0.5)];
    const bottles = tones
      .map((tone, i) => {
        const x = 196 + i * 86;
        return (
          `<rect x="${x}" y="500" width="62" height="170" rx="12" fill="${tone}"/>` +
          `<rect x="${x + 6}" y="512" width="8" height="120" rx="4" fill="#ffffff" opacity="0.45"/>` +
          `<rect x="${x + 16}" y="466" width="30" height="42" fill="url(#metal)"/>` +
          `<rect x="${x + 8}" y="426" width="46" height="46" rx="8" fill="${p.shade}"/>`
        );
      })
      .join("");
    return {
      defs: common(p),
      body:
        bottles +
        `<rect x="160" y="620" width="480" height="180" rx="20" fill="url(#body)"/>` +
        `<rect x="160" y="620" width="480" height="30" rx="10" fill="#ffffff" opacity="0.18"/>` +
        `<rect x="330" y="680" width="140" height="14" rx="7" fill="url(#metal)"/>` +
        `<rect x="360" y="708" width="80" height="10" rx="5" fill="url(#metal)" opacity="0.7"/>`,
    };
  },
  lipstick: (p) => ({
    defs: common(p),
    body:
      `<path d="M352 552 L352 424 Q352 372 400 346 Q448 372 448 424 L448 552 Z" fill="url(#liq)"/>` +
      `<path d="M372 540 L372 430 Q374 396 392 378" stroke="#ffffff" stroke-width="10" stroke-linecap="round" fill="none" opacity="0.35"/>` +
      `<rect x="340" y="548" width="120" height="48" rx="8" fill="url(#metal)"/>` +
      `<rect x="346" y="590" width="108" height="212" rx="12" fill="url(#body)"/>` +
      shine(362, 606, 180) +
      `<rect x="372" y="780" width="56" height="8" rx="4" fill="url(#metal)"/>`,
  }),
  mascara: (p) => ({
    defs: common(p),
    body:
      `<rect x="364" y="296" width="72" height="136" rx="18" fill="url(#body)"/>` +
      `<rect x="346" y="424" width="108" height="46" rx="8" fill="url(#metal)"/>` +
      `<rect x="352" y="464" width="96" height="338" rx="22" fill="url(#body)"/>` +
      shine(366, 486, 290) +
      `<rect x="372" y="620" width="56" height="8" rx="4" fill="url(#metal)"/>` +
      `<rect x="380" y="640" width="40" height="6" rx="3" fill="url(#metal)" opacity="0.7"/>`,
  }),
  palette: (p) => {
    const pans: string[] = [];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        const i = row * 4 + col;
        const t = i / 11;
        const tone = i % 2 === 0 ? mix(p.accent, p.main, t) : mix(p.liquid, p.shade, t);
        pans.push(`<rect x="${192 + col * 108}" y="${520 + row * 76}" width="92" height="62" rx="12" fill="${tone}"/>`);
      }
    }
    return {
      defs: common(p) + lin("mirror", true, [[0, "#f8fafc"], [1, "#cbd5e1"]]),
      body:
        `<rect x="160" y="196" width="480" height="276" rx="30" fill="${p.shade}"/>` +
        `<rect x="188" y="222" width="424" height="224" rx="18" fill="url(#mirror)"/>` +
        `<polygon points="230,222 300,222 220,446 188,446 188,420" fill="#ffffff" opacity="0.4"/>` +
        `<rect x="160" y="490" width="480" height="304" rx="30" fill="url(#body)"/>` +
        pans.join(""),
    };
  },
  compact: (p) => ({
    defs: common(p) + radial("powder", [[0, light(p.liquid, 0.45)], [1, p.liquid]]),
    body:
      `<circle cx="400" cy="520" r="250" fill="url(#body)"/>` +
      `<circle cx="400" cy="520" r="232" fill="none" stroke="url(#metal)" stroke-width="10"/>` +
      `<circle cx="400" cy="520" r="196" fill="url(#powder)"/>` +
      `<circle cx="400" cy="520" r="110" fill="#ffffff" opacity="0.12"/>` +
      `<path d="M270 470 Q400 380 530 470" stroke="#ffffff" stroke-width="10" stroke-linecap="round" fill="none" opacity="0.3"/>`,
  }),
  foundation: (p) => ({
    defs: common(p),
    body:
      `<rect x="316" y="520" width="168" height="282" rx="28" fill="url(#liq)"/>` +
      `<rect x="316" y="520" width="168" height="282" rx="28" fill="url(#glass)" opacity="0.25"/>` +
      shine(330, 540, 240) +
      label(340, 640, 120, 80, p.shade) +
      `<rect x="380" y="478" width="40" height="48" fill="url(#metal)"/>` +
      `<rect x="354" y="416" width="92" height="66" rx="12" fill="url(#body)"/>` +
      `<rect x="438" y="434" width="66" height="20" rx="10" fill="url(#body)"/>`,
  }),
  nailPolish: (p) => ({
    defs: common(p),
    body:
      `<rect x="300" y="590" width="200" height="212" rx="42" fill="url(#liq)"/>` +
      `<rect x="318" y="610" width="14" height="150" rx="7" fill="#ffffff" opacity="0.4"/>` +
      `<rect x="366" y="552" width="68" height="46" fill="${dark(p.main, 0.2)}"/>` +
      `<rect x="350" y="326" width="100" height="232" rx="20" fill="url(#body)"/>` +
      `<rect x="350" y="500" width="100" height="26" fill="url(#metal)"/>` +
      shine(364, 344, 140),
  }),
  creamJar: (p) => ({
    defs: common(p),
    body:
      `<rect x="250" y="604" width="300" height="196" rx="36" fill="url(#body)"/>` +
      shine(272, 628, 140) +
      label(318, 650, 164, 100, p.shade) +
      `<rect x="232" y="516" width="336" height="100" rx="26" fill="url(#metal)"/>` +
      `<rect x="252" y="530" width="12" height="70" rx="6" fill="#ffffff" opacity="0.4"/>`,
  }),
  dropper: (p) => ({
    defs: common(p),
    body:
      `<rect x="310" y="520" width="180" height="282" rx="30" fill="url(#glass)"/>` +
      `<rect x="326" y="620" width="148" height="166" rx="18" fill="url(#liq)" opacity="0.7"/>` +
      shine(322, 540, 240) +
      label(346, 640, 108, 100, p.shade) +
      `<rect x="346" y="476" width="108" height="58" rx="10" fill="url(#metal)"/>` +
      `<rect x="370" y="336" width="60" height="148" rx="30" fill="${p.shade}"/>` +
      `<rect x="380" y="352" width="10" height="96" rx="5" fill="#ffffff" opacity="0.3"/>`,
  }),
  tube: (p) => ({
    defs: common(p),
    body:
      `<path d="M334 272 L466 272 L488 742 L312 742 Z" fill="url(#body)"/>` +
      `<rect x="330" y="240" width="140" height="36" rx="4" fill="${p.shade}"/>` +
      [0, 1, 2, 3, 4, 5].map((i) => `<rect x="${340 + i * 22}" y="244" width="6" height="28" fill="#ffffff" opacity="0.25"/>`).join("") +
      `<rect x="360" y="400" width="80" height="12" rx="6" fill="#ffffff" opacity="0.9"/>` +
      `<rect x="372" y="430" width="56" height="9" rx="4" fill="#ffffff" opacity="0.6"/>` +
      `<path d="M352 300 L342 700" stroke="#ffffff" stroke-width="10" stroke-linecap="round" opacity="0.28"/>` +
      `<rect x="318" y="738" width="164" height="66" rx="14" fill="url(#metal)"/>`,
  }),
  pumpBottle: (p) => ({
    defs: common(p),
    body:
      `<rect x="280" y="500" width="240" height="302" rx="46" fill="url(#body)"/>` +
      shine(300, 524, 240) +
      label(322, 590, 156, 130, p.shade) +
      `<rect x="378" y="456" width="44" height="50" fill="url(#metal)"/>` +
      `<rect x="334" y="408" width="132" height="54" rx="14" fill="url(#metal)"/>` +
      `<rect x="440" y="420" width="78" height="22" rx="11" fill="url(#metal)"/>`,
  }),
  soapBar: (p) => ({
    defs: common(p),
    body:
      `<g transform="rotate(8 400 640)"><rect x="220" y="560" width="360" height="170" rx="46" fill="${dark(p.main, 0.12)}"/></g>` +
      `<g transform="rotate(-6 400 700)"><rect x="210" y="610" width="380" height="186" rx="48" fill="url(#body)"/>` +
      `<circle cx="400" cy="703" r="48" fill="${p.shade}" opacity="0.22"/>` +
      `<circle cx="400" cy="703" r="30" fill="none" stroke="${p.shade}" stroke-width="5" opacity="0.4"/></g>` +
      `<ellipse cx="190" cy="760" rx="26" ry="12" fill="${p.accent}" transform="rotate(-30 190 760)"/>` +
      `<ellipse cx="612" cy="772" rx="26" ry="12" fill="${p.accent}" transform="rotate(30 612 772)"/>`,
  }),
  dress: (p) => {
    const dots = [
      [360, 560], [455, 610], [320, 690], [420, 730], [520, 700], [395, 640], [290, 760], [505, 770], [440, 520],
    ]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="16" fill="${p.accent}"/><circle cx="${x}" cy="${y}" r="6" fill="${p.liquid}"/>`)
      .join("");
    return {
      defs: common(p),
      body:
        `<path d="M336 262 Q352 330 400 344 Q448 330 464 262 L488 274 L478 430 Q524 560 612 792 Q400 836 188 792 Q276 560 322 430 L312 274 Z" fill="url(#body)"/>` +
        dots +
        `<rect x="322" y="424" width="156" height="22" rx="6" fill="${p.shade}"/>` +
        `<path d="M400 252 Q400 226 424 222" stroke="${p.shade}" stroke-width="8" stroke-linecap="round" fill="none"/>`,
    };
  },
  bag: (p) => {
    const weave = [520, 560, 600, 640, 680, 720, 760]
      .map((y) => `<path d="M236 ${y} Q400 ${y + 14} 564 ${y}" stroke="${p.accent}" stroke-width="5" fill="none" opacity="0.6"/>`)
      .join("");
    return {
      defs: common(p),
      body:
        `<path d="M300 480 C296 330 504 330 500 480" stroke="${p.shade}" stroke-width="24" fill="none" stroke-linecap="round"/>` +
        `<path d="M244 520 Q244 472 292 472 L508 472 Q556 472 556 520 L590 764 Q594 804 552 804 L248 804 Q206 804 210 764 Z" fill="url(#body)"/>` +
        weave +
        `<circle cx="400" cy="560" r="24" fill="${p.shade}"/><circle cx="400" cy="560" r="10" fill="${p.accent}"/>`,
    };
  },
  tote: (p) => ({
    defs: common(p),
    body:
      `<path d="M308 440 C308 320 372 320 372 440" stroke="${p.shade}" stroke-width="22" fill="none" stroke-linecap="round"/>` +
      `<path d="M428 440 C428 320 492 320 492 440" stroke="${p.shade}" stroke-width="22" fill="none" stroke-linecap="round"/>` +
      `<rect x="236" y="430" width="328" height="372" rx="12" fill="url(#body)"/>` +
      `<rect x="236" y="570" width="328" height="44" fill="${p.accent}"/>` +
      `<rect x="318" y="660" width="164" height="80" rx="8" fill="#ffffff" opacity="0.85"/>` +
      `<rect x="338" y="684" width="124" height="9" rx="4" fill="${p.accent}" opacity="0.8"/>` +
      `<rect x="362" y="708" width="76" height="7" rx="3" fill="${p.accent}" opacity="0.5"/>`,
  }),
};

function productSvg(template: ArtTemplate, p: Palette): string {
  const { defs, body } = drawers[template](p);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000">` +
    `<defs>${lin("bg", true, [[0, p.bg[0]], [1, p.bg[1]]])}${defs}</defs>` +
    `<rect width="800" height="1000" fill="url(#bg)"/>` +
    `<circle cx="400" cy="520" r="340" fill="#ffffff" opacity="0.34"/>` +
    `<circle cx="400" cy="520" r="250" fill="#ffffff" opacity="0.24"/>` +
    `<ellipse cx="400" cy="812" rx="240" ry="24" fill="#000000" opacity="0.12"/>` +
    body +
    `</svg>`
  );
}

// --- logos and covers -----------------------------------------------------------

function markShapes(mark: BrandMark, ink: string, accent: string): string {
  switch (mark) {
    case "house":
      return (
        `<path d="M58 180 V118 L128 60 L198 118 V180 Z" fill="${ink}"/>` +
        `<path d="M104 180 V142 a24 24 0 0 1 48 0 V180 Z" fill="${accent}"/>` +
        `<rect x="50" y="186" width="156" height="10" rx="5" fill="${ink}"/>`
      );
    case "sunrise":
      return (
        `<path d="M56 166 a72 72 0 0 1 144 0 Z" fill="${ink}"/>` +
        [-60, -30, 0, 30, 60].map((a) => `<rect x="124" y="48" width="8" height="26" rx="4" fill="${ink}" transform="rotate(${a} 128 166)"/>`).join("") +
        `<rect x="48" y="180" width="160" height="10" rx="5" fill="${ink}"/>` +
        `<rect x="76" y="198" width="104" height="8" rx="4" fill="${ink}" opacity="0.6"/>`
      );
    case "gem":
      return (
        `<path d="M86 90 H170 L206 130 L128 208 L50 130 Z" fill="${ink}"/>` +
        `<path d="M50 130 L86 90 L128 130 Z" fill="#ffffff" opacity="0.28"/>` +
        `<path d="M170 90 L206 130 L128 130 Z" fill="#000000" opacity="0.18"/>` +
        `<path d="M50 130 H206 L128 208 Z" fill="${accent}" opacity="0.55"/>` +
        `<path d="M86 90 L128 130 L170 90" fill="none" stroke="${accent}" stroke-width="5" opacity="0.7"/>`
      );
    case "drop":
      return (
        `<path d="M128 50 C100 90 70 120 70 156 a58 58 0 0 0 116 0 C186 120 156 90 128 50 Z" fill="${ink}"/>` +
        `<ellipse cx="108" cy="150" rx="10" ry="22" fill="${accent}" opacity="0.35" transform="rotate(20 108 150)"/>` +
        `<path d="M200 62 l6 16 16 6 -16 6 -6 16 -6 -16 -16 -6 16 -6 z" fill="${ink}"/>` +
        `<path d="M64 80 l4 11 11 4 -11 4 -4 11 -4 -11 -11 -4 11 -4 z" fill="${ink}" opacity="0.8"/>`
      );
    case "flower":
      return (
        [0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="128" cy="84" rx="22" ry="38" fill="${ink}" opacity="0.92" transform="rotate(${a} 128 128)"/>`).join("") +
        `<circle cx="128" cy="128" r="24" fill="${accent}"/>`
      );
  }
}

function logoSvg(mark: BrandMark, primary: string, secondary: string, darkBrand: boolean): string {
  const from = darkBrand ? primary : primary;
  const to = darkBrand ? "#334155" : secondary;
  const ink = darkBrand ? secondary : "#ffffff";
  const accent = darkBrand ? primary : primary;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">` +
    `<defs>${lin("g", false, [[0, from], [1, to]]).replace('y2="0"', 'y2="1"')}</defs>` +
    `<rect width="256" height="256" rx="58" fill="url(#g)"/>` +
    `<circle cx="206" cy="46" r="70" fill="#ffffff" opacity="0.08"/>` +
    markShapes(mark, ink, accent) +
    `</svg>`
  );
}

function coverSvg(mark: BrandMark, primary: string, secondary: string, darkBrand: boolean): string {
  const to = darkBrand ? "#334155" : secondary;
  const ink = darkBrand ? secondary : "#ffffff";
  const dots = Array.from({ length: 14 }, (_, i) => `<circle cx="${80 + i * 52}" cy="${440 + (i % 3) * 18}" r="${3 + (i % 4)}" fill="#ffffff" opacity="0.28"/>`).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 500" width="1600" height="500" preserveAspectRatio="xMidYMid slice">` +
    `<defs>${lin("c", false, [[0, primary], [1, to]]).replace('y2="0"', 'y2="0.6"')}</defs>` +
    `<rect width="1600" height="500" fill="url(#c)"/>` +
    `<circle cx="1360" cy="60" r="320" fill="#ffffff" opacity="0.1"/>` +
    `<circle cx="1180" cy="420" r="200" fill="#ffffff" opacity="0.08"/>` +
    `<circle cx="140" cy="440" r="260" fill="#ffffff" opacity="0.08"/>` +
    `<circle cx="1360" cy="60" r="250" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.25"/>` +
    `<g transform="translate(1040 70) scale(1.55)" opacity="0.16">${markShapes(mark, ink, to)}</g>` +
    dots +
    `</svg>`
  );
}

// --- main -----------------------------------------------------------------------

rmSync(root, { recursive: true, force: true });
for (const dir of ["logos", "covers", "products"]) mkdirSync(path.join(root, dir), { recursive: true });

let count = 0;
for (const store of MOCK_STORES) {
  const { primary, secondary, mark, dark: darkBrand = false } = store.brand;
  writeFileSync(path.join(root, "logos", `${store.slug}.svg`), logoSvg(mark, primary, secondary, darkBrand));
  writeFileSync(path.join(root, "covers", `${store.slug}.svg`), coverSvg(mark, primary, secondary, darkBrand));
  count += 2;
  for (const product of store.products) {
    const file = mockIllustrationUrl(store.slug, product.name).replace("/mock/", "");
    writeFileSync(path.join(root, file), productSvg(product.art.template, product.art.palette));
    count += 1;
  }
}
console.log(`Generated ${count} SVG files in ${root}`);
