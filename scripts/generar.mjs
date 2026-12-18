#!/usr/bin/env node
/**
 * Genera los SVG estáticos del perfil en assets/ (estilo "Comprobante"):
 *   encabezado, terminal (tipo neofetch), resultados y botones de contacto,
 *   cada uno en claro / oscuro y, cuando aplica, en versión de escritorio y de celular.
 *
 * Uso:  node scripts/generar.mjs
 * Necesita red para descargar de Google Fonts los subconjuntos de Archivo e IBM Plex Mono.
 * Sin dependencias npm. Las animaciones son CSS dentro del SVG (funcionan en <img>) y respetan
 * prefers-reduced-motion: sin movimiento, cada pieza muestra directamente su estado final.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  temas,
  persona,
  Fuentes,
  documento,
  nbsp,
  anchoMono,
  reticula,
  cssTema,
  cadenaOriginal,
  recortar,
  pct,
  r1,
  r3,
  AVANCE_MONO,
} from "./lib/comprobante.mjs";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const carpeta = path.join(raiz, "assets");

/* Paleta del cuerpo de la terminal (siempre oscuro, como una terminal real). */
const TERMINAL = { txt: "#eceae2", mut: "#9a978c", acc: "#ff6a3d" };

/* Tecnologías de especialidad: se pintan con el acento (como en la portada de LinkedIn). */
const ESPECIALIDAD = new Set([".NET", "C#", "SQL Server"]);

/** Clase de color de cada carácter de una lista "a · b · c". */
function coloresStack(texto) {
  const clases = [];
  texto.split(" · ").forEach((token, i) => {
    if (i > 0) clases.push("muted", "muted", "muted");
    for (const _ of token) clases.push(ESPECIALIDAD.has(token) ? "accent" : "ink");
  });
  return clases;
}

/* ───────────────────── Máquina de escribir (CSS puro) ─────────────────────
 * Cada carácter es un <text> con su propia ventana de visibilidad dentro de un ciclo
 * infinito; el cursor salta carácter por carácter. La última frase es el estado final
 * (lo que se ve con prefers-reduced-motion).
 */
function maquinaDeEscribir({ id, x, y, tamano, frases, inicio, fuentes, cursor }) {
  const avance = tamano * AVANCE_MONO;
  const tEscribe = 0.075;
  const tBorra = 0.032;
  const pausa = 0.35;
  const eventos = [];
  const chars = [];
  let t = 0;
  frases.forEach((frase, p) => {
    const cs = [...frase.texto];
    const n = cs.length;
    const S = t;
    eventos.push([S, 0]);
    cs.forEach((_, i) => eventos.push([S + (i + 1) * tEscribe, i + 1]));
    const E = S + n * tEscribe + frase.sostener;
    for (let j = 1; j <= n; j++) eventos.push([E + j * tBorra, n - j]);
    cs.forEach((c, i) =>
      chars.push({ c, i, p, clase: frase.colores[i], on: S + (i + 1) * tEscribe, off: E + (n - i) * tBorra }),
    );
    t = E + n * tBorra + pausa;
  });
  const ciclo = r3(t);
  const final = frases.length - 1;
  const nFinal = [...frases[final].texto].length;

  let css = `.${id}{animation-duration:${ciclo}s;animation-timing-function:step-end;animation-delay:${inicio}s;animation-iteration-count:infinite;animation-fill-mode:both}`;
  css += `.${id}o{opacity:0}`;
  let svg = "";
  chars.forEach((ch, k) => {
    if (ch.c === " ") return;
    const nombre = `${id}${k}`;
    css += `.${nombre}{animation-name:${nombre}}@keyframes ${nombre}{0%{opacity:0}${pct(ch.on, ciclo)}{opacity:1}${pct(ch.off, ciclo)}{opacity:0}100%{opacity:0}}`;
    const oculto = ch.p === final ? "" : ` ${id}o`;
    svg += `<text x="${r1(x + ch.i * avance)}" y="${y}" font-size="${tamano}" class="m5 ${ch.clase} ${id} ${nombre}${oculto}">${fuentes.usar("m5", ch.c)}</text>`;
  });

  // Cursor: posición en saltos de un carácter + parpadeo.
  eventos.sort((a, b) => a[0] - b[0]);
  const marcos = [`0%{transform:translateX(0px)}`];
  for (const [te, k] of eventos) marcos.push(`${pct(te, ciclo)}{transform:translateX(${r1(k * avance)}px)}`);
  marcos.push(`100%{transform:translateX(0px)}`);
  css += `.${id}c{transform:translateX(${r1(nFinal * avance)}px);animation:${id}c ${ciclo}s step-end ${inicio}s infinite both}@keyframes ${id}c{${marcos.join("")}}`;
  svg += `<g class="${id}c"><rect class="accent parpadeo" x="${r1(x)}" y="${r1(y - cursor.alto + cursor.bajo)}" width="${r1(avance)}" height="${cursor.alto}"/></g>`;
  return { svg, css };
}

