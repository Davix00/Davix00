#!/usr/bin/env node
/**
 * Genera los SVG estáticos del perfil en assets/ (estilo "Comprobante"):
 *   CartaPorteGuard (del producto a su código oficial), portada del portafolio, terminal (tipo
 *   winfetch) y botones de contacto,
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
function pintarFila({ segmentos, x, y, avance, alto, ascenso, tam, f, grosor = 1.25 }) {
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
      ([c, d]) => `<path fill="none" stroke="${colorDe[c]}" stroke-width="${grosor}" stroke-linecap="square" d="${d.join("")}"/>`,
    ),
  ];
  return geometria.join("") + textos.join("");
}

/*
 * Salida de winfetch: título usuario@EQUIPO ([Environment]::UserName y $env:COMPUTERNAME, que
 * Windows da en mayúsculas), guiones del mismo largo, "Clave: valor", línea vacía y la barra
 * de colores (8 normales y 8 brillantes, de 3 celdas cada uno).
 * Datos: solo lo que el owner aprobó (sin edad, fechas ni empresas). En escritorio cada dato va en
 * una sola línea, con los valores en su propia columna (`colValor`); en las versiones angostas
 * (`partido`) los valores largos siguen en la línea de abajo, alineados con el valor.
 */
const USUARIO = "david";
const EQUIPO = "PUEBLA";

/* Esquema de color propio de la terminal: neutros y la rampa del acento (la de la culebrita). */
const BARRA_COLORES = [
  ["#22211c", "#3b3a34", "#5e5c55", "#7c7a71", "#9a978c", "#b9b6ab", "#e3dfd3", "#f2f0e9"],
  ["#4d2114", "#7f2208", "#8f3418", "#c73a12", "#e0552c", "#ff6a3d", "#ff8a63", "#f0c4b2"],
];

function datosWinfetch({ partido, colValor = 0 }) {
  const par = (clave, valor) => [[clave, "ta", "m6"], [":".padEnd(Math.max(2, colValor - clave.length)), "tx", "m4"], [valor, "tx", "m4"]];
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
    par("Databases", "SQL Server"),
    ...parLargo("Current projects", "StockPilot", "CartaPorteGuard", " · "),
    ...parLargo("Uptime", "since age 10", "(tech support with my dad)", " "),
    par("Portfolio", persona.dominio),
    [],
    ...BARRA_COLORES.map((barra) => ({ barra })),
  ];
}

/** Columnas que ocupa un bloque de la salida. */
const columnasDe = (contenido) =>
  contenido.barra ? contenido.barra.length * 3 : contenido.reduce((n, [s]) => n + [...s].length, 0);

/*
 * El README las muestra a todo el ancho de la columna. Escritorio: 846 px, el ancho de la columna del
 * perfil (como CartaPorteGuard), con el logo a la izquierda, tan alto como los datos. Medio: para las
 * columnas de 400 a 670 px, donde la de escritorio quedaría ilegible. Celular: logo arriba y datos abajo.
 * `logo`: celda del logo (`avance` × `lh`) y `dy`, lo que baja respecto a la primera fila de datos;
 * `xDatos`: x de los datos. `ascenso`: parte de la celda sobre la línea base; con la celda del logo
 * da píxeles enteros para que no se vean costuras entre sus filas.
 */
