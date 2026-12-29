// Todo lo que toca la red o el almacenamiento del navegador.
import { hoy, MODOS, type Modo, type Respuesta } from "./partida";

export interface Partida {
  semilla: string;
  fecha: string;
  /** Sin ficha no hay conexión con el ranking: se juega igual. */
  ficha?: string;
}
export interface Puesto {
  nombre: string;
  puntos: number;
  racha: number;
}

const pedir = async <T>(ruta: string, cuerpo?: unknown): Promise<T> => {
  const respuesta = await fetch(ruta, {
    ...(cuerpo ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) } : {}),
    signal: AbortSignal.timeout(6000),
  });
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw new Error((datos as { error?: string }).error ?? "No se pudo conectar");
  return datos as T;
};

export const nuevaPartida = async (modo: Modo): Promise<Partida> => {
  try {
    return await pedir<Partida>("/api/partida", { modo });
  } catch {
    const fecha = hoy();
    return { fecha, semilla: MODOS[modo].diario ? fecha : `${Date.now()}-${Math.random()}` };
  }
};

export const mandarPuntaje = (ficha: string, nombre: string, respuestas: Respuesta[]) =>
  pedir<{ puntos: number; puesto: number | null }>("/api/puntaje", { ficha, nombre, respuestas });

export const leerRanking = async (modo: Modo) =>
  (await pedir<{ puestos: Puesto[] }>(`/api/ranking?modo=${modo}`)).puestos;

export const leer = <T>(clave: string, porDefecto: T): T => {
  try {
    const valor = localStorage.getItem(clave);
    return valor === null ? porDefecto : (JSON.parse(valor) as T);
  } catch {
    return porDefecto;
  }
};
export const escribir = (clave: string, valor: unknown) => {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    // Navegación privada: se juega sin récord.
  }
};

export interface Jugado {
  fecha: string;
  puntos: number;
  marcas: boolean[];
}
export const jugadoHoy = (modo: Modo): Jugado | null => {
  const jugado = leer<Jugado | null>(`diario:${modo}`, null);
  return jugado?.fecha === hoy() ? jugado : null;
};

export const precargar = (...fotos: (string | undefined)[]) => {
  for (const foto of fotos) if (foto) new Image().src = foto;
};

/** Pide el mismo tamaño que después va a elegir la pantalla: si no, se baja dos veces. */
export const precargarMedida = (srcSet: string, sizes: string) => {
  const imagen = new Image();
  imagen.sizes = sizes;
  imagen.srcset = srcSet;
};
