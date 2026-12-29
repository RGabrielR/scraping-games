import { azar, deMazo, elegir, mezclar } from "../comun/azar";
import { avanzar, puntosPorAcierto, type Estado, type Modo, type Respuesta, type Resultado } from "../comun/partida";

/** S: a favor, N: en contra, B: se abstuvo, A: ausente. */
export type Voto = "S" | "N" | "B" | "A";

export interface Ley {
  id: number;
  tema: string;
  titulo: string;
  resumen: string;
  aclaracion?: string;
  origen: "Poder Ejecutivo" | "Cámara de Diputados" | "Senado";
  /** Quienes firman, con su lugar en `personas` si pasaron por el Senado en estas actas. */
  autores: { nombre: string; persona?: number }[];
  expediente?: string;
  resultado: string;
  fecha: string;
  votos: [persona: number, partido: number, voto: Voto][];
}

export interface Persona {
  nombre: string;
  provincia: string;
  cargo: "Senadora" | "Senador";
  /** También pasó por la Cámara de Diputados. */
  diputado?: boolean;
  img?: string;
  big?: boolean;
  chica?: boolean;
  wiki?: string;
}

export interface DatosVoto {
  leyes: Ley[];
  partidos: string[];
  personas: Persona[];
}

export interface PreguntaVoto {
  tipo: "voto";
  ley: Ley;
  persona: Persona;
  lugar: number;
  partido: string;
  voto: Voto;
  correcta: number;
}

export interface OpcionAutor {
  nombre: string;
  persona?: Persona;
}

export interface PreguntaAutor {
  tipo: "autor";
  ley: Ley;
  opciones: OpcionAutor[];
  correcta: number;
}

export type Pregunta = PreguntaVoto | PreguntaAutor;

/** Abstención y ausencia van juntas: distinguirlas sería pura suerte. */
export const opcionDe = (voto: Voto) => (voto === "S" ? 0 : voto === "N" ? 1 : 2);

const CADA_CUANTO_AUTOR = 5;
const PESOS = [0.38, 0.47, 0.15];

const preguntaAutor = (datos: DatosVoto, semilla: string, n: number): PreguntaAutor => {
  const conAutor = datos.leyes.filter((l) => l.origen !== "Cámara de Diputados");
  const ley = deMazo(conAutor, `${semilla}|autor`, Math.floor(n / CADA_CUANTO_AUTOR));
  const r = azar(`${semilla}|opciones${n}`);
  const opcion = (l: Ley): OpcionAutor => {
    if (!l.autores.length) return { nombre: l.origen };
    const { nombre, persona } = l.autores[0];
    return { nombre, persona: persona === undefined ? undefined : datos.personas[persona] };
  };
  const buena = opcion(ley);
  const firmantes = new Set([buena.nombre, ...ley.autores.map((a) => a.nombre)]);
  const otras: OpcionAutor[] = [];
  for (const candidata of mezclar(conAutor, r).map(opcion)) {
    if (firmantes.has(candidata.nombre)) continue;
    firmantes.add(candidata.nombre);
    otras.push(candidata);
    if (otras.length === 2) break;
  }
  const opciones = mezclar([buena, ...otras], r);
  return { tipo: "autor", ley, opciones, correcta: opciones.indexOf(buena) };
};

export const pregunta = (datos: DatosVoto, semilla: string, n: number): Pregunta => {
  if (n % CADA_CUANTO_AUTOR === CADA_CUANTO_AUTOR - 1) return preguntaAutor(datos, semilla, n);
  const ley = deMazo(datos.leyes, semilla, n);
  const r = azar(`${semilla}|voto${n}`);
  // Primero se sortea la respuesta y después la persona: si no, casi siempre
  // convendría contestar "a favor".
  const grupos = [0, 1, 2].map((o) => ley.votos.filter((v) => opcionDe(v[2]) === o));
  const total = PESOS.reduce((suma, p, i) => suma + (grupos[i].length ? p : 0), 0);
  let tiro = r() * total;
  let correcta = 0;
  for (let i = 0; i < 3; i++) {
    if (!grupos[i].length) continue;
    correcta = i;
    tiro -= PESOS[i];
    if (tiro <= 0) break;
  }
  // Se favorece a quienes tienen una foto grande: suelen ser las caras conocidas.
  const conFoto = grupos[correcta].filter((v) => !datos.personas[v[0]].chica);
  const elegido = elegir(conFoto.length && r() < 0.65 ? conFoto : grupos[correcta], r);
  return {
    tipo: "voto",
    ley,
    persona: datos.personas[elegido[0]],
    lugar: elegido[0],
    partido: datos.partidos[elegido[1]],
    voto: elegido[2],
    correcta,
  };
};

export const contar = (votos: Ley["votos"]) => {
  const cuenta = [0, 0, 0];
  for (const v of votos) cuenta[opcionDe(v[2])]++;
  return cuenta as [aFavor: number, enContra: number, noVotaron: number];
};

/** Cómo votó el bloque de la persona, sin contarla. Es lo que muestra la pista. */
export const votoDelBloque = (p: PreguntaVoto) => {
  const partido = p.ley.votos.find((v) => v[0] === p.lugar)?.[1];
  return contar(p.ley.votos.filter((v) => v[1] === partido && v[0] !== p.lugar));
};

export const evaluar = (p: Pregunta, estado: Estado, [eleccion, ms, pista]: Respuesta): Resultado => {
  const acierto = eleccion === p.correcta;
  const conPista = p.tipo === "voto" && !!pista && estado.pistas > 0;
  return {
    acierto,
    puntos: acierto ? puntosPorAcierto(estado.racha, ms, conPista) : 0,
    sinRiesgo: p.tipo === "autor",
  };
};

export const responder = (
  datos: DatosVoto,
  semilla: string,
  modo: Modo,
  estado: Estado,
  respuesta: Respuesta
): { estado: Estado; resultado: Resultado } => {
  const p = pregunta(datos, semilla, estado.ronda);
  const resultado = evaluar(p, estado, respuesta);
  const conPista = p.tipo === "voto" && !!respuesta[2] && estado.pistas > 0;
  return { estado: avanzar(estado, modo, resultado, conPista), resultado };
};