const CSS_PARPADEO = `.parpadeo{animation:parpadeo 1.06s step-end infinite}@keyframes parpadeo{0%{opacity:1}50%{opacity:0}100%{opacity:0}}`;

/* ───────────────────────── Encabezado ───────────────────────── */

const FORMATOS_ENCABEZADO = {
  escritorio: {
    W: 860, H: 314, M: 32, lblY: 38, lbl: 12, tintaY: 50,
    nombre: [{ texto: persona.nombre, y: 130, tam: 70 }],
    finoY: 154, puesto: { y: 200, tam: 34 }, escribe: { y: 242, tam: 20 },
    sello: { cx: 716, cy: 210, w: 214, h: 80, main: 20, lbl: 9.5 },
    pieReglaY: 266, pieY: 292, dominio: 14, cadena: 12,
    cortes: [56, 156, 210, 254],
  },
  movil: {
    W: 440, H: 336, M: 20, lblY: 32, lbl: 11, tintaY: 42,
    nombre: [
      { texto: persona.nombreCorto, y: 100, tam: 51 },
      { texto: persona.apellidos, y: 150, tam: 51 },
    ],
    finoY: 192, puesto: { y: 228, tam: 26 }, escribe: { y: 264, tam: 14 },
    sello: { cx: 322, cy: 150, w: 172, h: 58, main: 15.5, lbl: 7.5 },
    pieReglaY: 286, pieY: 312, dominio: 12, cadena: 11,
    cortes: [46, 112, 194, 238, 274],
  },
};

