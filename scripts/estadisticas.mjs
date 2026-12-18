#!/usr/bin/env node
/**
 * Tarjeta de estadísticas de GitHub en estilo "Comprobante" (estado de cuenta), sin servicios
 * externos ni dependencias npm: consulta la API REST de GitHub y escribe 4 SVG
 * (claro / oscuro × escritorio / celular).
 *
 * Solo datos públicos: repos propios, públicos y que no son fork. Nunca imprime ni guarda
 * nombres de repositorios; en el registro solo aparecen totales.
 *
 * Uso:
 *   node scripts/estadisticas.mjs --usuario Davix00 --salida dist/estadisticas
 * Variables opcionales:
 *   GITHUB_TOKEN  token del workflow (solo para tener más cuota de la API; los datos siguen
 *                 siendo los públicos). Sin token funciona igual, con el límite anónimo.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  temas,
  Fuentes,
  documento,
  nbsp,
  anchoMono,
  reticula,
  cssTema,
  r1,
  r3,
  AVANCE_MONO,
} from "./lib/comprobante.mjs";

/* ───────────────────────── Argumentos ───────────────────────── */

function argumento(nombre, porDefecto) {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : porDefecto;
}

const usuario = argumento("usuario", process.env.GITHUB_REPOSITORY_OWNER || "Davix00");
const salida = path.resolve(argumento("salida", "dist/estadisticas"));
const token = process.env.GITHUB_TOKEN || "";
const ZONA = "America/Mexico_City";

/* ───────────────────────── API de GitHub ───────────────────────── */

async function api(ruta) {
  const respuesta = await fetch(`https://api.github.com${ruta}`, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "perfil-estadisticas",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    signal: AbortSignal.timeout(20000),
  });
  return respuesta;
}

async function json(ruta, contexto) {
  const r = await api(ruta);
  if (!r.ok) throw new Error(`La API de GitHub respondió ${r.status} (${contexto}).`);
  return r.json();
}

/** Repos propios, públicos y sin forks (paginado). */
async function reposPublicos() {
  const repos = [];
  for (let pagina = 1; pagina <= 10; pagina++) {
    const lote = await json(
      `/users/${encodeURIComponent(usuario)}/repos?type=owner&per_page=100&page=${pagina}`,
      "lista de repositorios",
    );
    repos.push(...lote);
    if (lote.length < 100) break;
  }
  return repos.filter(
    (r) => r.private === false && (r.visibility ?? "public") === "public" && r.fork === false && r.owner?.login?.toLowerCase() === usuario.toLowerCase(),
  );
}

/** Commits del usuario en la rama principal de un repo desde `desde` (cuenta con el encabezado Link). */
async function commitsDesde(repo, desde, n) {
  const r = await api(
    `/repos/${repo.full_name}/commits?author=${encodeURIComponent(usuario)}&since=${desde}&per_page=1`,
  );
  if (r.status === 409 || r.status === 404) return 0; // repo vacío
  if (!r.ok) throw new Error(`La API de GitHub respondió ${r.status} (commits del repositorio #${n}).`);
  const enlace = r.headers.get("link") || "";
  const ultima = enlace.match(/[?&]page=(\d+)>;\s*rel="last"/);
  if (ultima) return Number(ultima[1]);
  const lote = await r.json();
  return Array.isArray(lote) ? lote.length : 0;
}