const FORMATOS_TERMINAL = {
  escritorio: {
    W: 846, barra: 32, tam: 14.5, lh: 17, ascenso: 0.75, padX: 28, padTop: 23, padBottom: 15, apilado: false,
    logo: { avance: 13, lh: 26, dy: -10.25 }, xDatos: 287, colValor: 18,
    pestana: 150, fb: 11.5, control: { borde: 20, paso: 38, lado: 9 },
  },
  medio: {
    W: 520, barra: 32, tam: 14, lh: 16, ascenso: 0.75, padX: 22, padTop: 25, padBottom: 16, apilado: false,
    logo: { avance: 8.4, lh: 16, dy: 0 }, xDatos: 198, partido: true,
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

  // Filas de salida: cada una es una lista de [x en px desde el margen, contenido].
  const logo = LOGO.map((segs) => segs.map(([s, cl]) => [s, cl, "m4"]));
  const datos = datosWinfetch({ partido: c.apilado || c.partido, colValor: c.colValor });
  const filas = [];
  if (c.apilado) {
    logo.forEach((segs) => filas.push([[0, segs]]));
    filas.push([]);
    datos.forEach((d) => filas.push([[0, d]]));
  } else {
    datos.forEach((d) => filas.push([[c.xDatos - c.padX, d]]));
  }

  const prompt = "PS C:\\Users\\david> ";
  const comando = "winfetch";
  const x0 = c.padX;

  // Todo debe caber dentro del margen derecho.
  const ancho = Math.max(
    ([...prompt].length + comando.length + 1) * avance,
    ...filas.flatMap((fila) => fila.map(([dx, contenido]) => dx + columnasDe(contenido) * avance)),
  );
  if (x0 + ancho > W - c.padX + 0.5) {
    throw new Error(`La terminal (${formato}) necesita ${r1(ancho + 2 * x0)} px y su lienzo mide ${W}`);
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
    if (c.logo) {
      // El logo tiene su propia celda: cada una de sus filas sale con la fila de datos que le toca.
      const { avance: al, lh: hl, dy } = c.logo;
      logo.forEach((segmentos, j) => {
        if (Math.floor((j * hl) / lh) !== i) return;
        const yl = r1(arribaDe(2) + dy + (j + c.ascenso) * hl);
        // El recuadro se dibuja a media celda del borde: se recorre para alinearlo con el prompt.
        const xl = c.logo.lh > lh ? x0 - al / 2 : x0;
        dentro.push(pintarFila({ segmentos, x: xl, y: yl, avance: al, alto: hl, ascenso: c.ascenso, tam, f, grosor: r1((1.25 * hl) / 16) }));
      });
    }
    for (const [dx, contenido] of fila) {
      const x = x0 + dx;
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
    "Databases: SQL Server",
    "Current projects: StockPilot, CartaPorteGuard",
    "Uptime: since age 10 (tech support with my dad)",
    `Portfolio: ${persona.dominio}`,
  ].join("; ");
  return documento({
    ancho: W,
    alto: H,
    titulo: `Terminal: winfetch on ${USUARIO}@${EQUIPO}`,
    descripcion: `PowerShell window running winfetch. ASCII logo of a receipt with the initials DG. ${resumen}.`,
    css,
    cuerpo: partes.join("\n"),
    fuentes: f,
  });
}

/* ───────────────────────── Botones ───────────────────────── */

const BOTONES = [
  { id: "portfolio", etiqueta: "PORTFOLIO", valor: persona.dominio, primario: true },
  { id: "linkedin", etiqueta: "LINKEDIN", valor: "davidgalavizgarcia", primario: false },
  { id: "cartaporteguard", etiqueta: "CARTAPORTEGUARD", valor: "tool", primario: false },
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
    descripcion: `Link button: ${b.etiqueta.toLowerCase()} (${b.valor}).`,
    css: cssTema(t),
    cuerpo: partes.join("\n"),
    fuentes: f,
  });
}

/* ───────────────────────── CartaPorteGuard ───────────────────────── */

/*
 * El mismo bloque que en el portafolio (ProductPanel y CodeDemo de D:\portfolio1): lleva los
 * colores del otro tema para destacar sobre la página, y su comprobante los vuelve a invertir.
 */
const PANEL = {
  claro: {
    panel: { paper: "#121210", ink: "#eceae2", muted: "#b9b6ab", accent: "#ff6a3d" },
    vale: { paper: "#ffffff", ink: "#121210", muted: "#5e5c55", accent: "#c73a12", filete: "#cfccc2" },
  },
  oscuro: {
    panel: { paper: "#f2f0e9", ink: "#121210", muted: "#5e5c55", accent: "#c73a12" },
    vale: { paper: "#121210", ink: "#eceae2", muted: "#b9b6ab", accent: "#ff6a3d", filete: "#4a4943" },
  },
};