async function encabezado(nombreTema, formato) {
  const t = temas[nombreTema];
  const c = FORMATOS_ENCABEZADO[formato];
  const f = new Fuentes();
  const { W, H, M } = c;
  const x1 = W - M;
  const partes = [];
  let css = cssTema(t);

  partes.push(`<rect class="paper" width="${W}" height="${H}"/>`);
  partes.push(reticula({ x0: M, x1, y0: 0, y1: H, medianil: formato === "movil" ? 10 : 16 }));

  // Cabecera del comprobante.
  partes.push(
    `<text x="${M}" y="${c.lblY}" font-size="${c.lbl}" class="m5 accent lbl">${f.usar("m5", "COMPROBANTE DE PERFIL")}</text>`,
    `<text x="${x1}" y="${c.lblY}" font-size="${c.lbl}" text-anchor="end" class="m5 muted lbl">${f.usar("m5", `FOLIO ${persona.folio}`)}</text>`,
    `<rect class="ink" x="${M}" y="${c.tintaY}" width="${x1 - M}" height="2"/>`,
  );

  // Nombre, filete y puesto.
  for (const linea of c.nombre) {
    partes.push(
      `<text x="${M - linea.tam * 0.045}" y="${linea.y}" font-size="${linea.tam}" letter-spacing="-0.04em" class="d8 ink" data-clave="nombre">${f.usar("d8", linea.texto)}</text>`,
    );
  }
  partes.push(`<rect class="rule" x="${M}" y="${c.finoY}" width="${x1 - M}" height="1"/>`);
  partes.push(
    `<text x="${M - 2}" y="${c.puesto.y}" font-size="${c.puesto.tam}" letter-spacing="-0.02em" class="d7 ink" data-clave="puesto">${f.usar("d7", persona.puesto)}</text>`,
  );

  // Línea que se escribe sola: prompt + stack.
  const e = c.escribe;
  const avance = e.tam * AVANCE_MONO;
  partes.push(`<text x="${M}" y="${e.y}" font-size="${e.tam}" class="m5 accent">${f.usar("m5", "›")}</text>`);
  const completo = persona.stack.join(" · ");
  const frases = [
    { texto: ".NET · C#", sostener: 1.5 },
    { texto: "SQL Server", sostener: 1.5 },
    { texto: "React · TypeScript", sostener: 1.5 },
    { texto: completo, sostener: 4.2 },
  ].map((fr) => ({ ...fr, colores: coloresStack(fr.texto) }));
  const maquina = maquinaDeEscribir({
    id: "e",
    x: M + 2 * avance,
    y: e.y,
    tamano: e.tam,
    frases,
    inicio: 2.7,
    fuentes: f,
    cursor: { alto: r1(e.tam * 1.05), bajo: r1(e.tam * 0.2) },
  });
  css += maquina.css + CSS_PARPADEO;
  partes.push(`<g data-clave="stack">${maquina.svg}</g>`);

  // Pie: dominio + cadena original decorativa (recortada a lo que cabe).
  const cad = cadenaOriginal([persona.folio, persona.nombre, persona.lugar, persona.puesto, ...persona.stack, "github.com/Davix00"]);
  const xDominio = M + 18;
  const finDominio = xDominio + anchoMono(persona.dominio, c.dominio);
  const caben = Math.floor((x1 - finDominio - 28) / (c.cadena * AVANCE_MONO));
  partes.push(
    `<rect class="rule" x="${M}" y="${c.pieReglaY}" width="${x1 - M}" height="1"/>`,
    `<rect class="accent" x="${M}" y="${c.pieY - c.dominio * 0.72}" width="${r1(c.dominio * 0.72)}" height="${r1(c.dominio * 0.72)}"/>`,
    `<text x="${xDominio}" y="${c.pieY}" font-size="${c.dominio}" class="m5 ink">${f.usar("m5", persona.dominio)}</text>`,
    `<text x="${x1}" y="${c.pieY}" font-size="${c.cadena}" text-anchor="end" class="m4 muted">${f.usar("m4", recortar(cad, caben))}</text>`,
  );

  // Impresión: una cubierta de papel baja línea por línea con el cabezal (acento) en su borde.
  const paradas = [...c.cortes, H];
  const marcos = [`0%{transform:translateY(0px)}`];
  const tramo = 100 / paradas.length;
  paradas.forEach((y, i) => {
    const llega = (i + 0.62) * tramo;
    const sale = (i + 1) * tramo;
    marcos.push(`${r3(llega)}%{transform:translateY(${y - 1}px)}`);
    if (i < paradas.length - 1) marcos.push(`${r3(sale)}%{transform:translateY(${y - 1}px)}`);
  });
  css += `.imp{animation:imprime 2.3s cubic-bezier(.16,1,.3,1) .15s both}@keyframes imprime{${marcos.join("")}}`;
  css += `.imp{transform:translateY(${H}px)}`;
  partes.push(
    `<g class="solo-animado imp"><rect class="paper" x="1" y="1" width="${W - 2}" height="${H}"/><rect class="accent" x="1" y="1" width="${W - 2}" height="2"/></g>`,
  );

  // Sello de goma (SealStamp del portfolio), cae al terminar la impresión.
  const s = c.sello;
  css += `.sello{transform:rotate(-5deg);animation:sella .55s cubic-bezier(.16,1,.3,1) 2.45s both}`;
  css += `@keyframes sella{0%{opacity:0;transform:rotate(-9deg) scale(1.45)}100%{opacity:1;transform:rotate(-5deg) scale(1)}}`;
  css += `.trazo{fill:none;stroke:${t.accent}}`;
  partes.push(
    `<g transform="translate(${s.cx} ${s.cy})" data-sello="1"><g class="sello">`,
    `<rect class="trazo" x="${-s.w / 2}" y="${-s.h / 2}" width="${s.w}" height="${s.h}" stroke-width="3"/>`,
    `<rect class="trazo" x="${-s.w / 2 + 5}" y="${-s.h / 2 + 5}" width="${s.w - 10}" height="${s.h - 10}" stroke-width="1.25"/>`,
    `<text y="${r1(-s.h / 2 + 8 + s.lbl)}" font-size="${s.lbl}" letter-spacing=".12em" text-anchor="middle" class="m5 accent">${f.usar("m5", "LUGAR DE EXPEDICIÓN")}</text>`,
    `<text y="${r1(s.main * 0.36)}" font-size="${s.main}" text-anchor="middle" class="d8 accent">${f.usar("d8", persona.lugar.toUpperCase())}</text>`,
    `<text y="${r1(s.h / 2 - 8 - s.lbl * 0.2)}" font-size="${s.lbl}" letter-spacing=".12em" text-anchor="middle" class="m5 accent">${f.usar("m5", `FOLIO ${persona.folio}`)}</text>`,
    `</g></g>`,
  );

  partes.push(`<rect class="borde" x=".5" y=".5" width="${W - 1}" height="${H - 1}"/>`);

  return documento({
    ancho: W,
    alto: H,
    titulo: `${persona.nombre} · ${persona.puesto}`,
    descripcion: `Comprobante de perfil, folio ${persona.folio}: ${persona.nombre}, ${persona.puesto} en ${persona.lugar}. Stack: ${completo}.`,
    css,
    cuerpo: partes.join("\n"),
    fuentes: f,
  });
}

/* ───────────────────────── Terminal (neofetch) ───────────────────────── */

