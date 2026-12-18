#!/usr/bin/env node
/**
 * Enmarca la "culebrita" de Platane/snk en el estilo "Comprobante" (claro y oscuro).
 *
 * Uso en el workflow (después de Platane/snk):
 *   node scripts/culebrita.mjs --entrada dist/snk --salida dist/culebrita
 *   (lee claro.svg y oscuro.svg de --entrada y escribe culebrita-claro.svg / -oscuro.svg)
 *
 * Vista previa local (sin GitHub Actions):
 *   node scripts/culebrita.mjs --vista-previa --usuario Davix00 --salida vista-previa
 *   Dibuja la cuadrícula pública de contribuciones (sin culebrita) con la leyenda "vista previa".
 *
 * Si el SVG de snk cambia de formato y no se puede enmarcar, se publica tal cual.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { temas, Fuentes, documento, reticula, cssTema, r1 } from "./lib/comprobante.mjs";

/* Mantener en sincronía con `outputs` de .github/workflows/culebrita.yml. */
export const PALETA_CULEBRITA = {
  claro: { serpiente: "#121210", puntos: ["#e3dfd3", "#f0c4b2", "#e38463", "#c73a12", "#7f2208"] },
  oscuro: { serpiente: "#eceae2", puntos: ["#22211c", "#4d2114", "#8f3418", "#e0552c", "#ff8a63"] },
};

function argumento(nombre, porDefecto) {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : porDefecto;
}

const W = 860;
const M = 32;

/** Extrae viewBox y contenido del SVG de snk para anidarlo. */
function desarmar(svg) {
  const m = svg.match(/<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/);
  const vb = m?.[1].match(/viewBox="([^"]+)"/)?.[1];
  if (!m || !vb) return null;
  const [, , w, h] = vb.split(/[\s,]+/).map(Number);
  if (!w || !h) return null;
  return { viewBox: vb, ancho: w, alto: h, contenido: m[2] };
}

/** Cuadrícula estática con los niveles públicos de contribución (solo para la vista previa). */
async function cuadriculaPublica(usuario, paleta) {
  let celdas = [];
  try {
    const html = await fetch(`https://github.com/users/${encodeURIComponent(usuario)}/contributions`, {
      headers: { "User-Agent": "perfil-vista-previa" },
      signal: AbortSignal.timeout(15000),
    }).then((r) => (r.ok ? r.text() : ""));
    for (const td of html.matchAll(/<td\b[^>]*>/g)) {
      const id = td[0].match(/id="contribution-day-component-(\d+)-(\d+)"/);
      const nivel = td[0].match(/data-level="(\d)"/);
      if (id && nivel) celdas.push({ fila: Number(id[1]), col: Number(id[2]), nivel: Number(nivel[1]) });
    }
  } catch {
    celdas = [];
  }
  if (!celdas.length) {
    for (let col = 0; col < 53; col++) for (let fila = 0; fila < 7; fila++) celdas.push({ fila, col, nivel: 0 });
  }
  const columnas = Math.max(...celdas.map((c) => c.col)) + 1;
  const rects = celdas
    .map(
      (c) =>
        `<rect x="${c.col * 16}" y="${c.fila * 16}" width="12" height="12" rx="2" fill="${paleta.puntos[c.nivel] ?? paleta.puntos[0]}"/>`,
    )
    .join("");
  return { viewBox: `-16 -32 ${columnas * 16 + 32} 192`, ancho: columnas * 16 + 32, alto: 192, contenido: rects };
}

