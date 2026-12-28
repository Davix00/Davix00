#!/usr/bin/env node
/**
 * Camioncito de entregas en estilo "Comprobante": un patio isométrico con el calendario de
 * contribuciones como piso (semanas × días) y un camioncito de reparto que recorre el año y deja
 * paquetes en cada día con contribuciones. La altura de la pila y el tono de sus cajas dicen cuántas
 * hubo ese día; los tonos siguen los cuatro niveles de la gráfica de GitHub. Al final se va, el patio
 * terminado se queda unos segundos y vuelve a empezar.
 *
 * Uso:
 *   node scripts/camioncito.mjs --usuario Davix00 --salida dist/camioncito
 *     Lee el calendario público de la API GraphQL de GitHub (necesita GITHUB_TOKEN).
 *   node scripts/camioncito.mjs --datos scripts/datos/calendario-ejemplo.json --salida vista-previa
 *     Sin red para los datos: lee un JSON local (formato compacto o respuesta de la API).
 *   node scripts/camioncito.mjs --sintetico --salida vista-previa
 *     Año denso inventado (reproducible) para probar el caso de mucha actividad.
 *
 * Escribe camioncito-claro.svg, camioncito-oscuro.svg, camioncito-movil-claro.svg y
 * camioncito-movil-oscuro.svg. Si la API no devuelve días o el año no tiene contribuciones,
 * termina con error sin escribir nada, para no publicar una imagen vacía.
 *
 * El SVG se ve dentro de <img> en GitHub: solo animaciones CSS, sin scripts, fuentes ni imágenes
 * externas. Con prefers-reduced-motion se muestra el patio terminado, sin movimiento.
 * Sin dependencias npm.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { temas, Fuentes, documento, reticula, cssTema, anchoMono, r1 } from "./lib/comprobante.mjs";

/* ───────────────────────── Argumentos ───────────────────────── */

function argumento(nombre, porDefecto) {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : porDefecto;
}

/* ───────────────────────── Datos ───────────────────────── */