/* Arte ASCII propio: un comprobante con las iniciales DG y un código de barras. */
const LETRA_D = ["██████▄ ", "██    ██", "██    ██", "██    ██", "██████▀ "];
const LETRA_G = [" ▄██████", "██      ", "██  ▄▄▄▄", "██    ██", " ▀██████"];
const ARTE = [
  [["┌" + "─".repeat(22) + "┐", "tm"]],
  [["│ ", "tm"], ["COMPROBANTE", "tx"], ["   ", "tx"], ["§ 0003", "ta"], [" │", "tm"]],
  [["├" + "─".repeat(22) + "┤", "tm"]],
  [["│" + " ".repeat(22) + "│", "tm"]],
  ...LETRA_D.map((d, i) => [["│  ", "tm"], [`${d}  ${LETRA_G[i]}`, "ta"], ["  │", "tm"]]),
  [["│" + " ".repeat(22) + "│", "tm"]],
  [["├" + "─".repeat(22) + "┤", "tm"]],
  [["│ ", "tm"], ["▌█▐▌▐█▌▌▐█▐▌█▐▌▐▐█▌▐", "tx"], [" │", "tm"]],
  [["└" + "─".repeat(22) + "┘", "tm"]],
];
for (const fila of ARTE) {
  const largo = fila.reduce((n, [s]) => n + [...s].length, 0);
  if (largo !== 24) throw new Error(`Fila del arte con ${largo} columnas (se esperan 24)`);
}

/*
 * Caracteres de bloque y de recuadro: se dibujan como geometría de celda (igual que Windows
 * Terminal), para que se unan sin costuras entre filas y columnas a cualquier escala.
 */
const BLOQUES = { "█": [0, 0, 1, 1], "▀": [0, 0, 1, 0.5], "▄": [0, 0.5, 1, 0.5], "▌": [0, 0, 0.5, 1], "▐": [0.5, 0, 0.5, 1] };
const TRAZOS = {
  "─": ["h"],
  "│": ["v"],
  "┌": ["abajo", "der"],
  "┐": ["abajo", "izq"],
  "└": ["arriba", "der"],
  "┘": ["arriba", "izq"],
  "├": ["v", "der"],
  "┤": ["v", "izq"],
};

/** Pinta una fila de segmentos [texto, color, fuente] en una retícula de celdas. */
function pintarFila({ segmentos, x, y, avance, alto, tam, f }) {
  const arriba = y - alto * 0.74;
  const medio = r1(arriba + alto / 2);
  const rellenos = {};
  const trazos = {};
  const textos = [];
  let col = 0;
  for (const [texto, color, fuente] of segmentos) {
    let corrida = "";
    let inicioCorrida = col;
    const cerrar = () => {
      if (corrida.trim()) {
        textos.push(
          `<text x="${r1(x + inicioCorrida * avance)}" y="${y}" font-size="${tam}" class="${fuente} ${color}">${f.usar(fuente, nbsp(corrida))}</text>`,
        );
      }
      corrida = "";
    };
    for (const ch of texto) {
      const cx = x + col * avance;
      if (BLOQUES[ch]) {
        cerrar();
        const [bx, by, bw, bh] = BLOQUES[ch];
        (rellenos[color] ??= []).push(
          `M${r1(cx + bx * avance)} ${r1(arriba + by * alto)}h${r1(bw * avance)}v${r1(bh * alto)}h${r1(-bw * avance)}z`,
        );
      } else if (TRAZOS[ch]) {
        cerrar();
        const mx = r1(cx + avance / 2);
        const d = (trazos[color] ??= []);
        for (const parte of TRAZOS[ch]) {
          if (parte === "h") d.push(`M${r1(cx)} ${medio}H${r1(cx + avance)}`);
          if (parte === "v") d.push(`M${mx} ${r1(arriba)}V${r1(arriba + alto)}`);
          if (parte === "abajo") d.push(`M${mx} ${medio}V${r1(arriba + alto)}`);
          if (parte === "arriba") d.push(`M${mx} ${r1(arriba)}V${medio}`);
          if (parte === "der") d.push(`M${mx} ${medio}H${r1(cx + avance)}`);
          if (parte === "izq") d.push(`M${r1(cx)} ${medio}H${mx}`);
        }
      } else {
        if (!corrida) inicioCorrida = col;
        corrida += ch;
      }
      col++;
    }
    cerrar();
  }
  const colorDe = { tx: TERMINAL.txt, tm: TERMINAL.mut, ta: TERMINAL.acc };
  const geometria = [
    ...Object.entries(rellenos).map(([c, d]) => `<path fill="${colorDe[c]}" shape-rendering="crispEdges" d="${d.join("")}"/>`),
    ...Object.entries(trazos).map(
      ([c, d]) => `<path fill="none" stroke="${colorDe[c]}" stroke-width="1.25" stroke-linecap="square" d="${d.join("")}"/>`,
    ),
  ];
  return geometria.join("") + textos.join("");
}

