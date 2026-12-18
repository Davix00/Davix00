/**
 * Sistema "Comprobante" para los SVG del perfil (mismo lenguaje visual que davidgalaviz.com).
 *
 * - Tokens copiados de D:\portfolio1\src\app\globals.css (claro / oscuro): mantener en sincronía.
 * - Fuentes: Archivo (ancho 112.5) e IBM Plex Mono, ambas con SIL Open Font License 1.1.
 *   Se piden a Google Fonts con `text=` (solo los glifos usados) y se incrustan en base64,
 *   porque GitHub muestra los SVG como <img> y ahí no se cargan fuentes externas. Se usan con
 *   alias propios ("DG Display", "DG Mono") y sin modificar el archivo que entrega Google.
 * - Sin dependencias: solo Node 18+ (fetch global).
 */

export const temas = {
  claro: {
    paper: "#f2f0e9",
    paper2: "#e8e5db",
    ink: "#121210",
    muted: "#5e5c55",
    rule: "rgba(18,18,16,0.16)",
    grid: "rgba(18,18,16,0.055)",
    accent: "#c73a12",
    /* Borde exterior de la tarjeta (separa el papel del fondo de GitHub). */
    borde: "rgba(18,18,16,0.16)",
  },
  oscuro: {
    paper: "#0f0f0d",
    paper2: "#191915",
    ink: "#eceae2",
    muted: "#9a978c",
    rule: "rgba(236,234,226,0.14)",
    grid: "rgba(236,234,226,0.045)",
    accent: "#ff6a3d",
    borde: "rgba(236,234,226,0.16)",
  },
};

export const persona = {
  nombre: "David Galavíz García",
  nombreCorto: "David Galavíz",
  apellidos: "García",
  puesto: "Desarrollador Full Stack",
  lugar: "Puebla, México",
  dominio: "davidgalaviz.com",
  folio: "DGG-0003",
  stack: [".NET", "C#", "SQL Server", "React", "TypeScript"],
};

/** Cadena original decorativa (formato ||a|b|c||), como en el hero del portfolio. */
export function cadenaOriginal(partes) {
  return `||${partes.join("|")}||`;
}

/* ───────────────────────── Fuentes ───────────────────────── */

/** Avance de IBM Plex Mono: 600 unidades por em. */
export const AVANCE_MONO = 0.6;

const FAMILIAS = {
  d8: { familia: "Archivo", ejes: "wdth,wght@112.5,800", alias: "DG Display", peso: 800 },
  d7: { familia: "Archivo", ejes: "wdth,wght@112.5,700", alias: "DG Display", peso: 700 },
  m4: { familia: "IBM Plex Mono", ejes: "wght@400", alias: "DG Mono", peso: 400 },
  m5: { familia: "IBM Plex Mono", ejes: "wght@500", alias: "DG Mono", peso: 500 },
  m6: { familia: "IBM Plex Mono", ejes: "wght@600", alias: "DG Mono", peso: 600 },
};

const PILA = {
  "DG Display": `'DG Display','Archivo','Arial Black','Helvetica Neue',Arial,sans-serif`,
  "DG Mono": `'DG Mono','IBM Plex Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`,
};

/* Con este User-Agent Google Fonts responde WOFF2 (el formato más ligero). */
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const cache = new Map();

async function descargarSubconjunto(clave, texto) {
  const { familia, ejes } = FAMILIAS[clave];
  const id = `${clave}:${texto}`;
  if (cache.has(id)) return cache.get(id);
  const consulta = `family=${encodeURIComponent(familia).replace(/%20/g, "+")}:${ejes}&text=${encodeURIComponent(texto)}`;
  const css = await fetch(`https://fonts.googleapis.com/css2?${consulta}`, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(15000),
  }).then((r) => {
    if (!r.ok) throw new Error(`Google Fonts respondió ${r.status} (${familia})`);
    return r.text();
  });
  const url = css.match(/src:\s*url\((.+?)\)\s*format\('woff2'\)/)?.[1];
  if (!url) throw new Error(`Sin WOFF2 para ${familia}`);
  const binario = await fetch(url, { signal: AbortSignal.timeout(15000) }).then((r) => {
    if (!r.ok) throw new Error(`No se pudo descargar ${familia} (${r.status})`);
    return r.arrayBuffer();
  });
  const base64 = Buffer.from(binario).toString("base64");
  cache.set(id, base64);
  return base64;
}

/**
 * Registra el texto que usa cada fuente y al final genera los @font-face con solo esos glifos.
 * `estricto`: si falla la descarga, lanza error (SVG estáticos); si no, usa la pila del sistema.
 */
export class Fuentes {
  constructor({ estricto = true } = {}) {
    this.estricto = estricto;
    this.usos = new Map();
  }

