// Reglas comunes a los dos juegos: vidas, racha, puntos y modos.
export type Modo = "voto-libre" | "voto-diario" | "sale-duelo" | "sale-precio" | "sale-diario";

export const MODOS: Record<Modo, { nombre: string; rondas: number | null; vidas: number | null; diario: boolean }> = {
  "voto-libre": { nombre: "Partida libre", rondas: null, vidas: 3, diario: false },
  "voto-diario": { nombre: "Desafío del día", rondas: 10, vidas: null, diario: true },
  "sale-duelo": { nombre: "¿Más o menos?", rondas: null, vidas: 3, diario: false },
  "sale-precio": { nombre: "Poné el precio", rondas: 5, vidas: null, diario: false },
  "sale-diario": { nombre: "Desafío del día", rondas: 5, vidas: null, diario: true },
};

export const esModo = (valor: unknown): valor is Modo => typeof valor === "string" && Object.hasOwn(MODOS, valor);

/** Lo que eligió la persona, cuántos milisegundos tardó y si usó una pista. */
export type Respuesta = [eleccion: number, ms: number, pista?: 0 | 1];

export interface Estado {
  ronda: number;
  puntos: number;
  vidas: number | null;
  racha: number;
  mejorRacha: number;
  aciertos: number;
  pistas: number;
  termino: boolean;
}

export interface Resultado {
  acierto: boolean;
  puntos: number;
  /** Las preguntas extra suman, pero no sacan vidas. */
  sinRiesgo?: boolean;
}

export const TIEMPO_BONUS = 15_000;
export const MAX_RONDAS = 300;
export const PISTAS = 3;

export const multiplicador = (racha: number) => (racha >= 10 ? 4 : racha >= 6 ? 3 : racha >= 3 ? 2 : 1);

export const puntosPorAcierto = (rachaPrevia: number, ms: number, conPista = false) => {
  const rapidez = Math.max(0, 1 - Math.max(0, ms) / TIEMPO_BONUS);
  const total = 100 * multiplicador(rachaPrevia + 1) + Math.round(50 * rapidez);
  return conPista ? Math.round(total / 2) : total;
};

export const estadoInicial = (modo: Modo): Estado => ({
  ronda: 0,
  puntos: 0,
  vidas: MODOS[modo].vidas,
  racha: 0,
  mejorRacha: 0,
  aciertos: 0,
  pistas: PISTAS,
  termino: false,
});

export const avanzar = (estado: Estado, modo: Modo, resultado: Resultado, conPista = false): Estado => {
  const { acierto, puntos, sinRiesgo } = resultado;
  const racha = acierto ? estado.racha + 1 : sinRiesgo ? estado.racha : 0;
  const vidas = estado.vidas === null ? null : estado.vidas - (acierto || sinRiesgo ? 0 : 1);
  const ronda = estado.ronda + 1;
  return {
    ronda,
    puntos: estado.puntos + puntos,
    vidas,
    racha,
    mejorRacha: Math.max(estado.mejorRacha, racha),
    aciertos: estado.aciertos + (acierto ? 1 : 0),
    pistas: estado.pistas - (conPista ? 1 : 0),
    termino: vidas === 0 || ronda >= (MODOS[modo].rondas ?? MAX_RONDAS),
  };
};

/** Fecha en Argentina (UTC-3 todo el año), para el desafío del día. */
export const hoy = (ahora = Date.now()) => new Date(ahora - 3 * 3_600_000).toISOString().slice(0, 10);

export const tableroDe = (modo: Modo, fecha: string) => (MODOS[modo].diario ? `${modo}:${fecha}` : modo);

export const NOMBRE_VALIDO = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{1,15}$/u;
export const limpiarNombre = (nombre: string) => nombre.normalize("NFC").trim().replace(/\s+/g, " ").slice(0, 16);