/* Datos de la tarjeta: solo lo que el owner aprobó (sin edad, fechas ni empresas). */
function datosNeofetch(angosto) {
  const par = (clave, valor) => [[clave, "ta", "m6"], [": ", "tx", "m4"], [valor, "tx", "m4"]];
  const sigue = (sangria, valor) => [[" ".repeat(sangria) + valor, "tx", "m4"]];
  const filas = [
    [["david", "ta", "m6"], ["@", "tx", "m4"], ["puebla", "ta", "m6"]],
    [["─".repeat(12), "tm", "m4"]],
    par("OS", "Windows 11"),
    par("Shell", "PowerShell"),
    par("Editor", "VS Code"),
  ];
  if (angosto) filas.push(par("Stack", ".NET · C# · SQL Server"), sigue(7, "React · TypeScript"));
  else filas.push(par("Stack", persona.stack.join(" · ")));
  filas.push(par("Bases de datos", "SQL Server"), par("Proyecto actual", "CartaPorteGuard"));
  if (angosto) filas.push(par("Uptime", "desde los 10 años"), sigue(8, "(soporte técnico con mi papá)"));
  else filas.push(par("Uptime", "desde los 10 años (soporte técnico con mi papá)"));
  filas.push(par("Portfolio", persona.dominio), [], "paleta");
  return filas;
}

const FORMATOS_TERMINAL = {
  escritorio: { W: 860, barra: 40, tam: 16, lh: 22, padX: 28, padTop: 34, padBottom: 26, apilado: false },
  movil: { W: 440, barra: 34, tam: 15, lh: 20, padX: 18, padTop: 30, padBottom: 22, apilado: true },
};