/* Resultados reales de la herramienta; las glosas y descripciones son las del portafolio. */
const EJEMPLOS = [
  { item: "AMORTIGUADOR DELANTERO PARA CAMION", glosa: "Front shock absorber for trucks", codigo: "25172003", nombre: "Truck shock absorbers", match: "95%" },
  { item: "LLANTA 11R22.5 DIRECCION", glosa: "11R22.5 steer tire", codigo: "25172503", nombre: "Heavy truck tires", match: "91%" },
  { item: "ACEITE PARA MOTOR DIESEL 15W40", glosa: "15W40 diesel engine oil", codigo: "15121501", nombre: "Engine oil", match: "96%" },
  { item: "FILTRO DE AIRE PARA CAMION", glosa: "Air filter for trucks", codigo: "40161505", nombre: "Air filters", match: "95%" },
];

/* Tiempos de cada ejemplo, en segundos: quieto y terminado, se escribe, giran los dígitos. */
const QUIETO = 5;
const ESCRIBE = 1.5;
const GIRA = 1.7;

/* Medidas. `pista` es el texto bajo el producto, ya partido en renglones. */
const FORMATOS_CPG = {
  escritorio: {
    W: 846, H: 372, pad: 28, regla: 24, rotulo: 12, nombre: { tam: 80, y: 125 },
    caja: { x: 28, y: 214, w: 364, h: 74, tam: 16, glosa: 14 }, pista: 14,
    flecha: { x: 414, y: 251, giro: 0 },
    vale: { x: 438, y: 170, w: 380, h: 170, pad: 18, llave: 64, celda: 54, digito: 38, nombre: 20, sello: 13 },
  },
  movil: {
    W: 400, H: 494, pad: 20, regla: 20, rotulo: 11.5, nombre: { tam: 36.6, y: 80 },
    caja: { x: 20, y: 134, w: 360, h: 72, tam: 16, glosa: 14.5 }, pista: 14.5,
    flecha: { x: 200, y: 272, giro: 90 },
    vale: { x: 20, y: 300, w: 360, h: 164, pad: 16, llave: 62, celda: 52, digito: 36, nombre: 19, sello: 13 },
  },
};

