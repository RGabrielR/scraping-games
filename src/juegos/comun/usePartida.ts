"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { escribir, jugadoHoy, leer, nuevaPartida, type Partida } from "./navegador";
import { estadoInicial, MODOS, type Estado, type Modo, type Respuesta, type Resultado } from "./partida";
import { sonar } from "./sonido";

export type Fase = "inicio" | "jugando" | "fin";
type Responder<D> = (datos: D, semilla: string, modo: Modo, estado: Estado, r: Respuesta) => { estado: Estado; resultado: Resultado };

export const usePartida = <D>(archivo: string, responder: Responder<D>) => {
  const [datos, setDatos] = useState<D | null>(null);
  const [fallo, setFallo] = useState(false);
  const [fase, setFase] = useState<Fase>("inicio");
  const [modo, setModo] = useState<Modo | null>(null);
  const [partida, setPartida] = useState<Partida | null>(null);
  const [estado, setEstado] = useState<Estado | null>(null);
  const [ronda, setRonda] = useState(0);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [respuestas, setRespuestas] = useState<Respuesta[]>([]);
  const [marcas, setMarcas] = useState<boolean[]>([]);
  const [record, setRecord] = useState({ previo: 0, nuevo: false });
  const [preparando, setPreparando] = useState(false);
  const desde = useRef(0);

  const cargar = useCallback(() => {
    setFallo(false);
    fetch(archivo)
      .then((r) => (r.ok ? (r.json() as Promise<D>) : Promise.reject(new Error(String(r.status)))))
      .then(setDatos)
      .catch(() => setFallo(true));
  }, [archivo]);
  useEffect(cargar, [cargar]);

  const empezar = async (elegido: Modo) => {
    if (preparando || (MODOS[elegido].diario && jugadoHoy(elegido))) return;
    setPreparando(true);
    const nueva = await nuevaPartida(elegido);
    setPreparando(false);
    setModo(elegido);
    setPartida(nueva);
    setEstado(estadoInicial(elegido));
    setRonda(0);
    setResultado(null);
    setRespuestas([]);
    setMarcas([]);
    setFase("jugando");
    desde.current = performance.now();
    window.scrollTo(0, 0);
  };

  const contestar = (eleccion: number, pista = false) => {
    if (!datos || !partida || !modo || !estado || resultado) return;
    const ms = Math.max(250, Math.round(performance.now() - desde.current));
    const respuesta: Respuesta = pista ? [eleccion, ms, 1] : [eleccion, ms];
    const paso = responder(datos, partida.semilla, modo, estado, respuesta);
    const nuevasMarcas = [...marcas, paso.resultado.acierto];
    setEstado(paso.estado);
    setResultado(paso.resultado);
    setRespuestas([...respuestas, respuesta]);
    setMarcas(nuevasMarcas);
    sonar(paso.resultado.acierto ? "acierto" : "error", paso.estado.racha);
    if (!paso.resultado.acierto) navigator.vibrate?.(80);
    if (paso.estado.termino) {
      const previo = leer(`record:${modo}`, 0);
      setRecord({ previo, nuevo: paso.estado.puntos > previo });
      if (paso.estado.puntos > previo) escribir(`record:${modo}`, paso.estado.puntos);
      if (MODOS[modo].diario) {
        escribir(`diario:${modo}`, { fecha: partida.fecha, puntos: paso.estado.puntos, marcas: nuevasMarcas });
      }
    }
  };

  const seguir = () => {
    if (!estado || !resultado) return;
    window.scrollTo({ top: 0 });
    if (estado.termino) {
      setFase("fin");
      sonar("fin");
      return;
    }
    setResultado(null);
    setRonda(estado.ronda);
    desde.current = performance.now();
  };

  const salir = () => setFase("inicio");
  return { datos, fallo, cargar, fase, modo, partida, estado, ronda, resultado, respuestas, marcas, record, preparando, empezar, contestar, seguir, salir };
};

/** Número que corre hasta su valor. */
export const useConteo = (valor: number, dura = 600) => {
  const [visto, setVisto] = useState(valor);
  const actual = useRef(valor);
  useEffect(() => {
    const inicial = actual.current;
    if (inicial === valor) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.hidden) {
      actual.current = valor;
      setVisto(valor);
      return;
    }
    const t0 = performance.now();
    let cuadro = requestAnimationFrame(function paso(t) {
      const p = Math.min(1, Math.max(0, (t - t0) / dura));
      actual.current = Math.round(inicial + (valor - inicial) * (1 - (1 - p) ** 3));
      setVisto(actual.current);
      if (p < 1) cuadro = requestAnimationFrame(paso);
    });
    return () => cancelAnimationFrame(cuadro);
  }, [valor, dura]);
  return visto;
};