async function terminal(nombreTema, formato) {
  const t = temas[nombreTema];
  const c = FORMATOS_TERMINAL[formato];
  const f = new Fuentes();
  const { W, tam, lh } = c;
  const avance = tam * AVANCE_MONO;
  const oscuro = nombreTema === "oscuro";
  const colores = {
    barra: oscuro ? t.paper2 : t.paper2,
    cuerpo: oscuro ? t.paper : t.ink,
    controles: t.ink,
    controlesMut: t.muted,
  };

  // Filas de salida: cada una es una lista de [x en columnas, segmentos].
  const datos = datosNeofetch(c.apilado);
  const filas = [];
  if (c.apilado) {
    ARTE.forEach((segs) => filas.push([[0, segs.map(([s, cl]) => [s, cl, "m4"])]]));
    filas.push([]);
    datos.forEach((d) => filas.push(d === "paleta" ? "paleta" : [[0, d]]));
  } else {
    const n = Math.max(ARTE.length, datos.length);
    for (let i = 0; i < n; i++) {
      const fila = [];
      if (ARTE[i]) fila.push([0, ARTE[i].map(([s, cl]) => [s, cl, "m4"])]);
      const d = datos[i];
      if (d === "paleta") fila.push([27, "paleta"]);
      else if (d) fila.push([27, d]);
      filas.push(fila);
    }
  }

  const totalFilas = 2 + filas.length + 2; // prompt, vacía, salida…, vacía, prompt
  const baseY = (k) => c.barra + c.padTop + k * lh;
  const H = r1(baseY(totalFilas - 1) + c.padBottom);
  const x0 = c.padX;
  const partes = [];
  let css = `.tx{fill:${TERMINAL.txt}}.tm{fill:${TERMINAL.mut}}.ta{fill:${TERMINAL.acc}}`;
  css += `.trazo{fill:none;stroke-width:1.2}`;
  css += CSS_PARPADEO;
  css += `@keyframes ap{from{opacity:0}to{opacity:1}}@keyframes oc{from{opacity:1}to{opacity:0}}`;

  // Ventana estilo Windows Terminal (esquinas rectas, sin sombras).
  partes.push(`<rect fill="${colores.cuerpo}" width="${W}" height="${H}"/>`);
  partes.push(`<rect fill="${colores.barra}" width="${W}" height="${c.barra}"/>`);
  const pest = { x: 8, y: 7, w: c.apilado ? 168 : 206 };
  const fb = c.apilado ? 12 : 13;
  const yb = r1(pest.y + (c.barra - pest.y) / 2 + fb * 0.36);
  partes.push(
    `<rect fill="${colores.cuerpo}" x="${pest.x}" y="${pest.y}" width="${pest.w}" height="${c.barra - pest.y}"/>`,
    `<text x="${pest.x + 13}" y="${yb}" font-size="${fb}" class="m6 ta">${f.usar("m6", ">_")}</text>`,
    `<text x="${pest.x + 13 + fb * 2.2}" y="${yb}" font-size="${fb}" class="m4 tx">${f.usar("m4", "PowerShell")}</text>`,
    `<text x="${pest.x + pest.w - 14}" y="${yb}" font-size="${fb + 1}" text-anchor="end" class="m4 tm">${f.usar("m4", "×")}</text>`,
    `<text x="${pest.x + pest.w + 16}" y="${yb + 1}" font-size="${fb + 4}" class="m4" fill="${colores.controlesMut}">${f.usar("m4", "+")}</text>`,
  );
  const yc = (pest.y + c.barra) / 2 - 1;
  const ctl = [W - 22, W - 66, W - 110];
  partes.push(
    `<path class="trazo" stroke="${colores.controles}" d="M${ctl[0] - 5} ${yc - 5}l10 10M${ctl[0] + 5} ${yc - 5}l-10 10"/>`,
    `<rect class="trazo" stroke="${colores.controles}" x="${ctl[1] - 5}" y="${yc - 5}" width="10" height="10"/>`,
    `<path class="trazo" stroke="${colores.controles}" d="M${ctl[2] - 5} ${yc + 0.5}h10"/>`,
  );
  if (!c.apilado) {
    partes.push(
      `<path class="trazo" stroke="${colores.controlesMut}" d="M${pest.x + pest.w + 44} ${yc - 2}l4 4l4 -4"/>`,
    );
  }

  // Prompt + comando que se escribe.
  const prompt = "PS C:\\Users\\david> ";
  const comando = "neofetch";
  const y0 = baseY(0);
  partes.push(`<text x="${x0}" y="${y0}" font-size="${tam}" class="m4 tx">${f.usar("m4", nbsp(prompt))}</text>`);
  const xCmd = x0 + [...prompt].length * avance;
  const tInicio = 0.8;
  const tTecla = 0.09;
  [...comando].forEach((ch, i) => {
    css += `.k${i}{animation:ap .01s linear ${r3(tInicio + (i + 1) * tTecla)}s both}`;
    partes.push(`<text x="${r1(xCmd + i * avance)}" y="${y0}" font-size="${tam}" class="m5 ta k${i}">${f.usar("m5", ch)}</text>`);
  });
  const cursor = (x, y, clase) =>
    `<g class="${clase}"><rect class="ta parpadeo" x="${r1(x)}" y="${r1(y - tam * 0.86)}" width="${r1(avance)}" height="${r1(tam * 1.12)}" opacity=".9"/></g>`;
  const tEnter = tInicio + (comando.length + 3.5) * tTecla;
  css += `.c1{animation:c1 ${r3(comando.length * tTecla)}s steps(${comando.length},end) ${tInicio}s both,oc .01s linear ${r3(tEnter)}s both}`;
  css += `@keyframes c1{from{transform:translateX(0px)}to{transform:translateX(${r1(comando.length * avance)}px)}}`;
  partes.push(cursor(xCmd, y0, "solo-animado c1"));

  // Salida: aparece fila por fila, como al imprimir en consola.
  const tSalida = tEnter + 0.12;
  const paso = 0.055;
  filas.forEach((fila, i) => {
    const k = 2 + i;
    const y = baseY(k);
    css += `.f${i}{animation:ap .01s linear ${r3(tSalida + i * paso)}s both}`;
    const dentro = [];
    const bloques = fila === "paleta" ? [[0, "paleta"]] : fila;
    for (const [col, contenido] of bloques) {
      const x = x0 + col * avance;
      if (contenido === "paleta") {
        // Paleta del sistema Comprobante, en bloques contiguos como en neofetch.
        const muestras = [
          temas.claro.paper, temas.claro.paper2, temas.oscuro.muted, temas.claro.muted, temas.claro.accent, temas.oscuro.accent,
        ];
        const lado = 3 * avance;
        muestras.forEach((color, m) => {
          dentro.push(
            `<rect fill="${color}" x="${r1(x + m * lado)}" y="${r1(y - lh * 0.74)}" width="${r1(lado)}" height="${r1(lh)}"/>`,
          );
        });
        continue;
      }
      if (!contenido.length) continue;
      dentro.push(pintarFila({ segmentos: contenido, x, y, avance, alto: lh, tam, f }));
    }
    if (dentro.length) partes.push(`<g class="f${i}">${dentro.join("")}</g>`);
  });

  // Prompt final con cursor parpadeando.
  const kFinal = totalFilas - 1;
  const tFinal = tSalida + filas.length * paso + 0.2;
  css += `.pf{animation:ap .01s linear ${r3(tFinal)}s both}`;
  partes.push(
    `<g class="pf"><text x="${x0}" y="${baseY(kFinal)}" font-size="${tam}" class="m4 tx">${f.usar("m4", nbsp(prompt))}</text>${cursor(xCmd, baseY(kFinal), "")}</g>`,
  );

  partes.push(`<rect class="borde" x=".5" y=".5" width="${W - 1}" height="${H - 1}"/>`);
  css += cssTema(t);

  const resumen = [
    "david@puebla",
    "OS: Windows 11",
    "Shell: PowerShell",
    "Editor: VS Code",
    `Stack: ${persona.stack.join(", ")}`,
    "Bases de datos: SQL Server",
    "Proyecto actual: CartaPorteGuard",
    "Uptime: desde los 10 años (soporte técnico con mi papá)",
    `Portfolio: ${persona.dominio}`,
  ].join("; ");
  return documento({
    ancho: W,
    alto: H,
    titulo: "Terminal: neofetch de david@puebla",
    descripcion: `Ventana de PowerShell que ejecuta neofetch. Arte ASCII de un comprobante con las iniciales DG. ${resumen}.`,
    css,
    cuerpo: partes.join("\n"),
    fuentes: f,
  });
}