async function cartaporteguard(nombreTema, formato) {
  const { panel, vale } = PANEL[nombreTema];
  const c = FORMATOS_CPG[formato];
  const f = new Fuentes();
  const n = EJEMPLOS.length;
  const paso = QUIETO + ESCRIBE + GIRA;
  const total = n * paso;
  const pct = (s) => `${r3((s / total) * 100)}%`;
  /* El cuadro se queda como está hasta el siguiente: el cambio es un corte, sin pasos intermedios. */
  const CORTE = "animation-timing-function:step-end";
  /*
   * El ciclo empieza con el primer ejemplo terminado y quieto. En la etapa k entra el ejemplo
   * k + 1; el primero vuelve a entrar en la última, así que el final empata con el principio.
   */
  const etapas = EJEMPLOS.map((_, k) => {
    const inicio = k * paso + QUIETO;
    return { ejemplo: (k + 1) % n, inicio, escrito: inicio + ESCRIBE, listo: (k + 1) * paso };
  });
  const animar = (clase, cuadros, curva = "linear") =>
    `.${clase}{animation:${clase} ${r3(total)}s ${curva} infinite}@keyframes ${clase}{${cuadros}}`;
  /* Visible desde que entra (`desde`: inicio, escrito o listo) hasta que empieza el siguiente. */
  const visible = (clase, i, desde, desvanecido) => {
    const { [desde]: t } = etapas[(i + n - 1) % n];
    const fin = i * paso + QUIETO;
    // Lo que entra justo al cerrar el ciclo aparece de golpe: ya no queda tiempo para desvanecer.
    const entrada = t < total - 0.001 ? desvanecido : 0;
    const entra = entrada ? `${pct(t)}{opacity:0}${pct(t + entrada)}` : pct(t);
    return i === 0
      ? animar(clase, `0%{opacity:1;${CORTE}}${pct(fin)}{opacity:0;${entrada ? "" : CORTE}}${entra}{opacity:1}100%{opacity:1}`)
      : animar(clase, `0%{opacity:0;${entrada ? "" : CORTE}}${entra}{opacity:1;${CORTE}}${pct(fin)}{opacity:0}100%{opacity:0}`);
  };
  const oculto = (i) => (i ? " no" : "");

  let css = `.p{fill:${panel.paper}}.pt{fill:${panel.ink}}.pm{fill:${panel.muted}}.pa{fill:${panel.accent}}`;
  css += `.v{fill:${vale.paper}}.vt{fill:${vale.ink}}.vm{fill:${vale.muted}}.va{fill:${vale.accent}}`;
  css += `.lb{letter-spacing:.06em}.no{opacity:0}`;
  const texto = (x, y, tam, clase, fuente, s, extra = "") =>
    `<text x="${r1(x)}" y="${r1(y)}" font-size="${tam}" class="${fuente} ${clase}"${extra}>${f.usar(fuente, s)}</text>`;
  const partes = [];
  const defs = [];

  // Encabezado: filete, rótulos y nombre.
  const der = c.W - c.pad;
  const yRotulo = c.regla + c.rotulo + 8;
  partes.push(
    `<rect class="p" width="${c.W}" height="${c.H}"/>`,
    `<rect class="pt" x="${c.pad}" y="${c.regla}" width="${der - c.pad}" height="1"/>`,
    texto(c.pad, yRotulo, c.rotulo, "pa lb", "m5", "WEB TOOL"),
    texto(der, yRotulo, c.rotulo, "pm", "m5", "cartaporteguard.davidgalaviz.com ↗", ' text-anchor="end"'),
    texto(c.pad - c.nombre.tam * 0.05, c.nombre.y, c.nombre.tam, "pt", "a7", "CartaPorteGuard", ' letter-spacing="-.045em"'),
  );

  // Lo que se escribe.
  const { caja } = c;
  const xItem = caja.x + 14;
  const avance = caja.tam * AVANCE_MONO;
  const yItem = caja.y + 30;
  const largo = (e) => r1([...e.item].length * avance);
  const libre = caja.w - 14;
  if (Math.max(...EJEMPLOS.map(largo)) + avance > libre) throw new Error(`Un producto no cabe en su caja (${formato})`);
  partes.push(
    texto(caja.x, caja.y - 12, c.rotulo, "pa lb", "m5", "YOU TYPE THE PRODUCT"),
    `<rect x="${caja.x + 0.5}" y="${caja.y + 0.5}" width="${caja.w - 1}" height="${caja.h - 1}" fill="none" stroke="${panel.ink}"/>`,
  );
  defs.push(`<clipPath id="ci"><rect x="${xItem}" y="${caja.y + 4}" width="${libre - 4}" height="${caja.h - 8}"/></clipPath>`);
  const items = [];
  EJEMPLOS.forEach((e, i) => {
    css += visible(`i${i}`, i, "inicio", 0);
    css += visible(`g${i}`, i, "escrito", 0.3);
    items.push(texto(xItem, yItem, caja.tam, `pt i${i}${oculto(i)}`, "m5", nbsp(e.item)));
    partes.push(texto(xItem, caja.y + 56, caja.glosa, `pm g${i}${oculto(i)}`, "a4", e.glosa));
  });
  // Cursor con una tapa detrás: al avanzar letra por letra va descubriendo el producto.
  css += `.cu{transform:translateX(${largo(EJEMPLOS[0])}px)}`;
  css += animar(
    "cu",
    `0%{transform:translateX(${largo(EJEMPLOS[0])}px);${CORTE}}` +
      etapas
        .map(({ ejemplo, inicio, escrito }) => {
          const e = EJEMPLOS[ejemplo];
          return (
            `${pct(inicio)}{transform:translateX(0px);animation-timing-function:steps(${[...e.item].length},end)}` +
            `${pct(escrito)}{transform:translateX(${largo(e)}px);${CORTE}}`
          );
        })
        .join("") +
      `100%{transform:translateX(${largo(EJEMPLOS[0])}px)}`,
  );
  const altoCursor = r1(caja.tam * 1.15);
  partes.push(
    `<g clip-path="url(#ci)">${items.join("")}<g class="cu"><rect class="p" x="${xItem}" y="${yItem - 18}" width="${caja.w}" height="26"/>` +
      `<rect class="pa" x="${xItem + 1}" y="${r1(yItem - caja.tam * 0.88)}" width="${r1(avance - 1.5)}" height="${altoCursor}"/></g></g>`,
  );
  ["Just as it appears in your system,", "brands and sizes included."].forEach((s, i) =>
    partes.push(texto(caja.x, caja.y + caja.h + 21 + i * (c.pista + 5), c.pista, "pm", "a4", s)),
  );

  // Flecha.
  const { flecha } = c;
  partes.push(
    `<path fill="none" stroke="${panel.accent}" stroke-width="2.5" transform="translate(${flecha.x} ${flecha.y}) rotate(${flecha.giro})" d="M-15 0H14M5 -9L14 0L5 9"/>`,
  );

  // Comprobante: rótulo, sello, ocho dígitos, descripción y orilla cortada.
  const { vale: s } = c;
  const xs = s.x + s.pad;
  const anchoCelda = (s.w - 2 * s.pad) / 8;
  const yLlave = s.y + s.llave;
  const v = [];
  const diente = 8;
  let orilla = `M${s.x} ${s.y}H${s.x + s.w}V${s.y + s.h}`;
  for (let x = s.x + s.w; x > s.x; x -= 2 * diente) {
    const a = Math.max(x - diente, s.x);
    orilla += `V${s.y + s.h + 7}H${a}V${s.y + s.h}H${Math.max(x - 2 * diente, s.x)}`;
  }
  v.push(`<path class="v" d="${orilla}z"/>`, texto(xs, s.y + 30, c.rotulo, "va lb", "m5", "YOU GET ITS OFFICIAL CODE"));

  /*
   * Dígitos: una sola tira (punto y dos vueltas de 0 a 9) que se repite en las ocho celdas y se
   * recorre hacia arriba. Giran en acento y se asientan en tinta, de izquierda a derecha.
   */
  const tira = ["·", ..."01234567890123456789"];
  const yDigito = yLlave + s.celda / 2 + s.digito * 0.35;
  defs.push(
    `<clipPath id="cd"><rect x="${xs}" y="${yLlave}" width="${r1(8 * anchoCelda)}" height="${s.celda}"/></clipPath>`,
    `<g id="ti" class="a6" font-size="${s.digito}" text-anchor="middle">${tira
      .map((d, i) => `<text y="${r1(yDigito + i * s.celda)}">${f.usar("a6", d)}</text>`)
      .join("")}</g>`,
  );
  const fila = (d) => -(11 + Number(d)) * s.celda;
  const celdas = [];
  for (let j = 0; j < 8; j++) {
    const en = (e) => `transform:translateY(${fila(EJEMPLOS[e].codigo[j])}px);fill:${vale.ink}`;
    css += `.d${j}{${en(0)}}`;
    css += animar(
      `d${j}`,
      `0%{${en(0)};${CORTE}}` +
        etapas
          .map(({ ejemplo, inicio, escrito, listo }) => {
            const asienta = listo - 0.1 - (7 - j) * 0.11;
            const gira = `transform:translateY(${fila(EJEMPLOS[ejemplo].codigo[j])}px);fill:${vale.accent}`;
            return (
              `${pct(inicio)}{transform:translateY(0px);fill:${vale.muted};${CORTE}}` +
              `${pct(escrito)}{transform:translateY(0px);fill:${vale.accent};animation-timing-function:cubic-bezier(.3,.5,.3,1)}` +
              `${pct(asienta)}{${gira}}${pct(asienta + 0.1)}{${en(ejemplo)};${CORTE}}`
            );
          })
          .join("") +
        `100%{${en(0)}}`,
    );
    celdas.push(`<g transform="translate(${r1(xs + (j + 0.5) * anchoCelda)} 0)"><g class="d${j}"><use href="#ti"/></g></g>`);
  }
  const divisiones = Array.from({ length: 9 }, (_, j) => `M${r1(xs + j * anchoCelda)} ${yLlave}v${s.celda}`).join("");
  v.push(
    `<g clip-path="url(#cd)">${celdas.join("")}</g>`,
    `<path fill="none" stroke="${vale.filete}" d="${divisiones}M${xs} ${yLlave}h${r1(8 * anchoCelda)}m0 ${s.celda}h${r1(-8 * anchoCelda)}"/>`,
  );

  const sw = r1(s.sello * 5 * AVANCE_MONO + 18);
  const sh = r1(s.sello * 2.4 + 9);
  const sx = r1(s.x + s.w - s.pad - sw / 2);
  const sy = s.y + 13 + sh / 2;
  EJEMPLOS.forEach((e, i) => {
    css += visible(`r${i}`, i, "listo", 0.3);
    v.push(
      `<g class="r${i}${oculto(i)}">${texto(xs, yLlave + s.celda + s.nombre + 11, s.nombre, "vt", "a6", e.nombre)}` +
        `<g transform="translate(${sx} ${r1(sy)}) rotate(6)"><rect x="${-sw / 2}" y="${-sh / 2}" width="${sw}" height="${sh}" fill="none" stroke="${vale.accent}" stroke-width="2"/>` +
        `${texto(0, -2.5, s.sello, "va", "m6", e.match, ' text-anchor="middle"')}${texto(0, s.sello * 1.2 - 2.5, s.sello, "va", "m6", "MATCH", ' text-anchor="middle"')}</g></g>`,
    );
  });
  partes.push(`<g transform="rotate(-1.2 ${s.x + s.w / 2} ${s.y + s.h / 2})">${v.join("\n")}</g>`);

  return documento({
    ancho: c.W,
    alto: c.H,
    titulo: "CartaPorteGuard: you type the product, you get its official code",
    descripcion: EJEMPLOS.map((e) => `${e.item} (${e.glosa}): ${e.codigo}, ${e.nombre}, ${e.match} match`).join("; ") + ".",
    css,
    cuerpo: `<defs>${defs.join("")}</defs>\n${partes.join("\n")}`,
    fuentes: f,
  });
}