async function marco({ tema, interior, vistaPrevia }) {
  const t = temas[tema];
  const paleta = PALETA_CULEBRITA[tema];
  const f = new Fuentes({ estricto: false });
  const x1 = W - M;
  const anchoInterior = x1 - M;
  const altoInterior = r1((anchoInterior * interior.alto) / interior.ancho);
  const yInterior = 58;
  const yRegla = yInterior + altoInterior + 6;
  const yPie = yRegla + 24;
  const H = yPie + 18;
  let css = cssTema(t);
  const partes = [
    `<rect class="paper" width="${W}" height="${H}"/>`,
    reticula({ x0: M, x1, y0: 0, y1: H }),
    `<text x="${M}" y="38" font-size="12" class="m5 accent lbl">${f.usar("m5", "ANEXO · REGISTRO DE CONTRIBUCIONES")}</text>`,
    `<text x="${x1}" y="38" font-size="12" text-anchor="end" class="m5 muted lbl">${f.usar("m5", vistaPrevia ? "VISTA PREVIA" : "ÚLTIMOS 12 MESES")}</text>`,
    `<rect class="ink" x="${M}" y="50" width="${anchoInterior}" height="2"/>`,
    `<svg x="${M}" y="${yInterior}" width="${anchoInterior}" height="${altoInterior}" viewBox="${interior.viewBox}" preserveAspectRatio="xMidYMid meet">${interior.contenido}</svg>`,
    `<rect class="rule" x="${M}" y="${yRegla}" width="${anchoInterior}" height="1"/>`,
  ];
  const nota = vistaPrevia
    ? "Vista previa: la culebrita se genera con GitHub Actions al publicar en main"
    : "Se genera a diario con GitHub Actions · Platane/snk";
  partes.push(`<text x="${M}" y="${yPie}" font-size="12" class="m4 muted">${f.usar("m4", nota)}</text>`);

  // Leyenda: Menos ■■■■■ Más (colores de la cuadrícula).
  const lado = 11;
  const xMas = x1;
  const xCuadros = xMas - 24 - 5 * (lado + 4);
  partes.push(
    `<text x="${xMas}" y="${yPie}" font-size="12" text-anchor="end" class="m4 muted">${f.usar("m4", "Más")}</text>`,
    ...paleta.puntos.map(
      (c, i) => `<rect x="${xCuadros + i * (lado + 4)}" y="${yPie - 10}" width="${lado}" height="${lado}" rx="2" fill="${c}"/>`,
    ),
    `<text x="${xCuadros - 8}" y="${yPie}" font-size="12" text-anchor="end" class="m4 muted">${f.usar("m4", "Menos")}</text>`,
    `<rect class="borde" x=".5" y=".5" width="${W - 1}" height="${H - 1}"/>`,
  );
  return documento({
    ancho: W,
    alto: H,
    titulo: "Culebrita de contribuciones",
    descripcion: vistaPrevia
      ? "Vista previa de la cuadrícula pública de contribuciones; la animación de la culebrita se genera con GitHub Actions."
      : "Animación de una culebrita que recorre y se come la cuadrícula de contribuciones de GitHub.",
    css,
    cuerpo: partes.join("\n"),
    fuentes: f,
  });
}

async function principal() {
  const salida = path.resolve(argumento("salida", "dist/culebrita"));
  const vistaPrevia = process.argv.includes("--vista-previa");
  await mkdir(salida, { recursive: true });
  for (const tema of ["claro", "oscuro"]) {
    const destino = path.join(salida, `culebrita-${tema}.svg`);
    let svg;
    if (vistaPrevia) {
      const interior = await cuadriculaPublica(argumento("usuario", "Davix00"), PALETA_CULEBRITA[tema]);
      svg = await marco({ tema, interior, vistaPrevia });
    } else {
      const original = await readFile(path.join(path.resolve(argumento("entrada", "dist/snk")), `${tema}.svg`), "utf8");
      const interior = desarmar(original);
      if (interior) {
        svg = await marco({ tema, interior, vistaPrevia: false });
      } else {
        console.warn(`Aviso: no se pudo enmarcar ${tema}.svg; se publica sin marco.`);
        svg = original;
      }
    }
    await writeFile(destino, svg, "utf8");
    console.log(`${path.basename(destino).padEnd(26)} ${(Buffer.byteLength(svg) / 1024).toFixed(1).padStart(6)} kB`);
  }
}

principal().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