/* ───────────────────────── Resultados (conceptos) ───────────────────────── */

const CONCEPTOS = [
  { valor: "+6,000", etiqueta: ["artículos"], acento: false },
  { valor: "7", etiqueta: ["zonas"], acento: false },
  { valor: "+55", etiqueta: ["sucursales"], acento: false },
  { valor: "−62.5 %", etiqueta: ["tasa de", "desabasto"], acento: true },
  { valor: "−44.4 %", etiqueta: ["stock", "estancado"], acento: true },
];

async function resultados(nombreTema, formato) {
  const t = temas[nombreTema];
  const f = new Fuentes();
  const movil = formato === "movil";
  const W = movil ? 440 : 860;
  const M = movil ? 20 : 32;
  const x1 = W - M;
  const lbl = movil ? 11 : 12;
  const cifra = movil ? 32 : 36;
  const etq = movil ? 12 : 13;
  // Celular: 3 + 2 columnas; escritorio: una fila de 5 con anchos según la cifra.
  const filasConceptos = movil ? [CONCEPTOS.slice(0, 3), CONCEPTOS.slice(3)] : [CONCEPTOS];
  const pesos = movil ? [[1, 1, 1], [1, 1]] : [[150, 110, 130, 203, 203]];
  const altoFila = movil ? 104 : 112;
  const top = movil ? 62 : 70;
  const H = top + filasConceptos.length * altoFila + (movil ? 44 : 46);
  let css = cssTema(t);
  css += `@keyframes sube{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0px)}}`;
  css += `@keyframes traza{from{transform:scaleX(0)}to{transform:scaleX(1)}}`;
  css += `.traza{animation:traza 1.2s cubic-bezier(.16,1,.3,1) .1s both}`;
  const partes = [];

  partes.push(`<rect class="paper" width="${W}" height="${H}"/>`);
  partes.push(reticula({ x0: M, x1, y0: 0, y1: H, medianil: movil ? 10 : 16 }));
  partes.push(
    `<text x="${M}" y="${top - 30}" font-size="${lbl}" class="m5 accent lbl">${f.usar("m5", movil ? "CONCEPTOS · COMPRAS" : "CONCEPTOS · SOFTWARE DE COMPRAS")}</text>`,
    `<text x="${x1}" y="${top - 30}" font-size="${lbl}" text-anchor="end" class="m5 muted lbl">${f.usar("m5", "IMPORTE")}</text>`,
    `<g transform="translate(${M} ${top - 18})"><rect class="ink traza" width="${x1 - M}" height="2"/></g>`,
  );

  let n = 0;
  filasConceptos.forEach((fila, fi) => {
    const y = top + fi * altoFila;
    const total = pesos[fi].reduce((a, b) => a + b, 0);
    const anchos = pesos[fi].map((p) => (p / total) * (x1 - M));
    if (fi > 0) partes.push(`<rect class="rule" x="${M}" y="${y - 4}" width="${x1 - M}" height="1"/>`);
    fila.forEach((concepto, ci) => {
      const x = M + anchos.slice(0, ci).reduce((a, b) => a + b, 0);
      css += `.q${n}{animation:sube .7s cubic-bezier(.16,1,.3,1) ${r3(0.35 + n * 0.14)}s both}`;
      const sep = ci > 0 ? `<rect class="rule" x="${r1(x)}" y="${y + 10}" width="1" height="${altoFila - 26}"/>` : "";
      const xt = ci > 0 ? x + (movil ? 12 : 16) : x;
      const lineas = concepto.etiqueta
        .map(
          (l, li) =>
            `<text x="${r1(xt)}" y="${y + cifra + 30 + li * (etq + 5)}" font-size="${etq}" class="m4 muted">${f.usar("m4", l)}</text>`,
        )
        .join("");
      partes.push(
        `${sep}<g class="q${n}"><text x="${r1(xt - 2)}" y="${y + cifra + 8}" font-size="${cifra}" letter-spacing="-0.02em" class="d8 ${concepto.acento ? "accent" : "ink"}" data-clave="cifra">${f.usar("d8", nbsp(concepto.valor))}</text>${lineas}</g>`,
      );
      n++;
    });
  });

  const yPie = H - 18;
  partes.push(
    `<rect class="rule" x="${M}" y="${yPie - 18}" width="${x1 - M}" height="1"/>`,
    `<text x="${M}" y="${yPie}" font-size="${movil ? 10.5 : 12}" class="m4 muted">${f.usar("m4", `(${CONCEPTOS.length} filas afectadas)`)}</text>`,
    `<text x="${x1}" y="${yPie}" font-size="${movil ? 10.5 : 12}" text-anchor="end" class="m4 muted">${f.usar("m4", "Detalle en davidgalaviz.com")}</text>`,
  );
  partes.push(`<rect class="borde" x=".5" y=".5" width="${W - 1}" height="${H - 1}"/>`);

  return documento({
    ancho: W,
    alto: H,
    titulo: "Resultados: software de compras",
    descripcion:
      "Software de compras para más de 6,000 artículos en 7 zonas y más de 55 sucursales: −62.5 % en la tasa de desabasto y −44.4 % de stock estancado.",
    css,
    cuerpo: partes.join("\n"),
    fuentes: f,
  });
}