const CONSULTA = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        weeks { contributionDays { date contributionCount contributionLevel weekday } }
      }
    }
  }
}`;

/** Calendario público desde la API GraphQL de GitHub. */
async function calendarioDeApi(usuario, token) {
  if (!token) {
    throw new Error(
      "Falta GITHUB_TOKEN: la API GraphQL de GitHub pide un token (en el workflow, secrets.GITHUB_TOKEN). Para probar sin red usa --datos <archivo.json>.",
    );
  }
  const respuesta = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "perfil-camioncito",
    },
    body: JSON.stringify({ query: CONSULTA, variables: { login: usuario } }),
    signal: AbortSignal.timeout(20000),
  });
  if (!respuesta.ok) throw new Error(`La API GraphQL de GitHub respondió ${respuesta.status}.`);
  const json = await respuesta.json();
  if (json.errors?.length) {
    throw new Error(`La API GraphQL de GitHub devolvió errores: ${json.errors.map((e) => e.message).join("; ")}`);
  }
  const calendario = json.data?.user?.contributionsCollection?.contributionCalendar;
  if (!calendario) throw new Error(`La API GraphQL de GitHub no devolvió el calendario de ${usuario}.`);
  return desdeSemanas(calendario.weeks);
}

/** Niveles de actividad de la API (los verdes de la gráfica de GitHub), de menos a más. */
const NIVELES = { FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

/** Semanas de la API (o de un JSON guardado con ese formato) a la retícula semanas × días. */
function desdeSemanas(semanasApi) {
  if (!Array.isArray(semanasApi)) return [];
  return semanasApi.map((s) => {
    const semana = new Array(7).fill(null);
    for (const dia of s.contributionDays ?? []) {
      semana[dia.weekday] = {
        fecha: dia.date,
        cantidad: Number(dia.contributionCount) || 0,
        nivel: NIVELES[dia.contributionLevel],
      };
    }
    return semana;
  });
}

const DIA_MS = 86400000;
const aFecha = (ms) => new Date(ms).toISOString().slice(0, 10);

/** Formato compacto: { desde, hasta, dias: { "AAAA-MM-DD": cantidad } }. Semanas de domingo a sábado. */
function desdeCompacto({ desde, hasta, dias = {} }) {
  const inicio = Date.parse(`${desde}T00:00:00Z`);
  const fin = Date.parse(`${hasta}T00:00:00Z`);
  if (!Number.isFinite(inicio) || !Number.isFinite(fin) || fin < inicio) return [];
  const domingo = inicio - new Date(inicio).getUTCDay() * DIA_MS;
  const semanas = [];
  for (let t = inicio; t <= fin; t += DIA_MS) {
    const fecha = aFecha(t);
    const w = Math.floor((t - domingo) / DIA_MS / 7);
    (semanas[w] ??= new Array(7).fill(null))[new Date(t).getUTCDay()] = { fecha, cantidad: Number(dias[fecha]) || 0 };
  }
  return semanas;
}

async function calendarioDeArchivo(archivo) {
  let json;
  try {
    json = JSON.parse(await readFile(archivo, "utf8"));
  } catch (error) {
    throw new Error(`No se pudo leer ${archivo} como JSON: ${error.message}`);
  }
  const semanasApi =
    json.weeks ?? json.contributionCalendar?.weeks ?? json.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
  return semanasApi ? desdeSemanas(semanasApi) : desdeCompacto(json);
}

/** Año denso de prueba: casi todos los días con actividad, valores inventados y reproducibles. */
function calendarioSintetico() {
  let semilla = 20261221;
  const azar = () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const dias = {};
  const fin = Date.parse("2026-12-21T00:00:00Z");
  for (let i = 0; i < 366; i++) {
    const t = fin - i * DIA_MS;
    const finDeSemana = [0, 6].includes(new Date(t).getUTCDay());
    if (azar() < (finDeSemana ? 0.55 : 0.93)) {
      const base = 1 + Math.floor(-Math.log(1 - azar()) * (finDeSemana ? 3 : 7));
      dias[aFecha(t)] = azar() < 0.04 ? base * 6 : base;
    }
  }
  return desdeCompacto({ desde: aFecha(fin - 365 * DIA_MS), hasta: aFecha(fin), dias });
}

/**
 * Completa el nivel (1 a 4) de los días que no lo traen de la API: formato compacto y año sintético.
 * Imita a GitHub: cuartos del día más activo del año, sin contar los días atípicos (los que pasan
 * de Q3 + 1.5 · RIC), que quedan en el nivel 4.
 */
function completarNiveles(semanas) {
  const activos = semanas.flat().filter((d) => d?.cantidad > 0);
  const orden = activos.map((d) => d.cantidad).sort((a, b) => a - b);
  const cuartil = (q) => orden[Math.round((orden.length - 1) * q)];
  const limite = cuartil(0.75) + 1.5 * (cuartil(0.75) - cuartil(0.25));
  const tope = orden.findLast((n) => n <= limite);
  for (const d of activos) d.nivel ??= Math.min(4, Math.ceil((4 * d.cantidad) / tope));
  return semanas;
}

function validar(semanas, origen) {
  const dias = semanas.flat().filter(Boolean);
  if (!dias.length) throw new Error(`${origen} no trae días del calendario; no se publica nada.`);
  if (!dias.some((d) => d.cantidad > 0)) {
    throw new Error(`${origen} no trae contribuciones en todo el año; no se publica una imagen vacía.`);
  }
  return completarNiveles(semanas);
}

/* ───────────────────────── Escena ───────────────────────── */

/** Cajas de una pila: escala logarítmica (1 → 1, 2 → 2, 4 → 3, 7 → 4, 18 → 5, 60 → 6), tope 7. */
export const cajasPorDia = (n) => (n > 0 ? Math.min(7, 1 + Math.round(0.9 * Math.log2(n))) : 0);

const MESES = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/* Medidas en celdas (1 celda = 1 día). x: semanas (este), y: días (sur, hacia quien mira), z: alto. */
const CAJA = { alto: 0.5, a: [0.68, 0.66], b: [0.6, 0.62] };
/* Entre el patio (y < 7) y la calle queda una banqueta con los meses pintados. */
const BANQUETA = 7.74;
const CALLE = { norte: 7.95, sur: 9.55, centro: 8.75 };
const CAMION = {
  medio: 0.5, // medio ancho
  atras: -1.12, // defensa trasera (respecto al centro de la caja de carga)
  frente: 1.98,
  techoCarga: 1.84,
  techoCabina: 1.3,
  ruedas: [-0.62, 1.46],
  radio: 0.26,
};
/* Punto del que salen los paquetes: dentro de la caja de carga, del lado del patio. */
const SALIDA = { y: CALLE.centro - 0.12, z: 1.36 };

const ESTILOS = {
  claro: {
    piso: ["#e8e5db", "#e3dfd3"],
    junta: temas.claro.paper,
    tinte: "#f0c4b2",
    calle: "rgba(18,18,16,0.035)",
    bordeCalle: "rgba(18,18,16,0.18)",
    raya: "#b9b6ab",
    mes: temas.claro.muted,
    sombra: "rgba(18,18,16,0.15)",
    // De menos a más actividad: cada nivel es más intenso (más oscuro) que el anterior.
    paquetes: [
      { arriba: "#f8d6c8", frente: "#f0c4b2", lado: "#dd9a80", trazo: "#a8553a", cinta: "#c73a12" },
      { arriba: "#f0a88d", frente: "#e38463", lado: "#c9603c", trazo: "#7f2208", cinta: "#7f2208" },
      { arriba: "#e86a42", frente: "#d1431a", lado: "#a6300d", trazo: "#5e1905", cinta: "#f2f0e9" },
      { arriba: "#b5310c", frente: "#962808", lado: "#651a05", trazo: "#3d0f02", cinta: "#f0c4b2" },
    ],
    carga: { arriba: "#3b3a34", frente: "#22211c", lado: "#121210", franja: "#c73a12", codigo: "#e3dfd3" },
    cabina: { arriba: "#e38463", frente: "#c73a12", lado: "#7f2208", vidrio: "#22211c", faro: "#f0c4b2" },
    chasis: "#121210",
    llanta: "#121210",
    rin: "#b9b6ab",
  },
  oscuro: {
    piso: ["#191915", "#22211c"],
    junta: temas.oscuro.paper,
    tinte: "#3a3128",
    calle: "rgba(236,234,226,0.03)",
    bordeCalle: "rgba(236,234,226,0.16)",
    raya: "#3b3a34",
    mes: temas.oscuro.muted,
    sombra: "rgba(0,0,0,0.55)",
    // De menos a más actividad: azul acero, cartón kraft, ámbar y el coral de la marca. Cambia el color y
    // también sube la luminosidad en cada nivel, para que se distingan sin depender del matiz.
    paquetes: [
      { arriba: "#3f4f60", frente: "#303d4b", lado: "#212b36", trazo: "#5d7187", cinta: "#92a3b5" },
      { arriba: "#7f5e3d", frente: "#634830", lado: "#453220", trazo: "#2a1d11", cinta: "#d3b48c" },
      { arriba: "#b0721c", frente: "#8c5914", lado: "#5f3c0d", trazo: "#332006", cinta: "#f0d9a8" },
      { arriba: "#ff6f43", frente: "#e8562a", lado: "#a13a18", trazo: "#4d2114", cinta: "#f0c4b2" },
    ],
    carga: { arriba: "#f2f0e9", frente: "#e3dfd3", lado: "#b9b6ab", franja: "#ff6a3d", codigo: "#3b3a34" },
    cabina: { arriba: "#ff8a63", frente: "#e0552c", lado: "#8f3418", vidrio: "#22211c", faro: "#f2f0e9" },
    chasis: "#3b3a34",
    llanta: "#2a2924",
    rin: "#9a978c",
  },
};

/*
 * Escritorio: el año completo. Celular: los meses más recientes, con celdas más grandes.
 * Cámara: giro de la retícula (theta) y elevación (phi), en grados.
 */
const FORMATOS = {
  escritorio: { W: 860, M: 32, semanas: Infinity, theta: 20, phi: 40, etiqueta: 12 },
  movil: { W: 440, M: 20, semanas: 19, theta: 26, phi: 38, etiqueta: 11 },
};

const TIEMPOS = {
  tramo: (D) => 0.3 + 0.19 * Math.sqrt(Math.max(D, 0)), // s para recorrer D celdas (más rápido en tramos largos)
  antes: 0.14, // de la llegada a la primera caja
  caja: 0.11, // entre cajas de un mismo día
  dia: 0.14, // pausa extra entre días de una misma semana
  pila: 0.2, // entre días, cuando solo vuela la primera caja de cada uno
  caer: 0.06, // entre las cajas que caen encima de la primera
  despues: 0.2, // de la última caja a la salida
  vuelo: (d) => 0.42 + 0.03 * (6 - d), // más largo hacia el fondo del patio
  espera: 3.4, // patio terminado
  desvanecer: 0.7,
  maximo: 30, // tope del recorrido; con más entregas cambia de modo (ver planificar)
};

/* ───────────────────────── Proyección ───────────────────────── */

function camara(theta, phi) {
  const t = (theta * Math.PI) / 180;
  const p = (phi * Math.PI) / 180;
  return { cT: Math.cos(t), sT: Math.sin(t), sP: Math.sin(p), cP: Math.cos(p) };
}

/** Proyección paralela: P(x, y, z) → [X, Y] en px. */
function proyector(cam, s, ox, oy) {
  const { cT, sT, sP, cP } = cam;
  const P = (x, y, z = 0) => [ox + s * (x * cT - y * sT), oy + s * ((x * sT + y * cT) * sP - z * cP)];
  /** Solo la parte lineal (desplazamientos). */
  const D = (x, y, z = 0) => [s * (x * cT - y * sT), s * ((x * sT + y * cT) * sP - z * cP)];
  return { P, D, s, cam };
}

const puntos = (lista) => lista.map(([x, y]) => `${r1(x)},${r1(y)}`).join(" ");
const poligono = (P, vertices, atributos) => `<polygon ${atributos} points="${puntos(vertices.map((v) => P(...v)))}"/>`;

/** Caras visibles de una caja alineada a los ejes (este, sur y arriba). */
function caja3d(P, [x0, y0, z0], [x1, y1, z1], clases) {
  return [
    poligono(P, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], `class="${clases.lado}"`),
    poligono(P, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], `class="${clases.frente}"`),
    poligono(P, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], `class="${clases.arriba}"`),
  ].join("");
}

/* ───────────────────────── Recorrido y tiempos ───────────────────────── */

/*
 * Tres modos, para que el recorrido no pase de TIEMPOS.maximo:
 *  - "vuelo": el camión se detiene en cada semana con entregas y cada caja sale volando.
 *  - "pila": se detiene igual, pero solo vuela la primera caja de cada día; las demás caen encima.
 *  - "continuo": muchas entregas; ya no se detiene: avanza despacio por las semanas con entregas
 *    (repartiendo el tiempo según sus pilas, como en "pila") y rápido por las vacías.
 * Devuelve las claves del recorrido { t, x, curva } y la duración del ciclo L.
 */
function planificar(paradas, xEntrada, xSalida) {
  const T = TIEMPOS;
  const cajas = (p) => p.pilas.reduce((a, q) => a + q.n, 0);
  const tramos =
    T.tramo(paradas[0].x - xEntrada) +
    T.tramo(xSalida - paradas.at(-1).x) +
    paradas.slice(1).reduce((n, p, i) => n + T.tramo(p.x - paradas[i].x), 0);
  const vuelo = tramos + paradas.reduce((n, p) => n + T.antes + (cajas(p) - 1) * T.caja + (p.pilas.length - 1) * T.dia + T.despues, 0);
  const pila = tramos + paradas.reduce((n, p) => n + T.antes + (p.pilas.length - 1) * T.pila + T.despues, 0);
  const modo = vuelo <= T.maximo ? "vuelo" : pila <= T.maximo ? "pila" : "continuo";

  const claves = [{ t: 0, x: xEntrada, curva: "ease-out" }];
  let ahora = 0;
  let x = xEntrada;
  if (modo !== "continuo") {
    paradas.forEach((p, i) => {
      claves.at(-1).curva = i === 0 ? "ease-out" : "ease-in-out";
      ahora += T.tramo(p.x - x);
      claves.push({ t: ahora, x: p.x, curva: "linear" });
      let t = ahora + T.antes;
      p.pilas.forEach((q, k) => {
        if (k > 0) t += modo === "vuelo" ? T.caja + T.dia : T.pila;
        q.inicio = t;
        if (modo === "vuelo") t += (q.n - 1) * T.caja;
      });
      ahora = t + T.despues;
      x = p.x;
      claves.push({ t: ahora, x, curva: "ease-in-out" });
    });
  } else {
    // Cada semana con entregas se cruza a velocidad constante, en un tiempo proporcional a sus pilas.
    const huecos = paradas.slice(1).reduce((n, p, i) => {
      const D = p.w - (paradas[i].w + 1);
      return n + (D > 1 ? T.tramo(D) * 0.7 : D * 0.15);
    }, 0);
    const presupuesto = Math.max(T.maximo * 0.6, T.maximo - huecos - T.tramo(paradas[0].w - xEntrada));
    const totalPilas = paradas.reduce((n, p) => n + p.pilas.length, 0);
    paradas.forEach((p, i) => {
      const D = p.w - x;
      if (D > 1e-6) {
        claves.at(-1).curva = i === 0 ? "ease-out" : D > 1 ? "ease-in-out" : "linear";
        ahora += i === 0 ? T.tramo(D) : D > 1 ? T.tramo(D) * 0.7 : D * 0.15;
        claves.push({ t: ahora, x: p.w, curva: "linear" });
      }
      const duracion = Math.max(0.3, (presupuesto * p.pilas.length) / totalPilas);
      const n = p.pilas.length;
      p.pilas.forEach((q, k) => (q.inicio = ahora + duracion * (n === 1 ? 0.5 : 0.2 + (0.6 * k) / (n - 1))));
      ahora += duracion;
      x = p.w + 1;
      claves.push({ t: ahora, x, curva: "linear" });
    });
  }
  claves.at(-1).curva = "ease-in";
  ahora += T.tramo(xSalida - x);
  claves.push({ t: ahora, x: xSalida, curva: "linear" });
  return { claves, L: ahora + T.espera + T.desvanecer, modo };
}

/** Momento en que sale (o empieza a caer) la caja j de una pila. */
function lanzamiento(plan, pila, j) {
  if (j === 0) return pila.inicio;
  if (plan.modo === "vuelo") return pila.inicio + j * TIEMPOS.caja;
  return pila.inicio + TIEMPOS.vuelo(pila.d) + (j - 1) * TIEMPOS.caer;
}

/* ───────────────────────── Dibujo ───────────────────────── */

const pct = (t, L) => `${Math.max(0, Math.min(100, (t / L) * 100)).toFixed(3).replace(/\.?0+$/, "")}%`;

async function escena({ semanasTodas, tema, formato }) {
  const t = temas[tema];
  const e = ESTILOS[tema];
  const fmt = FORMATOS[formato];
  const f = new Fuentes({ estricto: false });
  const semanas = semanasTodas.slice(-Math.min(fmt.semanas, semanasTodas.length));
  const N = semanas.length;
  const cam = camara(fmt.theta, fmt.phi);

  // Pilas por día, en orden de dibujo (semana y luego día, del fondo al frente).
  const pilas = [];
  semanas.forEach((semana, w) =>
    semana.forEach((dia, d) => {
      const n = dia ? cajasPorDia(dia.cantidad) : 0;
      if (n) pilas.push({ w, d, n, nivel: dia.nivel, fecha: dia.fecha });
    }),
  );
  const paradas = [];
  for (const p of pilas) {
    if (paradas.at(-1)?.w !== p.w) paradas.push({ w: p.w, x: p.w + 0.5, pilas: [] });
    paradas.at(-1).pilas.push(p);
  }
  if (!paradas.length) throw new Error("No hay días con contribuciones en el periodo que se dibuja.");

  /* Encuadre: todo lo que debe verse completo (piso, pilas, arcos y el camión en sus paradas). */
  const P1 = proyector(cam, 1, 0, 0).P;
  const visibles = [];
  semanas.forEach((semana, w) =>
    semana.forEach((dia, d) => {
      if (dia) visibles.push(P1(w, d), P1(w + 1, d), P1(w, d + 1), P1(w + 1, d + 1));
    }),
  );
  for (const p of pilas) {
    const alto = p.n * CAJA.alto;
    visibles.push(P1(p.w + 0.2, p.d + 0.2, alto), P1(p.w + 0.8, p.d + 0.2, alto), P1(p.w + 0.5, (p.d + SALIDA.y) / 2, apice(p.d, p.n - 1) + CAJA.alto));
  }
  const esquinasCamion = (xr) => {
    const r = [];
    for (const x of [xr + CAMION.atras - 0.05, xr + CAMION.frente + 0.05])
      for (const y of [CALLE.centro - CAMION.medio, CALLE.centro + CAMION.medio + 0.2])
        for (const z of [0, CAMION.techoCarga]) r.push(P1(x, y, z));
    return r;
  };
  visibles.push(...esquinasCamion(0.5), ...esquinasCamion(N - 0.5));
  const minX = Math.min(...visibles.map((p) => p[0]));
  const maxX = Math.max(...visibles.map((p) => p[0]));
  const minY = Math.min(...visibles.map((p) => p[1]));
  const maxY = Math.max(...visibles.map((p) => p[1]));
  const { W, M } = fmt;
  const x1 = W - M;
  const s = (x1 - M) / (maxX - minX);
  const arriba = 66;
  const ox = M - minX * s;
  const oy = arriba - minY * s;
  const yRegla = Math.round(oy + maxY * s + 14);
  const yPie = yRegla + 24;
  // En celular la leyenda no cabe junto al texto del pie: va en su propio renglón.
  const yLeyenda = formato === "movil" ? yPie + 20 : yPie;
  const H = yLeyenda + 18;
  const { P, D } = proyector(cam, s, ox, oy);

  /* Entrada y salida del camión: completamente fuera del cuadro. */
  const xEntrada = (-ox / s - 40 / s + CALLE.centro * cam.sT) / cam.cT - CAMION.frente - 0.4;
  const xSalida = ((W - ox) / s + 40 / s + CALLE.centro * cam.sT) / cam.cT - CAMION.atras + 0.4;
  const plan = planificar(paradas, xEntrada, xSalida);
  const { L } = plan;

  let css = cssTema(t);
  const clase = (nombre, reglas) => (css += `.${nombre}{${reglas}}`);
  e.paquetes.forEach((q, i) => {
    clase(`a${i + 1}`, `fill:${q.arriba}`);
    clase(`f${i + 1}`, `fill:${q.frente}`);
    clase(`l${i + 1}`, `fill:${q.lado}`);
    clase(`n${i + 1}`, `stroke:${q.trazo}`);
    clase(`c${i + 1}`, `stroke:${q.cinta}`);
  });
  clase("pk", "stroke-width:.5;stroke-linejoin:round");
  clase("ci", "fill:none;stroke-width:1.1;stroke-linecap:butt;opacity:.75");
  clase("ca", `fill:${e.carga.arriba}`);
  clase("cf", `fill:${e.carga.frente}`);
  clase("cl", `fill:${e.carga.lado}`);
  clase("ba", `fill:${e.cabina.arriba}`);
  clase("bf", `fill:${e.cabina.frente}`);
  clase("bl", `fill:${e.cabina.lado}`);
  clase("ch", `fill:${e.chasis}`);

  const partes = [`<rect class="paper" width="${W}" height="${H}"/>`, reticula({ x0: M, x1, y0: 0, y1: H, medianil: formato === "movil" ? 10 : 16 })];

  /* Piso: franjas por semana y mes (meses alternos con otro tono), luego juntas entre celdas. */
  const piso = [];
  semanas.forEach((semana, w) => {
    let inicio = null;
    let mes = null;
    const cerrar = (fin) => {
      if (inicio === null) return;
      piso.push(poligono(P, [[w, inicio], [w + 1, inicio], [w + 1, fin], [w, fin]], `fill="${e.piso[mes % 2]}"`));
      inicio = null;
    };
    semana.forEach((dia, d) => {
      const m = dia ? Number(dia.fecha.slice(5, 7)) - 1 : null;
      if (m !== mes || !dia) cerrar(d);
      if (dia && inicio === null) {
        inicio = d;
        mes = m;
      }
    });
    cerrar(7);
  });
  partes.push(`<g>${piso.join("")}</g>`);

  // Celdas entregadas: se tiñen cuando sale el primer paquete hacia ellas (como un destino marcado).
  const celda = [[-0.42, -0.42], [0.42, -0.42], [0.42, 0.42], [-0.42, 0.42]].map(([x, y]) => D(x, y));
  const defs = [`<polygon id="tt" fill="${e.tinte}" points="${puntos(celda)}"/>`];
  const tintes = pilas.map((p, i) => {
    const [X, Y] = P(p.w + 0.5, p.d + 0.5);
    return `<use href="#tt" x="${r1(X)}" y="${r1(Y)}" class="q${i}"/>`;
  });
  partes.push(`<g class="fin">${tintes.join("")}</g>`);

  const juntas = [];
  for (let d = 0; d <= 7; d++) juntas.push(`M${puntos([P(0, d)])}L${puntos([P(N, d)])}`);
  for (let w = 0; w <= N; w++) juntas.push(`M${puntos([P(w, 0)])}L${puntos([P(w, 7)])}`);
  partes.push(`<path fill="none" stroke="${e.junta}" stroke-width="${r1(Math.max(1, s * 0.09))}" d="${juntas.join("")}"/>`);

  /* Meses pintados en la banqueta, entre el patio y la calle: ahí ninguna pila los tapa. */
  const etiquetas = [];
  let ultima = -9;
  semanas.forEach((semana, w) => {
    const primero = semana.find((dia) => dia && dia.fecha.endsWith("-01"));
    const inicio = w === 0 ? semana.find(Boolean) : null;
    const dia = primero ?? (inicio && Number(inicio.fecha.slice(8)) <= 7 ? inicio : null);
    if (!dia || w - ultima < 3 || w > N - 2) return;
    ultima = w;
    const [X, Y] = P(w + 0.05, BANQUETA);
    const m = `matrix(${r1(cam.cT * 100) / 100},${r1(cam.sT * cam.sP * 100) / 100},${r1(-cam.sT * 100) / 100},${r1(cam.cT * cam.sP * 100) / 100},${r1(X)},${r1(Y)})`;
    etiquetas.push(
      `<text transform="${m}" font-size="${fmt.etiqueta}" letter-spacing=".06em" fill="${e.mes}" class="m5">${f.usar("m5", MESES[Number(dia.fecha.slice(5, 7)) - 1])}</text>`,
    );
  });
  partes.push(`<g>${etiquetas.join("")}</g>`);

  /* Calle: dos orillas y la raya del centro, de lado a lado del cuadro. */
  const xa = xEntrada - 4;
  const xb = xSalida + 4;
  partes.push(
    poligono(P, [[xa, CALLE.norte], [xb, CALLE.norte], [xb, CALLE.sur], [xa, CALLE.sur]], `fill="${e.calle}"`),
    `<path fill="none" stroke="${e.bordeCalle}" stroke-width="1" d="M${puntos([P(xa, CALLE.norte)])}L${puntos([P(xb, CALLE.norte)])}M${puntos([P(xa, CALLE.sur)])}L${puntos([P(xb, CALLE.sur)])}"/>`,
    `<path fill="none" stroke="${e.raya}" stroke-width="1.2" stroke-dasharray="${r1(s * 0.5)} ${r1(s * 0.55)}" d="M${puntos([P(xa, CALLE.centro + 0.55)])}L${puntos([P(xb, CALLE.centro + 0.55)])}"/>`,
  );

  /* Sombra del camión sobre la calle (va en el piso, se mueve con el camión). */
  const sombra = poligono(
    P,
    [
      [CAMION.atras - 0.02, CALLE.centro - CAMION.medio + 0.12, 0],
      [CAMION.frente + 0.14, CALLE.centro - CAMION.medio + 0.12, 0],
      [CAMION.frente + 0.2, CALLE.centro + CAMION.medio + 0.2, 0],
      [CAMION.atras + 0.04, CALLE.centro + CAMION.medio + 0.2, 0],
    ],
    `fill="${e.sombra}"`,
  );
  partes.push(`<g class="camion">${sombra}</g>`);

  /* Paquetes: dos tamaños por cada nivel de actividad, con cinta. Origen en el centro de la base. */
  const paquete = (id, [a, b], nivel) => {
    const Pq = (x, y, z) => D(x, y, z);
    const h = CAJA.alto;
    const caras = caja3d(Pq, [-a / 2, -b / 2, 0], [a / 2, b / 2, h], { lado: `l${nivel}`, frente: `f${nivel}`, arriba: `a${nivel}` });
    const cinta = `<path class="ci c${nivel}" d="M${puntos([Pq(0, -b / 2, h)])}L${puntos([Pq(0, b / 2, h)])}L${puntos([Pq(0, b / 2, h * 0.45)])}"/>`;
    return `<g id="${id}${nivel}" class="pk n${nivel}">${caras}${cinta}</g>`;
  };
  for (const nivel of [1, 2, 3, 4]) defs.push(paquete("ka", CAJA.a, nivel), paquete("kb", CAJA.b, nivel));

  /* Vuelos compartidos por fila y nivel: salen del camión, hacen un arco y caen en su lugar. */
  const vuelos = new Map();
  const cajas = [];
  pilas.forEach((p, i) => {
    css += `.q${i}{animation:q${i} ${r1(L * 100) / 100}s linear infinite}@keyframes q${i}{0%,${pct(p.inicio, L)}{opacity:0}${pct(p.inicio + 0.002, L)},100%{opacity:1}}`;
    const [X, Y] = P(p.w + 0.5, p.d + 0.5);
    const hijos = [];
    for (let j = 0; j < p.n; j++) {
      const azar = ruido(p.w * 7 + p.d, j);
      const tipo = azar > 0.62 ? "kb" : "ka";
      const [jx, jy] = [(ruido(j, p.w) - 0.5) * 0.08, (ruido(p.d, j + p.w) - 0.5) * 0.08];
      const [dx, dy] = D(jx, jy, j * CAJA.alto);
      const cae = j > 0 && plan.modo !== "vuelo";
      const nombre = `${cae ? "c" : "v"}${p.d}${j}`;
      if (!vuelos.has(nombre)) vuelos.set(nombre, cae ? keyframesCaida(nombre, p.d, j, D, L) : keyframesVuelo(nombre, p.d, j, D, L));
      const t0 = lanzamiento(plan, p, j);
      hijos.push(
        `<use href="#${tipo}${p.nivel}" x="${r1(dx)}" y="${r1(dy)}" class="${nombre}" style="animation-delay:${Math.round((t0 - L) * 1000) / 1000}s"/>`,
      );
    }
    cajas.push(`<g class="q${i}" transform="translate(${r1(X)} ${r1(Y)})">${hijos.join("")}</g>`);
  });
  for (const [nombre, k] of vuelos) css += `.${nombre}{animation:${nombre} ${r1(L * 100) / 100}s linear infinite}${k}`;
  partes.push(`<g class="fin">${cajas.join("")}</g>`);

  /* Camión (dibujado en x = 0; la animación lo lleva por la calle). */
  partes.push(`<g class="camion">${camion(P, D, e, s, cam)}</g>`);

  // Recorrido del camión y giro de las ruedas, con los mismos tiempos y curvas.
  const ruta = plan.claves
    .map((k) => {
      const [dx, dy] = D(k.x, 0, 0);
      return `${pct(k.t, L)}{transform:translate(${r1(dx)}px,${r1(dy)}px);animation-timing-function:${k.curva}}`;
    })
    .join("");
  const giro = plan.claves
    .map((k) => `${pct(k.t, L)}{transform:rotate(${Math.round(((k.x - xEntrada) / CAMION.radio) * (180 / Math.PI))}deg);animation-timing-function:${k.curva}}`)
    .join("");
  const finCamion = (() => {
    const [dx, dy] = D(xSalida, 0, 0);
    return `100%{transform:translate(${r1(dx)}px,${r1(dy)}px);opacity:1}`;
  })();
  const finGiro = `100%{transform:rotate(${Math.round(((xSalida - xEntrada) / CAMION.radio) * (180 / Math.PI))}deg)}`;
  const dur = `${r1(L * 100) / 100}s`;
  css += `.camion{opacity:0;animation:ruta ${dur} infinite}@keyframes ruta{0%{opacity:1}${ruta}${finCamion}}`;
  css += `.giro{animation:giro ${dur} infinite}@keyframes giro{${giro}${finGiro}}`;
  css += `.fin{animation:fin ${dur} linear infinite}@keyframes fin{0%,${pct(L - TIEMPOS.desvanecer, L)}{opacity:1}100%{opacity:0}}`;

  /* Marco: encabezado y pie como el resto del perfil. */
  const tamLbl = formato === "movil" ? 11 : 12;
  const tamPie = formato === "movil" ? 10.5 : 12;
  const meses = Math.round((N * 7) / 30.4);
  partes.push(
    `<text x="${M}" y="38" font-size="${tamLbl}" class="m5 accent lbl">${f.usar("m5", formato === "movil" ? "DELIVERIES" : "DELIVERY LOG")}</text>`,
    `<text x="${x1}" y="38" font-size="${tamLbl}" text-anchor="end" class="m5 muted lbl">${f.usar("m5", meses >= 12 ? "LAST 12 MONTHS" : `LAST ${meses} MONTHS`)}</text>`,
    `<rect class="ink" x="${M}" y="50" width="${x1 - M}" height="2"/>`,
    `<rect class="rule" x="${M}" y="${yRegla}" width="${x1 - M}" height="1"/>`,
    `<text x="${M}" y="${yPie}" font-size="${tamPie}" class="m4 muted">${f.usar("m4", "Each stack is a day with public contributions")}</text>`,
  );

  /* Leyenda de los tonos: una caja de cada nivel, igual a las del patio. */
  const [cajaIzq, cajaDer] = [D(-CAJA.a[0] / 2, CAJA.a[1] / 2)[0], D(CAJA.a[0] / 2, -CAJA.a[1] / 2)[0]];
  const paso = cajaDer - cajaIzq + 4;
  const xCajas = x1 - anchoMono("More", tamPie) - 7 - 4 * paso + 4;
  // Centra las cajas en la altura de las mayúsculas del renglón.
  const yCaja = yLeyenda - tamPie * 0.35 - D(0, 0, CAJA.alto / 2)[1];
  partes.push(
    `<text x="${r1(xCajas - 7)}" y="${yLeyenda}" font-size="${tamPie}" text-anchor="end" class="m4 muted">${f.usar("m4", "Less")}</text>`,
    ...[1, 2, 3, 4].map((nivel, i) => `<use href="#ka${nivel}" x="${r1(xCajas - cajaIzq + i * paso)}" y="${r1(yCaja)}"/>`),
    `<text x="${x1}" y="${yLeyenda}" font-size="${tamPie}" text-anchor="end" class="m4 muted">${f.usar("m4", "More")}</text>`,
  );
  partes.push(`<rect class="borde" x=".5" y=".5" width="${W - 1}" height="${H - 1}"/>`);

  const svg = await documento({
    ancho: W,
    alto: H,
    titulo: "Delivery truck",
    descripcion:
      "Isometric yard with the GitHub contribution grid as its floor. A small delivery truck drives through the year and drops a stack of packages on each day with public contributions; the more contributions that day, the taller the stack, and its color marks one of the four activity levels of the GitHub graph.",
    css,
    cuerpo: [`<defs>${defs.join("")}</defs>`, ...partes].join("\n"),
    fuentes: f,
  });
  return { svg, L, cajas: pilas.reduce((n, p) => n + p.n, 0), dias: pilas.length, modo: plan.modo };
}

/** Altura máxima del arco hacia la fila d, nivel j (en celdas). */
function apice(d, j) {
  return Math.max(CAMION.techoCarga + 0.75, j * CAJA.alto + 0.7) + 0.09 * (6 - d);
}

/** Keyframes de un vuelo: del camión al lugar (fila d, nivel j), con un pequeño rebote al caer. */
function keyframesVuelo(nombre, d, j, D, L) {
  const h = TIEMPOS.vuelo(d);
  const y0 = SALIDA.y - (d + 0.5);
  const z0 = SALIDA.z - j * CAJA.alto;
  const za = apice(d, j) - j * CAJA.alto;
  const muestras = [0, 0.14, 0.3, 0.46, 0.62, 0.78, 0.9, 1];
  // z(u) = z0·(1−u) + k·u·(1−u): parábola de z0 (en el camión) a 0 (su lugar) con máximo za.
  const maximo = (k) => Math.max(...Array.from({ length: 41 }, (_, i) => z0 * (1 - i / 40) + k * (i / 40) * (1 - i / 40)));
  let [kMin, kMax] = [0, 40];
  for (let i = 0; i < 40; i++) {
    const k = (kMin + kMax) / 2;
    if (maximo(k) < za) kMin = k;
    else kMax = k;
  }
  const zDe = (u) => z0 * (1 - u) + kMax * u * (1 - u);
  const pasos = muestras.map((u) => {
    const [dx, dy] = D(0, y0 * (1 - u), zDe(u));
    return `${pct(u * h, L)}{transform:translate(${r1(dx)}px,${r1(dy)}px)}`;
  });
  const [, rebote] = D(0, 0, CAJA.alto * 0.14);
  pasos.push(`${pct(h + 0.07, L)}{transform:translate(0px,${r1(rebote)}px)}`, `${pct(h + 0.14, L)}{transform:translate(0px,0px)}`);
  if (j > 0) {
    // Mientras esperan su turno (antes de salir) las cajas superiores no se ven.
    const oculto = L - j * TIEMPOS.caja;
    pasos.push(`${pct(oculto - 0.004, L)}{opacity:1}`, `${pct(oculto, L)},100%{opacity:0}`);
  }
  return `@keyframes ${nombre}{${pasos.join("")}}`;
}

/** Keyframes de una caja que cae encima de la primera (modos "pila" y "continuo"). */
function keyframesCaida(nombre, d, j, D, L) {
  const [, alto] = D(0, 0, 0.75);
  const [, rebote] = D(0, 0, CAJA.alto * 0.12);
  // Espera oculta desde que sale la primera caja de la pila hasta su turno.
  const oculto = L - (TIEMPOS.vuelo(d) + (j - 1) * TIEMPOS.caer);
  return `@keyframes ${nombre}{0%{transform:translate(0px,${r1(alto)}px);animation-timing-function:ease-in}${pct(0.13, L)}{transform:translate(0px,0px)}${pct(0.19, L)}{transform:translate(0px,${r1(rebote)}px)}${pct(0.25, L)}{transform:translate(0px,0px)}${pct(oculto - 0.004, L)}{opacity:1}${pct(oculto, L)},100%{opacity:0}}`;
}

/** Ruido determinista en [0, 1). */
function ruido(a, b) {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Camión de reparto: caja de carga, cabina, chasis y ruedas, en x = 0 sobre el centro de la calle. */
function camion(P, D, e, s, cam) {
  const C = CAMION;
  const y0 = CALLE.centro - C.medio;
  const y1 = CALLE.centro + C.medio;
  const partes = [];
  const rueda = (x, y, cerca) => {
    const [X, Y] = P(x, y, C.radio);
    const m = `matrix(${r1(s * cam.cT * 100) / 100},${r1(s * cam.sT * cam.sP * 100) / 100},0,${r1(s * cam.cP * 100) / 100},${r1(X)},${r1(Y)})`;
    if (!cerca) return `<circle transform="${m}" r="${C.radio}" fill="${e.llanta}"/>`;
    return `<g transform="${m}"><circle r="${C.radio}" fill="${e.llanta}"/><g class="giro"><circle r="${r1(C.radio * 0.5 * 100) / 100}" fill="${e.rin}"/><rect x="-0.035" y="-0.1" width="0.07" height="0.2" fill="${e.llanta}"/></g></g>`;
  };
  // Ruedas del lado de allá (casi ocultas por la carrocería).
  for (const x of C.ruedas) partes.push(rueda(x, y0 + 0.02, false));
  // Chasis y defensas.
  partes.push(caja3d(P, [C.atras, y0 + 0.06, 0.18], [C.frente + 0.02, y1 - 0.06, 0.34], { lado: "ch", frente: "ch", arriba: "ch" }));
  // Caja de carga con franja y código de barras.
  partes.push(caja3d(P, [C.atras, y0, 0.34], [0.98, y1, C.techoCarga], { lado: "cl", frente: "cf", arriba: "ca" }));
  partes.push(poligono(P, [[C.atras, y1, 0.52], [0.98, y1, 0.52], [0.98, y1, 0.62], [C.atras, y1, 0.62]], `fill="${e.carga.franja}"`));
  const barras = [2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2];
  let bx = -0.86;
  const anchoBarra = 0.045;
  barras.forEach((g, i) => {
    if (i % 2 === 0) partes.push(poligono(P, [[bx, y1, 0.98], [bx + g * anchoBarra, y1, 0.98], [bx + g * anchoBarra, y1, 1.5], [bx, y1, 1.5]], `fill="${e.carga.codigo}"`));
    bx += g * anchoBarra;
  });
  // Cabina (cab-over): ventanas, parabrisas y faro.
  partes.push(caja3d(P, [1.04, y0 + 0.04, 0.34], [C.frente, y1 - 0.04, C.techoCabina], { lado: "bl", frente: "bf", arriba: "ba" }));
  partes.push(poligono(P, [[1.34, y1 - 0.04, 0.84], [1.86, y1 - 0.04, 0.84], [1.86, y1 - 0.04, 1.2], [1.34, y1 - 0.04, 1.2]], `fill="${e.cabina.vidrio}"`));
  partes.push(poligono(P, [[C.frente, y0 + 0.16, 0.84], [C.frente, y1 - 0.16, 0.84], [C.frente, y1 - 0.16, 1.2], [C.frente, y0 + 0.16, 1.2]], `fill="${e.cabina.vidrio}"`));
  partes.push(poligono(P, [[C.frente, y1 - 0.24, 0.44], [C.frente, y1 - 0.1, 0.44], [C.frente, y1 - 0.1, 0.58], [C.frente, y1 - 0.24, 0.58]], `fill="${e.cabina.faro}"`));
  // Ruedas del lado de acá.
  for (const x of C.ruedas) partes.push(rueda(x, y1 + 0.005, true));
  void D;
  return partes.join("");
}

/* ───────────────────────── Principal ───────────────────────── */

async function principal() {
  const salida = path.resolve(argumento("salida", "dist/camioncito"));
  const archivo = argumento("datos", null);
  let semanas;
  if (process.argv.includes("--sintetico")) {
    semanas = validar(calendarioSintetico(), "El año sintético");
  } else if (archivo) {
    semanas = validar(await calendarioDeArchivo(archivo), `El archivo ${archivo}`);
  } else {
    const usuario = argumento("usuario", process.env.GITHUB_REPOSITORY_OWNER || "Davix00");
    semanas = validar(await calendarioDeApi(usuario, process.env.GITHUB_TOKEN || ""), "La API de GitHub");
  }

  // Primero se generan todas las variantes; solo si todas salen bien se escriben.
  const archivos = [];
  for (const tema of ["claro", "oscuro"]) {
    for (const formato of ["escritorio", "movil"]) {
      const nombre = `camioncito-${formato === "movil" ? "movil-" : ""}${tema}.svg`;
      const r = await escena({ semanasTodas: semanas, tema, formato });
      archivos.push({ nombre, ...r });
    }
  }
  await mkdir(salida, { recursive: true });
  for (const a of archivos) {
    await writeFile(path.join(salida, a.nombre), a.svg, "utf8");
    console.log(
      `${a.nombre.padEnd(30)} ${(Buffer.byteLength(a.svg) / 1024).toFixed(1).padStart(6)} kB · ciclo ${a.L.toFixed(1)} s · ${a.dias} días · ${a.cajas} cajas · modo ${a.modo}`,
    );
  }
}

principal().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