  usar(clave, texto) {
    if (!FAMILIAS[clave]) throw new Error(`Fuente desconocida: ${clave}`);
    const set = this.usos.get(clave) ?? new Set();
    for (const ch of String(texto)) set.add(ch);
    this.usos.set(clave, set);
    return esc(texto);
  }

  /** Reglas de clase para cada fuente usada (.d8, .m4, …). */
  clases() {
    return Object.entries(FAMILIAS)
      .map(([clave, f]) => `.${clave}{font-family:${PILA[f.alias]};font-weight:${f.peso}}`)
      .join("");
  }

  async css() {
    const reglas = [];
    for (const [clave, set] of this.usos) {
      // Siempre incluye el espacio normal y el no separable (alineación del arte ASCII).
      set.add(" ");
      set.add("\u00a0");
      const texto = [...set].sort().join("");
      const f = FAMILIAS[clave];
      try {
        const base64 = await descargarSubconjunto(clave, texto);
        reglas.push(
          `@font-face{font-family:'${f.alias}';font-style:normal;font-weight:${f.peso};src:url(data:font/woff2;base64,${base64}) format('woff2')}`,
        );
      } catch (error) {
        if (this.estricto) throw error;
        console.warn(`Aviso: ${error.message}; se usará la fuente del sistema.`);
      }
    }
    return reglas.join("");
  }
}

/* ───────────────────────── Utilidades SVG ───────────────────────── */

export function esc(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Espacios no separables: el texto monoespaciado conserva su alineación en cualquier navegador. */
export function nbsp(texto) {
  return String(texto).replace(/ /g, "\u00a0");
}

/** Ancho de un texto en IBM Plex Mono (px) con tracking opcional (em). */
export function anchoMono(texto, tamano, tracking = 0) {
  return [...String(texto)].length * tamano * (AVANCE_MONO + tracking);
}

export const r1 = (n) => Math.round(n * 10) / 10;
export const r3 = (n) => Math.round(n * 1000) / 1000;

/** Líneas verticales de la retícula (12 columnas) entre x0 y x1. */
export function reticula({ x0, x1, y0, y1, columnas = 12, medianil = 16 }) {
  const col = (x1 - x0 - (columnas - 1) * medianil) / columnas;
  const xs = [];
  for (let i = 0; i < columnas; i++) {
    const izq = x0 + i * (col + medianil);
    xs.push(izq, izq + col);
  }
  const d = xs.map((x) => `M${r1(x) + 0.5} ${y0}V${y1}`).join("");
  return `<path class="grid" d="${d}"/>`;
}

/** Paleta como clases CSS (fill/stroke) para no repetir colores en cada elemento. */
export function cssTema(t) {
  return [
    `.paper{fill:${t.paper}}`,
    `.paper2{fill:${t.paper2}}`,
    `.ink{fill:${t.ink}}`,
    `.muted{fill:${t.muted}}`,
    `.accent{fill:${t.accent}}`,
    `.rule{fill:${t.rule}}`,
    `.grid{stroke:${t.grid};stroke-width:1;fill:none}`,
    `.borde{fill:none;stroke:${t.borde};stroke-width:1}`,
    `.lbl{letter-spacing:.1em}`,
  ].join("");
}

/**
 * Documento SVG completo. `css` es el CSS propio de la pieza; las fuentes se agregan aquí.
 * Respeta prefers-reduced-motion: sin animaciones, cada pieza queda en su estado final.
 */
export async function documento({ ancho, alto, titulo, descripcion, css, cuerpo, fuentes }) {
  const cssFuentes = await fuentes.css();
  const licencia =
    "Fuentes incrustadas (subconjuntos): Archivo, (c) The Archivo Project Authors, e IBM Plex Mono, (c) IBM Corp., ambas con SIL Open Font License 1.1 (https://openfontlicense.org).";
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}" role="img" aria-labelledby="t d" xml:space="preserve">`,
    `<title id="t">${esc(titulo)}</title>`,
    `<desc id="d">${esc(descripcion)}</desc>`,
    `<!-- ${licencia} -->`,
    `<style>${cssFuentes}${fuentes.clases()}text{text-rendering:geometricPrecision;white-space:pre}${css}`,
    `@media (prefers-reduced-motion:reduce){*{animation:none!important}.solo-animado{display:none}}</style>`,
    cuerpo,
    `</svg>`,
  ].join("\n");
}

/** Recorta un texto monoespaciado a `max` caracteres con elipsis. */
export function recortar(texto, max) {
  const chars = [...texto];
  return chars.length <= max ? texto : `${chars.slice(0, max - 1).join("")}…`;
}

/* ───────────────────────── Animación ───────────────────────── */

/** Porcentaje de un instante (s) dentro de un ciclo (s). */
export const pct = (t, ciclo) => `${r3((t / ciclo) * 100)}%`;