/* ───────────────────────── Portada del portafolio ───────────────────────── */

/* Índice del sitio, con sus secciones reales. Misma proporción que la captura de StockPilot. */
const SECCIONES = ["Experience", "Projects", "About", "Contact"];

async function portafolio(nombreTema) {
  const t = temas[nombreTema];
  const f = new Fuentes();
  const [W, H, pad] = [400, 209, 20];
  const texto = (x, y, tam, clase, fuente, s, extra = "") =>
    `<text x="${x}" y="${y}" font-size="${tam}" class="${fuente} ${clase}"${extra}>${f.usar(fuente, s)}</text>`;
  const partes = [
    `<rect class="paper" width="${W}" height="${H}"/>`,
    `<rect class="ink" x="${pad}" y="14" width="26" height="26"/>`,
    texto(pad + 13, 31.5, 12.5, "paper", "d8", "DG", ' text-anchor="middle"'),
    texto(W - pad, 31.5, 12, "muted", "m4", persona.dominio, ' text-anchor="end"'),
    `<rect class="ink" x="${pad}" y="51" width="${W - 2 * pad}" height="1"/>`,
  ];
  const alto = 36;
  SECCIONES.forEach((s, i) => {
    const y = 52 + i * alto;
    if (i) partes.push(`<rect class="rule" x="${pad}" y="${y}" width="${W - 2 * pad}" height="1"/>`);
    partes.push(
      texto(pad, y + 25, 12, "accent", "m5", `0${i + 1}`),
      texto(pad + 38, y + 26.5, 22, "ink", "a6", s, ' letter-spacing="-.02em"'),
    );
  });
  partes.push(`<rect class="borde" x=".5" y=".5" width="${W - 1}" height="${H - 1}"/>`);
  return documento({
    ancho: W,
    alto: H,
    titulo: `Portfolio: ${persona.dominio}`,
    descripcion: `Index of the site: ${SECCIONES.join(", ")}.`,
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
    const archivo = (pieza, formato) => `${pieza}-${formato === "escritorio" ? "" : `${formato}-`}${tema}.svg`;
    for (const formato of ["escritorio", "medio", "movil"]) trabajos.push([archivo("terminal", formato), () => terminal(tema, formato)]);
    for (const formato of ["escritorio", "movil"]) trabajos.push([archivo("cartaporteguard", formato), () => cartaporteguard(tema, formato)]);
    trabajos.push([`portafolio-${tema}.svg`, () => portafolio(tema)]);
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
