#!/usr/bin/env node
/**
 * Genera los SVG estáticos del perfil en assets/ (estilo "Comprobante"):
 *   terminal (tipo winfetch), vista previa de StockPilot y botones de contacto,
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
  r1,
  r3,
  AVANCE_MONO,
} from "./lib/comprobante.mjs";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const carpeta = path.join(raiz, "assets");

/* Paleta del cuerpo de la terminal (siempre oscuro, como una terminal real). */
const TERMINAL = { txt: "#eceae2", mut: "#9a978c", acc: "#ff6a3d" };

const CSS_PARPADEO = `.parpadeo{animation:parpadeo 1.06s step-end infinite}@keyframes parpadeo{0%{opacity:1}50%{opacity:0}100%{opacity:0}}`;

/* ───────────────────────── Terminal (winfetch) ───────────────────────── */

/*
 * Logo propio (donde winfetch pinta el de Windows): un comprobante con las iniciales DG en
 * medios bloques y un código de barras.
 */
const LETRA_D = ["█▀▀▀▄", "█   █", "█▄▄▄▀"];
const LETRA_G = ["▄▀▀▀▀", "█  ▄▄", "▀▄▄▄█"];
const ANCHO_LOGO = 18;
const LOGO = [
  [["┌" + "─".repeat(16) + "┐", "tm"]],
  [["│" + " ".repeat(16) + "│", "tm"]],
  ...LETRA_D.map((d, i) => [["│  ", "tm"], [`${d}  ${LETRA_G[i]}`, "ta"], ["  │", "tm"]]),
  [["│" + " ".repeat(16) + "│", "tm"]],
  [["├" + "─".repeat(16) + "┤", "tm"]],
  [["│ ", "tm"], ["▌█▐▌▐█▌▌▐█▐▌█▐", "tx"], [" │", "tm"]],
  [["└" + "─".repeat(16) + "┘", "tm"]],
];
for (const fila of LOGO) {
  const largo = fila.reduce((n, [s]) => n + [...s].length, 0);
  if (largo !== ANCHO_LOGO) throw new Error(`Fila del logo con ${largo} columnas (se esperan ${ANCHO_LOGO})`);
}
/* Separación entre el logo y los datos, en columnas. */
const SEPARACION_LOGO = 3;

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
function pintarFila({ segmentos, x, y, avance, alto, ascenso, tam, f }) {
  const arriba = y - alto * ascenso;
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

/*
 * Salida de winfetch: título usuario@EQUIPO ([Environment]::UserName y $env:COMPUTERNAME, que
 * Windows da en mayúsculas), guiones del mismo largo, "Clave: valor", línea vacía y la barra
 * de colores (8 normales y 8 brillantes, de 3 celdas cada uno).
 * Datos: solo lo que el owner aprobó (sin edad, fechas ni empresas). En escritorio cada dato va en
 * una sola línea; en celular (`partido`) los valores largos siguen en la línea de abajo, alineados
 * con el valor, para que la tarjeta sea angosta.
 */
const USUARIO = "david";
const EQUIPO = "PUEBLA";

/* Esquema de color propio de la terminal: neutros y la rampa del acento (la de la culebrita). */
const BARRA_COLORES = [
  ["#22211c", "#3b3a34", "#5e5c55", "#7c7a71", "#9a978c", "#b9b6ab", "#e3dfd3", "#f2f0e9"],
  ["#4d2114", "#7f2208", "#8f3418", "#c73a12", "#e0552c", "#ff6a3d", "#ff8a63", "#f0c4b2"],
];

function datosWinfetch({ partido }) {
  const par = (clave, valor) => [[clave, "ta", "m6"], [": ", "tx", "m4"], [valor, "tx", "m4"]];
  const sigue = (clave, valor) => [[" ".repeat([...clave].length + 2) + valor, "tx", "m4"]];
  /* Valor en dos partes: juntas en una línea o, si va partido, la segunda en la línea de abajo. */
  const parLargo = (clave, inicio, resto, union) =>
    partido ? [par(clave, inicio), sigue(clave, resto)] : [par(clave, inicio + union + resto)];
  return [
    [[USUARIO, "ta", "m6"], ["@", "tx", "m4"], [EQUIPO, "ta", "m6"]],
    [["-".repeat(USUARIO.length + 1 + EQUIPO.length), "tx", "m4"]],
    par("OS", "Windows 11"),
    par("Shell", "PowerShell"),
    par("Editor", "VS Code"),
    ...parLargo("Stack", persona.stack.slice(0, 3).join(" · "), persona.stack.slice(3).join(" · "), " · "),
    par("Bases de datos", "SQL Server"),
    ...parLargo("Proyectos actuales", "StockPilot", "CartaPorteGuard", " · "),
    ...parLargo("Uptime", "desde los 10 años", "(soporte técnico con mi papá)", " "),
    par("Portfolio", persona.dominio),
    [],
    ...BARRA_COLORES.map((barra) => ({ barra })),
  ];
}

/** Columnas que ocupa un bloque de la salida. */
const columnasDe = (contenido) =>
  contenido.barra ? contenido.barra.length * 3 : contenido.reduce((n, [s]) => n + [...s].length, 0);

/*
 * Escritorio: apaisada (cerca de 2:1), logo a la izquierda y datos a la derecha; el README la
 * muestra a su tamaño natural (W px). Celular: logo arriba y datos abajo.
 * `ascenso`: parte de la celda sobre la línea base; en escritorio da píxeles enteros (16 × 0.75)
 * para que no se vean costuras entre las filas del logo.
 */
const FORMATOS_TERMINAL = {
  escritorio: {
    W: 656, barra: 32, tam: 13.5, lh: 16, ascenso: 0.75, padX: 19, padTop: 25, padBottom: 16, apilado: false,
    pestana: 150, fb: 11.5, control: { borde: 20, paso: 38, lado: 9 },
  },
  movil: {
    W: 440, barra: 34, tam: 15, lh: 19, ascenso: 0.74, padX: 18, padTop: 30, padBottom: 22, apilado: true,
    pestana: 168, fb: 12, control: { borde: 22, paso: 44, lado: 10 },
  },
};

async function terminal(nombreTema, formato) {
  const t = temas[nombreTema];
  const c = FORMATOS_TERMINAL[formato];
  const f = new Fuentes();
  const { W, tam, lh } = c;
  const avance = tam * AVANCE_MONO;
  const colores = {
    barra: t.paper2,
    cuerpo: nombreTema === "oscuro" ? t.paper : t.ink,
    controles: t.ink,
    controlesMut: t.muted,
  };

  // Filas de salida: cada una es una lista de [x en columnas, contenido].
  const logo = LOGO.map((segs) => segs.map(([s, cl]) => [s, cl, "m4"]));
  const datos = datosWinfetch({ partido: c.apilado });
  const filas = [];
  if (c.apilado) {
    logo.forEach((segs) => filas.push([[0, segs]]));
    filas.push([]);
    datos.forEach((d) => filas.push([[0, d]]));
  } else {
    const colDatos = ANCHO_LOGO + SEPARACION_LOGO;
    for (let i = 0; i < Math.max(logo.length, datos.length); i++) {
      const fila = [];
      if (logo[i]) fila.push([0, logo[i]]);
      if (datos[i]) fila.push([colDatos, datos[i]]);
      filas.push(fila);
    }
  }

  const prompt = "PS C:\\Users\\david> ";
  const comando = "winfetch";
  const x0 = c.padX;

  // Todo debe caber dentro del margen derecho.
  const columnas = Math.max(
    [...prompt].length + comando.length + 1,
    ...filas.flatMap((fila) => fila.map(([col, contenido]) => col + columnasDe(contenido))),
  );
  if (x0 + columnas * avance > W - c.padX + 0.5) {
    throw new Error(`La terminal (${formato}) necesita ${columnas} columnas y no caben en ${W} px`);
  }

  const totalFilas = 2 + filas.length + 2; // prompt, vacía, salida…, vacía, prompt
  const baseY = (k) => c.barra + c.padTop + k * lh;
  const arribaDe = (k) => r1(baseY(k) - lh * c.ascenso);
  const H = r1(baseY(totalFilas - 1) + c.padBottom);
  const partes = [];
  let css = `.tx{fill:${TERMINAL.txt}}.tm{fill:${TERMINAL.mut}}.ta{fill:${TERMINAL.acc}}`;
  css += `.trazo{fill:none;stroke-width:1.2}`;
  css += CSS_PARPADEO;
  css += `@keyframes ap{from{opacity:0}to{opacity:1}}@keyframes oc{from{opacity:1}to{opacity:0}}`;

  // Ventana estilo Windows Terminal (esquinas rectas, sin sombras).
  partes.push(`<rect fill="${colores.cuerpo}" width="${W}" height="${H}"/>`);
  partes.push(`<rect fill="${colores.barra}" width="${W}" height="${c.barra}"/>`);
  const pest = { x: 8, y: 7, w: c.pestana };
  const fb = c.fb;
  const yb = r1(pest.y + (c.barra - pest.y) / 2 + fb * 0.36);
  partes.push(
    `<rect fill="${colores.cuerpo}" x="${pest.x}" y="${pest.y}" width="${pest.w}" height="${c.barra - pest.y}"/>`,
    `<text x="${pest.x + 12}" y="${yb}" font-size="${fb}" class="m6 ta">${f.usar("m6", ">_")}</text>`,
    `<text x="${r1(pest.x + 12 + fb * 2.2)}" y="${yb}" font-size="${fb}" class="m4 tx">${f.usar("m4", "PowerShell")}</text>`,
    `<text x="${pest.x + pest.w - 12}" y="${yb}" font-size="${fb + 1}" text-anchor="end" class="m4 tm">${f.usar("m4", "×")}</text>`,
    `<text x="${pest.x + pest.w + 14}" y="${yb + 1}" font-size="${fb + 4}" class="m4" fill="${colores.controlesMut}">${f.usar("m4", "+")}</text>`,
  );
  const yc = (pest.y + c.barra) / 2 - 1;
  const { borde, paso: pasoCtl, lado } = c.control;
  const ctl = [W - borde, W - borde - pasoCtl, W - borde - 2 * pasoCtl];
  const m = lado / 2;
  partes.push(
    `<path class="trazo" stroke="${colores.controles}" d="M${ctl[0] - m} ${yc - m}l${lado} ${lado}M${ctl[0] + m} ${yc - m}l${-lado} ${lado}"/>`,
    `<rect class="trazo" stroke="${colores.controles}" x="${ctl[1] - m}" y="${yc - m}" width="${lado}" height="${lado}"/>`,
    `<path class="trazo" stroke="${colores.controles}" d="M${ctl[2] - m} ${yc + 0.5}h${lado}"/>`,
  );
  if (!c.apilado) {
    partes.push(
      `<path class="trazo" stroke="${colores.controlesMut}" d="M${pest.x + pest.w + 40} ${yc - 2}l4 4l4 -4"/>`,
    );
  }

  // Prompt + comando que se escribe.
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
    for (const [col, contenido] of fila) {
      const x = x0 + col * avance;
      if (contenido.barra) {
        // Cada color es una celda de fondo de 3 columnas; las dos filas quedan pegadas.
        const ancho = 3 * avance;
        const arriba = arribaDe(k);
        const alto = r1(arribaDe(k + 1) - arriba);
        contenido.barra.forEach((color, b) => {
          dentro.push(
            `<rect fill="${color}" x="${r1(x + b * ancho)}" y="${arriba}" width="${r1(x + (b + 1) * ancho) - r1(x + b * ancho)}" height="${alto}"/>`,
          );
        });
        continue;
      }
      if (!contenido.length) continue;
      dentro.push(pintarFila({ segmentos: contenido, x, y, avance, alto: lh, ascenso: c.ascenso, tam, f }));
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
    `${USUARIO}@${EQUIPO}`,
    "OS: Windows 11",
    "Shell: PowerShell",
    "Editor: VS Code",
    `Stack: ${persona.stack.join(", ")}`,
    "Bases de datos: SQL Server",
    "Proyectos actuales: StockPilot, CartaPorteGuard",
    "Uptime: desde los 10 años (soporte técnico con mi papá)",
    `Portfolio: ${persona.dominio}`,
  ].join("; ");
  return documento({
    ancho: W,
    alto: H,
    titulo: `Terminal: winfetch de ${USUARIO}@${EQUIPO}`,
    descripcion: `Ventana de PowerShell que ejecuta winfetch. Logo ASCII de un comprobante con las iniciales DG. ${resumen}.`,
    css,
    cuerpo: partes.join("\n"),
    fuentes: f,
  });
}

/* ───────────────────────── StockPilot (anexo) ───────────────────────── */

/*
 * Vista previa de StockPilot para "Proyectos destacados": las rutas reales de la API en el
 * orden en que las usa un comprador, como renglones de un comprobante. Sin cifras ni animación:
 * se lee completa en cualquier visor.
 * Mismo ancho que la vista previa de CartaPorteGuard; en celular se ajusta a la columna.
 */
const RUTAS_STOCKPILOT = [
  { metodo: "POST", ruta: "/abc/recalculate", concepto: "Clasificación ABC" },
  { metodo: "POST", ruta: "/purchase-targets/recalculate", concepto: "Ideal de compra" },
  { metodo: "GET", ruta: "/purchase-targets/{branchId}/{productId}", concepto: "Paso a paso" },
  { metodo: "POST", ruta: "/purchase-orders/suggest", concepto: "Órdenes de compra" },
];

async function stockpilot(nombreTema) {
  const t = temas[nombreTema];
  const f = new Fuentes();
  const W = 508;
  const M = 24;
  const x1 = W - M;
  const lbl = 11;
  const tam = 12;
  const titulo = 24;
  const yLbl = 34;
  const yTinta = 46;
  const yTitulo = 88;
  const yRutas = 108; // regla fina antes del primer renglón
  const altoRenglon = 30;
  const yPieRegla = yRutas + RUTAS_STOCKPILOT.length * altoRenglon;
  const yPie = yPieRegla + 24;
  const H = yPie + 18;
  const partes = [
    `<rect class="paper" width="${W}" height="${H}"/>`,
    reticula({ x0: M, x1, y0: 0, y1: H, medianil: 10 }),
    `<text x="${M}" y="${yLbl}" font-size="${lbl}" class="m5 accent lbl">${f.usar("m5", "ANEXO · STOCKPILOT")}</text>`,
    `<text x="${x1}" y="${yLbl}" font-size="${lbl}" text-anchor="end" class="m5 muted lbl">${f.usar("m5", "API DE COMPRAS E INVENTARIO")}</text>`,
    `<rect class="ink" x="${M}" y="${yTinta}" width="${x1 - M}" height="2"/>`,
    `<text x="${M - 1}" y="${yTitulo}" font-size="${titulo}" letter-spacing="-0.02em" class="d8 ink">${f.usar("d8", "Qué comprar, cuándo y cuánto")}</text>`,
  ];

  const avance = tam * AVANCE_MONO;
  const xMetodo = M + 3 * avance;
  const xRuta = xMetodo + 5 * avance;
  RUTAS_STOCKPILOT.forEach((r, i) => {
    const arriba = yRutas + i * altoRenglon;
    const y = arriba + 19;
    const finRuta = xRuta + anchoMono(r.ruta, tam);
    if (finRuta + 16 > x1 - anchoMono(r.concepto, tam)) throw new Error(`No cabe el renglón ${r.ruta}`);
    partes.push(
      `<rect class="rule" x="${M}" y="${arriba}" width="${x1 - M}" height="1"/>`,
      `<text x="${M}" y="${y}" font-size="${tam}" class="m4 muted">${f.usar("m4", String(i + 1).padStart(2, "0"))}</text>`,
      `<text x="${r1(xMetodo)}" y="${y}" font-size="${tam}" class="m5 accent">${f.usar("m5", r.metodo)}</text>`,
      `<text x="${r1(xRuta)}" y="${y}" font-size="${tam}" class="m4 ink">${f.usar("m4", r.ruta)}</text>`,
      `<text x="${x1}" y="${y}" font-size="${tam}" text-anchor="end" class="m4 muted">${f.usar("m4", r.concepto)}</text>`,
    );
  });

  partes.push(
    `<rect class="rule" x="${M}" y="${yPieRegla}" width="${x1 - M}" height="1"/>`,
    `<text x="${M}" y="${yPie}" font-size="11" class="m4 muted">${f.usar("m4", "Los cálculos son procedimientos almacenados en T-SQL")}</text>`,
    `<rect class="borde" x=".5" y=".5" width="${W - 1}" height="${H - 1}"/>`,
  );

  const resumen = RUTAS_STOCKPILOT.map((r) => `${r.concepto}: ${r.metodo} ${r.ruta}`).join("; ");
  return documento({
    ancho: W,
    alto: H,
    titulo: "StockPilot: API de compras e inventario",
    descripcion: `Qué comprar, cuándo y cuánto. ${resumen}. Los cálculos son procedimientos almacenados en T-SQL.`,
    css: cssTema(t),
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
      trabajos.push([`terminal-${sufijo}.svg`, () => terminal(tema, formato)]);
    }
    trabajos.push([`stockpilot-${tema}.svg`, () => stockpilot(tema)]);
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