/* ───────────────────────── Botones ───────────────────────── */

const BOTONES = [
  { id: "portfolio", etiqueta: "PORTFOLIO", valor: persona.dominio, primario: true },
  { id: "linkedin", etiqueta: "LINKEDIN", valor: "davidgalavizgarcia", primario: false },
  { id: "cartaporteguard", etiqueta: "CARTAPORTEGUARD", valor: "demo", primario: false },
];

async function boton(nombreTema, b) {
  const t = temas[nombreTema];
  const f = new Fuentes();
  const tam = 13;
  const H = 44;
  const pad = 16;
  const cuadro = 9;
  const xEtq = pad + cuadro + 10;
  const wEtq = anchoMono(b.etiqueta, tam, 0.08);
  const xVal = xEtq + wEtq + 10;
  const wVal = anchoMono(b.valor, tam);
  const xFlecha = xVal + wVal + 10;
  const W = Math.ceil(xFlecha + tam * AVANCE_MONO + pad);
  const fondo = b.primario ? t.ink : t.paper;
  const texto = b.primario ? t.paper : t.ink;
  const secundario = b.primario ? (nombreTema === "claro" ? "#b9b6ab" : "#55534c") : t.muted;
  const y = r1(H / 2 + tam * 0.36);
  const partes = [
    `<rect fill="${fondo}" x=".75" y=".75" width="${W - 1.5}" height="${H - 1.5}" stroke="${t.ink}" stroke-width="1.5"/>`,
    `<rect class="accent" x="${pad}" y="${r1(H / 2 - cuadro / 2)}" width="${cuadro}" height="${cuadro}"/>`,
    `<text x="${xEtq}" y="${y}" font-size="${tam}" letter-spacing=".08em" fill="${texto}" class="m5">${f.usar("m5", b.etiqueta)}</text>`,
    `<text x="${r1(xVal)}" y="${y}" font-size="${tam}" fill="${secundario}" class="m4">${f.usar("m4", b.valor)}</text>`,
    `<text x="${r1(xFlecha)}" y="${y}" font-size="${tam}" class="m5 accent">${f.usar("m5", "↗")}</text>`,
  ];
  return documento({
    ancho: W,
    alto: H,
    titulo: `${b.etiqueta}: ${b.valor}`,
    descripcion: `Botón de enlace a ${b.etiqueta.toLowerCase()} (${b.valor}).`,
    css: cssTema(t),
    cuerpo: partes.join("\n"),
    fuentes: f,
  });
}

/* ───────────────────────── Principal ───────────────────────── */

async function principal() {
  await mkdir(carpeta, { recursive: true });
  const trabajos = [];
  for (const tema of ["claro", "oscuro"]) {
    for (const formato of ["escritorio", "movil"]) {
      const sufijo = `${formato === "movil" ? "movil-" : ""}${tema}`;
      trabajos.push([`encabezado-${sufijo}.svg`, () => encabezado(tema, formato)]);
      trabajos.push([`terminal-${sufijo}.svg`, () => terminal(tema, formato)]);
      trabajos.push([`resultados-${sufijo}.svg`, () => resultados(tema, formato)]);
    }
    for (const b of BOTONES) trabajos.push([`boton-${b.id}-${tema}.svg`, () => boton(tema, b)]);
  }
  for (const [nombre, crear] of trabajos) {
    const svg = await crear();
    await writeFile(path.join(carpeta, nombre), svg, "utf8");
    console.log(`${nombre.padEnd(36)} ${(Buffer.byteLength(svg) / 1024).toFixed(1).padStart(6)} kB`);
  }
}

principal().catch((error) => {
  console.error(error);
  process.exit(1);
});
