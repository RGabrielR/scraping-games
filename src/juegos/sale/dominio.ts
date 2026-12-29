import { azar, deMazo, mezclar } from "../comun/azar";
import { avanzar, puntosPorAcierto, type Estado, type Modo, type Respuesta, type Resultado } from "../comun/partida";

export interface Depto {
  id: string;
  barrio: string;
  /** Pesos por noche. */
  precio: number;
  personas: number;
  dormitorios: number;
  banos: number;
  puntaje: number;
  resenas: number;
  extras: string[];
  img: string;
}

export interface DatosSale {
  /** Cuándo se relevaron los precios, como AAAA-MM. */
  relevado: string;
  deptos: Depto[];
  /** Alquiler mensual promedio en la Ciudad según ambientes (1, 2 y 3). */
  alquiler: { mes: string; ambientes: Record<"1" | "2" | "3", number> };
}

export const PRECIO_MIN = 20_000;
export const PRECIO_MAX = 600_000;

/** Al principio los precios son bien distintos; con las rondas se acercan. */
export const diferenciaMinima = (n: number) => Math.max(1.12, 1.7 - n * 0.05);

const armarCadena = (datos: DatosSale, semilla: string, largo: number): Depto[] => {
  const cartas: Depto[] = [];
  let pendientes: Depto[] = [];
  let vuelta = 0;
  while (cartas.length < largo) {
    const previa = cartas[cartas.length - 1];
    const minimo = diferenciaMinima(cartas.length - 1);
    const sirve = (d: Depto) =>
      !previa || (d.id !== previa.id && Math.max(d.precio, previa.precio) / Math.min(d.precio, previa.precio) >= minimo);
    let i = pendientes.findIndex(sirve);
    if (i < 0) {
      pendientes = [...pendientes, ...mezclar(datos.deptos, azar(`${semilla}|duelo${vuelta++}`))];
      i = pendientes.findIndex(sirve);
      if (i < 0) throw new Error("No hay departamentos con precios distintos");
    }
    cartas.push(pendientes[i]);
    pendientes.splice(i, 1);
  }
  return cartas;
};

let ultima: { datos: DatosSale; semilla: string; cartas: Depto[] } | null = null;

/** Las primeras `largo` cartas del duelo: cada una se compara con la anterior. */
export const cadena = (datos: DatosSale, semilla: string, largo: number): Depto[] => {
  if (ultima?.datos !== datos || ultima.semilla !== semilla || ultima.cartas.length < largo) {
    ultima = { datos, semilla, cartas: armarCadena(datos, semilla, largo + 30) };
  }
  return ultima.cartas.slice(0, largo);
};

export const depto = (datos: DatosSale, semilla: string, n: number) => deMazo(datos.deptos, semilla, n);

/** Diferencia relativa: decir el doble pesa igual que decir la mitad. */
export const puntosPorPrecio = (dicho: number, real: number) => {
  if (!(dicho > 0)) return 0;
  const error = Math.abs(Math.log(dicho / real));
  return error <= 0.03 ? 1000 : Math.round(1000 * Math.exp(-3 * (error - 0.03)));
};

export const PRECIO_ACERTADO = 500;

export const responder = (
  datos: DatosSale,
  semilla: string,
  modo: Modo,
  estado: Estado,
  respuesta: Respuesta
): { estado: Estado; resultado: Resultado } => {
  const n = estado.ronda;
  let resultado: Resultado;
  if (modo === "sale-duelo") {
    const [a, b] = cadena(datos, semilla, n + 2).slice(-2);
    const acierto = respuesta[0] === (b.precio > a.precio ? 1 : 0);
    resultado = { acierto, puntos: acierto ? puntosPorAcierto(estado.racha, respuesta[1]) : 0 };
  } else {
    const puntos = puntosPorPrecio(respuesta[0], depto(datos, semilla, n).precio);
    resultado = { acierto: puntos >= PRECIO_ACERTADO, puntos };
  }
  return { estado: avanzar(estado, modo, resultado), resultado };
};
