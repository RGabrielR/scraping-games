// Ranking compartido. Los archivos del juego se sirven sin pasar por acá: este
// código corre solo en /api/*.
import { esModo, hoy, limpiarNombre, MAX_RONDAS, MODOS, NOMBRE_VALIDO, tableroDe, type Modo, type Respuesta } from "../src/juegos/comun/partida";
import { rehacer } from "../src/juegos/comun/rehacer";

interface Sentencia {
  bind(...valores: unknown[]): Sentencia;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}

export interface Env {
  ASSETS: { fetch(pedido: Request | URL | string): Promise<Response> };
  DB: { prepare(sql: string): Sentencia };
  LIMITE: { limit(opciones: { key: string }): Promise<{ success: boolean }> };
  /** Firma las partidas. Se carga con `wrangler secret put CLAVE`. */
  CLAVE: string;
}

interface Partida {
  modo: Modo;
  semilla: string;
  fecha: string;
  empezo: number;
  id: string;
}

const PUESTOS = 100;
const VENCE = 6 * 3_600_000;
const MS_MINIMO = 250;
const PROHIBIDOS = /(put[ao]|mierda|concha|pij[ao]|verga|forr[ao]|nazi|hitler|trol[ao]|negro de|sudac)/i;

const json = (cuerpo: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
const error = (mensaje: string, status = 400) => json({ error: mensaje }, status);

const aBase64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deBase64 = (texto: string) =>
  Uint8Array.from(atob(texto.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

const clave = (secreto: string) =>
  crypto.subtle.importKey("raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);

export const firmar = async (partida: Partida, secreto: string) => {
  const cuerpo = aBase64(new TextEncoder().encode(JSON.stringify(partida)));
  const firma = await crypto.subtle.sign("HMAC", await clave(secreto), new TextEncoder().encode(cuerpo));
  return `${cuerpo}.${aBase64(new Uint8Array(firma))}`;
};

export const abrir = async (ficha: string, secreto: string): Promise<Partida | null> => {
  const [cuerpo, firma] = ficha.split(".");
  if (!cuerpo || !firma) return null;
  try {
    const valida = await crypto.subtle.verify(
      "HMAC",
      await clave(secreto),
      deBase64(firma),
      new TextEncoder().encode(cuerpo)
    );
    return valida ? JSON.parse(new TextDecoder().decode(deBase64(cuerpo))) : null;
  } catch {
    return null;
  }
};

const sonRespuestas = (valor: unknown): valor is Respuesta[] =>
  Array.isArray(valor) &&
  valor.length > 0 &&
  valor.length <= MAX_RONDAS &&
  valor.every((r) => Array.isArray(r) && r.length <= 3 && r.every((n) => Number.isFinite(n) && n >= 0));

const datos: Partial<Record<"voto" | "sale", unknown>> = {};
const leerDatos = async (juego: "voto" | "sale", env: Env, origen: string) => {
  if (!datos[juego]) {
    const archivo = juego === "voto" ? "votos" : "deptos";
    const respuesta = await env.ASSETS.fetch(new URL(`/datos/${archivo}.json`, origen));
    if (!respuesta.ok) throw new Error(`Faltan los datos de ${juego}`);
    datos[juego] = await respuesta.json();
  }
  return datos[juego] as never;
};

const empezar = async (pedido: Request, env: Env) => {
  const { modo } = (await pedido.json()) as { modo?: unknown };
  if (!esModo(modo)) return error("Modo desconocido");
  const fecha = hoy();
  const id = crypto.randomUUID();
  const semilla = MODOS[modo].diario ? fecha : id;
  return json({ semilla, fecha, ficha: await firmar({ modo, semilla, fecha, empezo: Date.now(), id }, env.CLAVE) });
};

const guardar = async (pedido: Request, env: Env) => {
  const cuerpo = (await pedido.json()) as { ficha?: unknown; nombre?: unknown; respuestas?: unknown };
  if (typeof cuerpo.ficha !== "string" || typeof cuerpo.nombre !== "string" || !sonRespuestas(cuerpo.respuestas)) {
    return error("Datos incompletos");
  }
  const nombre = limpiarNombre(cuerpo.nombre);
  if (!NOMBRE_VALIDO.test(nombre)) return error("Usá entre 2 y 16 letras o números");
  if (PROHIBIDOS.test(nombre)) return error("Elegí otro nombre");

  const partida = await abrir(cuerpo.ficha, env.CLAVE);
  if (!partida) return error("La partida no es válida", 403);
  const paso = Date.now() - partida.empezo;
  if (paso > VENCE) return error("La partida venció", 403);
  // Los tiempos los informa el navegador: no pueden sumar más que lo que pasó.
  const jugado = cuerpo.respuestas.reduce((suma, r) => suma + r[1], 0);
  if (jugado > paso + 2_000 || cuerpo.respuestas.some((r) => r[1] < MS_MINIMO)) {
    return error("Los tiempos no cierran", 403);
  }

  let estado;
  try {
    const juego = partida.modo.startsWith("voto") ? "voto" : "sale";
    estado = rehacer(await leerDatos(juego, env, pedido.url), partida.semilla, partida.modo, cuerpo.respuestas);
  } catch {
    return error("La partida no es válida", 403);
  }
  if (!estado.termino) return error("La partida no terminó", 403);

  const tablero = tableroDe(partida.modo, partida.fecha);
  // Solo se escribe si entra entre los mejores, para que la base no crezca sola.
  const corte = await env.DB.prepare("SELECT puntos FROM puntajes WHERE tablero = ? ORDER BY puntos DESC LIMIT 1 OFFSET ?")
    .bind(tablero, PUESTOS - 1)
    .first<{ puntos: number }>();
  if (estado.puntos === 0 || (corte && estado.puntos <= corte.puntos)) return json({ puntos: estado.puntos, puesto: null });

  const { meta } = await env.DB.prepare(
    "INSERT OR IGNORE INTO puntajes (id, tablero, nombre, puntos, racha, creado) VALUES (?, ?, ?, ?, ?, ?)"
  )
    .bind(partida.id, tablero, nombre, estado.puntos, estado.mejorRacha, new Date().toISOString())
    .run();
  if (!meta.changes) return error("Ese puntaje ya está guardado", 409);
  const mejores = await env.DB.prepare("SELECT COUNT(*) AS n FROM puntajes WHERE tablero = ? AND puntos > ?")
    .bind(tablero, estado.puntos)
    .first<{ n: number }>();
  return json({ puntos: estado.puntos, puesto: (mejores?.n ?? 0) + 1 });
};

const ranking = async (url: URL, env: Env) => {
  const modo = url.searchParams.get("modo");
  if (!esModo(modo)) return error("Modo desconocido");
  const { results } = await env.DB.prepare(
    "SELECT nombre, puntos, racha FROM puntajes WHERE tablero = ? ORDER BY puntos DESC, creado LIMIT 20"
  )
    .bind(tableroDe(modo, hoy()))
    .all();
  return json({ puestos: results });
};

const worker = {
  async fetch(pedido: Request, env: Env): Promise<Response> {
    const url = new URL(pedido.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(pedido);
    const ip = pedido.headers.get("cf-connecting-ip") ?? "local";
    if (!(await env.LIMITE.limit({ key: ip })).success) return error("Demasiados pedidos, esperá un minuto", 429);
    if (Number(pedido.headers.get("content-length") ?? 0) > 20_000) return error("Demasiados datos", 413);
    try {
      const ruta = `${pedido.method} ${url.pathname}`;
      if (ruta === "POST /api/partida") return await empezar(pedido, env);
      if (ruta === "POST /api/puntaje") return await guardar(pedido, env);
      if (ruta === "GET /api/ranking") return await ranking(url, env);
      return error("No existe", 404);
    } catch (e) {
      if (e instanceof SyntaxError) return error("Datos incompletos");
      console.error(e);
      return error("No se pudo completar el pedido", 500);
    }
  },
};

export default worker;