async function recolectar() {
  const ahora = new Date();
  const anio = Number(new Intl.DateTimeFormat("en", { timeZone: ZONA, year: "numeric" }).format(ahora));
  // Ciudad de México está en UTC−6 todo el año (sin horario de verano desde 2022).
  const desde = `${anio}-01-01T06:00:00Z`;
  const repos = await reposPublicos();

  let estrellas = 0;
  let commits = 0;
  const bytes = new Map();
  for (const [n, repo] of repos.entries()) {
    estrellas += repo.stargazers_count || 0;
    const lenguajes = await json(`/repos/${repo.full_name}/languages`, `lenguajes del repositorio #${n + 1}`);
    for (const [lenguaje, b] of Object.entries(lenguajes)) bytes.set(lenguaje, (bytes.get(lenguaje) || 0) + b);
    commits += await commitsDesde(repo, desde, n + 1);
  }

  const total = [...bytes.values()].reduce((a, b) => a + b, 0);
  const ordenados = [...bytes.entries()].sort((a, b) => b[1] - a[1]);
  const principales = ordenados.slice(0, 5).map(([nombre, b]) => ({ nombre, fraccion: total ? b / total : 0 }));
  const resto = ordenados.slice(5).reduce((a, [, b]) => a + b, 0);
  if (resto > 0) principales.push({ nombre: "Otros", fraccion: resto / total, otros: true });

  const corte = new Intl.DateTimeFormat("es-MX", { timeZone: ZONA, day: "2-digit", month: "short", year: "numeric" })
    .format(ahora)
    .replace(/\./g, "")
    .replace(/ de /g, " ")
    .toUpperCase();

  return { anio, repos: repos.length, estrellas, commits, lenguajes: principales, corte };
}

/* ───────────────────────── SVG ───────────────────────── */

const numero = (n) => n.toLocaleString("es-MX");
const porcentaje = (f) => `${(f * 100).toFixed(1)} %`;

/** Tonos de la barra: el acento para el lenguaje principal y tinta en opacidades decrecientes. */
function tonos(t) {
  return [t.accent, t.ink, t.muted, `${t.ink}`, `${t.ink}`, t.rule];
}
const OPACIDADES = [1, 1, 1, 0.42, 0.24, 1];

async function tarjeta(datos, nombreTema, formato) {
  const t = temas[nombreTema];
  const f = new Fuentes({ estricto: false });
  const movil = formato === "movil";
  const W = movil ? 440 : 860;
  const M = movil ? 20 : 32;
  const x1 = W - M;
  const ancho = x1 - M;
  const lbl = movil ? 10.5 : 12;
  const partes = [];
  let css = cssTema(t);
  css += `@keyframes sube{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0px)}}`;
  css += `@keyframes crece{from{transform:scaleX(0)}to{transform:scaleX(1)}}`;
  css += `@keyframes ap{from{opacity:0}to{opacity:1}}`;
  const color = tonos(t);

  // Cabecera.
  const yLbl = movil ? 32 : 38;
  const yTinta = movil ? 42 : 50;
  partes.push(
    `<text x="${M}" y="${yLbl}" font-size="${lbl}" class="m5 accent lbl">${f.usar("m5", movil ? "ESTADO DE CUENTA" : "ESTADO DE CUENTA · GITHUB")}</text>`,
    `<text x="${x1}" y="${yLbl}" font-size="${lbl}" text-anchor="end" class="m5 muted lbl">${f.usar("m5", `CORTE ${datos.corte}`)}</text>`,
    `<rect class="ink" x="${M}" y="${yTinta}" width="${ancho}" height="2"/>`,
  );

  // Cifras principales.
  const cifras = [
    { valor: numero(datos.repos), etiqueta: movil ? "REPOS PÚBLICOS" : "REPOSITORIOS PÚBLICOS", nota: "sin forks" },
    { valor: numero(datos.estrellas), etiqueta: "ESTRELLAS", nota: "en esos repositorios" },
    { valor: numero(datos.commits), etiqueta: `COMMITS EN ${datos.anio}`, nota: "rama principal", acento: true },
  ];
  const tamCifra = movil ? 40 : 56;
  const yCifra = yTinta + (movil ? 56 : 74);
  const col = ancho / 3;
  cifras.forEach((c, i) => {
    const x = M + i * col + (i > 0 ? (movil ? 12 : 18) : 0);
    css += `.q${i}{animation:sube .7s cubic-bezier(.16,1,.3,1) ${r3(0.2 + i * 0.15)}s both}`;
    if (i > 0) partes.push(`<rect class="rule" x="${r1(M + i * col)}" y="${yTinta + 18}" width="1" height="${movil ? 82 : 104}"/>`);
    partes.push(
      `<g class="q${i}">`,
      `<text x="${r1(x - 2)}" y="${yCifra}" font-size="${tamCifra}" letter-spacing="-0.03em" class="d8 ${c.acento ? "accent" : "ink"}" data-clave="cifra">${f.usar("d8", c.valor)}</text>`,
      `<text x="${r1(x)}" y="${yCifra + (movil ? 22 : 28)}" font-size="${movil ? 9.5 : 12}" class="m5 ink lbl">${f.usar("m5", c.etiqueta)}</text>`,
      movil
        ? ""
        : `<text x="${r1(x)}" y="${yCifra + 46}" font-size="12" class="m4 muted">${f.usar("m4", c.nota)}</text>`,
      `</g>`,
    );
  });

  // Lenguajes principales: barra apilada + relación en columnas.
  const yFino = yCifra + (movil ? 40 : 66);
  const yLeng = yFino + (movil ? 28 : 32);
  partes.push(
    `<rect class="rule" x="${M}" y="${yFino}" width="${ancho}" height="1"/>`,
    `<text x="${M}" y="${yLeng}" font-size="${lbl}" class="m5 muted lbl">${f.usar("m5", "LENGUAJES PRINCIPALES")}</text>`,
    `<text x="${x1}" y="${yLeng}" font-size="${lbl}" text-anchor="end" class="m5 muted lbl">${f.usar("m5", movil ? "% DE CÓDIGO" : "% DE CÓDIGO EN REPOS PÚBLICOS")}</text>`,
  );
  const yBarra = yLeng + 14;
  const altoBarra = movil ? 12 : 14;
  let xs = M;
  datos.lenguajes.forEach((l, i) => {
    const w = Math.max(l.fraccion * ancho, 0);
    if (w <= 0) return;
    const fin = i === datos.lenguajes.length - 1 ? x1 : xs + w;
    css += `.b${i}{animation:crece .9s cubic-bezier(.16,1,.3,1) ${r3(0.55 + i * 0.12)}s both}`;
    partes.push(
      `<g transform="translate(${r1(xs)} ${yBarra})"><rect class="b${i}" fill="${color[i]}" fill-opacity="${OPACIDADES[i]}" width="${r1(Math.max(fin - xs - 2, 1))}" height="${altoBarra}"/></g>`,
    );
    xs = fin;
  });
  if (!datos.lenguajes.length) {
    partes.push(`<rect class="rule" x="${M}" y="${yBarra}" width="${ancho}" height="${altoBarra}"/>`);
  }

  const tamLeyenda = movil ? 13 : 14;
  const altoFila = movil ? 25 : 28;
  const yLeyenda = yBarra + altoBarra + (movil ? 30 : 36);
  const columnas = movil ? 1 : 2;
  const porColumna = Math.ceil(datos.lenguajes.length / columnas) || 1;
  const anchoCol = (ancho - (columnas - 1) * 32) / columnas;
  datos.lenguajes.forEach((l, i) => {
    const c = Math.floor(i / porColumna);
    const fila = i % porColumna;
    const x = M + c * (anchoCol + 32);
    const y = yLeyenda + fila * altoFila;
    const pct = porcentaje(l.fraccion);
    const nombre = l.nombre;
    const xNombre = x + 44;
    const finNombre = xNombre + anchoMono(nombre, tamLeyenda);
    const xPct = x + anchoCol;
    const inicioPct = xPct - anchoMono(pct, tamLeyenda);
    const puntos = Math.max(0, Math.floor((inicioPct - finNombre - 16) / (tamLeyenda * AVANCE_MONO)));
    css += `.l${i}{animation:ap .4s ease ${r3(0.9 + i * 0.1)}s both}`;
    partes.push(
      `<g class="l${i}">`,
      `<rect fill="${color[i]}" fill-opacity="${OPACIDADES[i]}" x="${x}" y="${r1(y - tamLeyenda * 0.72)}" width="${r1(tamLeyenda * 0.72)}" height="${r1(tamLeyenda * 0.72)}"/>`,
      `<text x="${x + 18}" y="${y}" font-size="${tamLeyenda}" class="m4 muted">${f.usar("m4", String(i + 1).padStart(2, "0"))}</text>`,
      `<text x="${xNombre}" y="${y}" font-size="${tamLeyenda}" class="m5 ink">${f.usar("m5", nombre)}</text>`,
      puntos > 0
        ? `<text x="${r1(finNombre + 8)}" y="${y}" font-size="${tamLeyenda}" class="m4 muted" opacity=".5">${f.usar("m4", ".".repeat(puntos))}</text>`
        : "",
      `<text x="${r1(xPct)}" y="${y}" font-size="${tamLeyenda}" text-anchor="end" class="m5 ${i === 0 ? "accent" : "ink"}">${f.usar("m5", nbsp(pct))}</text>`,
      `</g>`,
    );
  });

  // Pie.
  const yPieRegla = yLeyenda + (porColumna - 1) * altoFila + (movil ? 24 : 28);
  const yPie = yPieRegla + (movil ? 22 : 24);
  const H = yPie + (movil ? 16 : 18);
  partes.push(
    `<rect class="rule" x="${M}" y="${yPieRegla}" width="${ancho}" height="1"/>`,
    `<text x="${M}" y="${yPie}" font-size="${movil ? 10 : 12}" class="m4 muted">${f.usar("m4", movil ? "API de GitHub · repos públicos, sin forks" : "Fuente: API de GitHub · solo repos públicos propios, sin forks")}</text>`,
    movil
      ? ""
      : `<text x="${x1}" y="${yPie}" font-size="12" text-anchor="end" class="m4 muted">${f.usar("m4", "Se actualiza a diario")}</text>`,
  );

  const fondo = [
    `<rect class="paper" width="${W}" height="${H}"/>`,
    reticula({ x0: M, x1, y0: 0, y1: H, medianil: movil ? 10 : 16 }),
  ];
  const marco = `<rect class="borde" x=".5" y=".5" width="${W - 1}" height="${H - 1}"/>`;
  const lista = datos.lenguajes.map((l) => `${l.nombre} ${porcentaje(l.fraccion)}`).join(", ");
  return documento({
    ancho: W,
    alto: H,
    titulo: `Estadísticas públicas de GitHub de ${usuario}`,
    descripcion: `Corte ${datos.corte}: ${datos.repos} repositorios públicos sin forks, ${datos.estrellas} estrellas, ${datos.commits} commits en ${datos.anio}. Lenguajes principales: ${lista || "sin datos"}.`,
    css,
    cuerpo: [...fondo, ...partes, marco].join("\n"),
    fuentes: f,
  });
}

/* ───────────────────────── Principal ───────────────────────── */

async function principal() {
  const datos = await recolectar();
  console.log(
    `Repos públicos (sin forks): ${datos.repos} · estrellas: ${datos.estrellas} · commits ${datos.anio}: ${datos.commits}`,
  );
  console.log(`Lenguajes: ${datos.lenguajes.map((l) => `${l.nombre} ${porcentaje(l.fraccion)}`).join(", ") || "sin datos"}`);
  await mkdir(salida, { recursive: true });
  for (const tema of ["claro", "oscuro"]) {
    for (const formato of ["escritorio", "movil"]) {
      const nombre = `estadisticas-${formato === "movil" ? "movil-" : ""}${tema}.svg`;
      const svg = await tarjeta(datos, tema, formato);
      await writeFile(path.join(salida, nombre), svg, "utf8");
      console.log(`${nombre.padEnd(34)} ${(Buffer.byteLength(svg) / 1024).toFixed(1).padStart(6)} kB`);
    }
  }
}

principal().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
