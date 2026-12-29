"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { numero } from "../comun/formato";
import { escribir, jugadoHoy, leer, leerRanking, mandarPuntaje, type Jugado, type Puesto } from "../comun/navegador";
import { limpiarNombre, MODOS, multiplicador, NOMBRE_VALIDO, type Estado, type Modo, type Resultado } from "../comun/partida";
import { cambiarSonido, conSonido } from "../comun/sonido";
import { useConteo, type usePartida } from "../comun/usePartida";

export const Marcador = ({ estado, modo, resultado, salir }: { estado: Estado; modo: Modo; resultado: Resultado | null; salir: () => void }) => {
  const puntos = useConteo(estado.puntos);
  const [sonido, setSonido] = useState(true);
  useEffect(() => setSonido(conSonido()), []);
  const { rondas, vidas } = MODOS[modo];
  const x = multiplicador(estado.racha);
  return (
    <header className="marcador">
      <button className="redondo" onClick={salir} aria-label="Salir de la partida">✕</button>
      <div className="marcador-puntos">
        <strong>{numero(puntos)}</strong>
        {resultado && resultado.puntos > 0 && (
          <span key={estado.ronda} className="suma" aria-hidden="true">+{numero(resultado.puntos)}</span>
        )}
      </div>
      {estado.racha >= 2 && (
        <span key={estado.racha} className="racha">
          {estado.racha} seguidas{x > 1 && <b>×{x}</b>}
        </span>
      )}
      <div className="marcador-fin">
        {vidas !== null && (
          <span className="vidas" role="img" aria-label={`Vidas: ${estado.vidas}`}>
            {Array.from({ length: vidas }, (_, i) => (
              <i key={i} className={i < (estado.vidas ?? 0) ? "" : "perdida"} />
            ))}
          </span>
        )}
        {rondas !== null && <span className="ronda">{Math.min(rondas, estado.ronda + (resultado ? 0 : 1))} de {rondas}</span>}
        <button
          className="redondo"
          aria-pressed={sonido}
          aria-label="Sonido"
          onClick={() => {
            cambiarSonido(!sonido);
            setSonido(!sonido);
          }}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
            {sonido ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
          </svg>
        </button>
      </div>
    </header>
  );
};

export const Ranking = ({ modo, puestos, mio }: { modo: Modo; puestos?: Puesto[] | null; mio?: { nombre: string; puntos: number } }) => {
  const [propios, setPropios] = useState<Puesto[] | null | undefined>(puestos);
  useEffect(() => {
    let vigente = true;
    setPropios(undefined);
    leerRanking(modo).then((p) => vigente && setPropios(p), () => vigente && setPropios(null));
    return () => {
      vigente = false;
    };
  }, [modo, mio?.nombre, mio?.puntos]);
  if (propios === undefined) return <p className="nota">Cargando el ranking…</p>;
  if (propios === null) return <p className="nota">El ranking no está disponible ahora. Podés jugar igual.</p>;
  if (!propios.length) return <p className="nota">Todavía no hay puntajes. El primero puede ser el tuyo.</p>;
  return (
    <ol className="ranking">
      {propios.slice(0, 10).map((p, i) => (
        <li key={i} className={mio && p.nombre === mio.nombre && p.puntos === mio.puntos ? "mio" : undefined}>
          <span>{i + 1}</span>
          <span>{p.nombre}</span>
          <strong>{numero(p.puntos)}</strong>
        </li>
      ))}
    </ol>
  );
};

const Compartir = ({ titulo, jugado, ruta }: { titulo: string; jugado: Jugado; ruta: string }) => {
  const [copiado, setCopiado] = useState(false);
  const texto = () => {
    const [, mes, dia] = jugado.fecha.split("-");
    const cuadros = jugado.marcas.map((m) => (m ? "🟩" : "🟥")).join("");
    return `${titulo} ${dia}/${mes}: ${numero(jugado.puntos)} puntos\n${cuadros}\n${location.origin}${ruta}`;
  };
  return (
    <button
      className="boton suave"
      onClick={async () => {
        try {
          if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text: texto() });
          else {
            await navigator.clipboard.writeText(texto());
            setCopiado(true);
          }
        } catch {
          // Se cerró el menú de compartir.
        }
      }}
    >
      {copiado ? "Resultado copiado" : "Compartir resultado"}
    </button>
  );
};

export const Marcas = ({ marcas }: { marcas: boolean[] }) => (
  <div className="marcas" role="img" aria-label={`${marcas.filter(Boolean).length} aciertos de ${marcas.length}`}>
    {marcas.map((m, i) => <i key={i} className={m ? "bien" : "mal"} style={{ animationDelay: `${i * 40}ms` }} />)}
  </div>
);

export const Inicio = ({
  titulo, bajada, ruta, modos, preparando, listo, empezar, otro, pie,
}: {
  titulo: string;
  bajada: string;
  ruta: string;
  modos: { modo: Modo; detalle: string }[];
  preparando: boolean;
  listo: boolean;
  empezar: (m: Modo) => void;
  otro: { ruta: string; nombre: string };
  pie: ReactNode;
}) => {
  const [jugados, setJugados] = useState<Partial<Record<Modo, Jugado | null>>>({});
  const [records, setRecords] = useState<Partial<Record<Modo, number>>>({});
  const [tabla, setTabla] = useState<Modo>(modos[0].modo);
  useEffect(() => {
    setJugados(Object.fromEntries(modos.map(({ modo }) => [modo, MODOS[modo].diario ? jugadoHoy(modo) : null])));
    setRecords(Object.fromEntries(modos.map(({ modo }) => [modo, leer(`record:${modo}`, 0)])));
  }, [modos]);
  return (
    <main className="inicio">
      <div className="inicio-texto">
        <h1>{titulo}</h1>
        <p className="bajada">{bajada}</p>
        <div className="modos">
          {modos.map(({ modo, detalle }, i) => {
            const jugado = jugados[modo];
            if (jugado) {
              return (
                <div key={modo} className="modo hecho">
                  <strong>{MODOS[modo].nombre}</strong>
                  <span>Hoy hiciste {numero(jugado.puntos)} puntos. Mañana hay otro.</span>
                  <Marcas marcas={jugado.marcas} />
                  <Compartir titulo={titulo} jugado={jugado} ruta={ruta} />
                </div>
              );
            }
            return (
              <button key={modo} className={`modo ${i === 0 ? "principal" : ""}`} disabled={!listo || preparando} onClick={() => empezar(modo)}>
                <strong>{MODOS[modo].nombre}</strong>
                <span>{detalle}</span>
                {!!records[modo] && <em>Tu récord: {numero(records[modo]!)}</em>}
              </button>
            );
          })}
        </div>
        <p className="nota">{pie}</p>
        <nav className="enlaces">
          <Link href={otro.ruta}>Jugar a {otro.nombre}</Link>
          <Link href="/">Inicio</Link>
        </nav>
      </div>
      <section className="tabla" aria-label="Ranking">
        <h2>Mejores puntajes</h2>
        <div className="solapas">
          {modos.map(({ modo }) => (
            <button key={modo} aria-pressed={tabla === modo} onClick={() => setTabla(modo)}>{MODOS[modo].nombre}</button>
          ))}
        </div>
        <Ranking modo={tabla} />
      </section>
    </main>
  );
};

type P = ReturnType<typeof usePartida<never>>;
export const Fin = ({
  juego, titulo, ruta, comentario,
}: {
  juego: Pick<P, "estado" | "modo" | "partida" | "respuestas" | "marcas" | "record" | "empezar" | "salir" | "preparando">;
  titulo: string;
  ruta: string;
  comentario: string;
}) => {
  const { marcas, record, respuestas } = juego;
  const estado = juego.estado!;
  const modo = juego.modo!;
  const partida = juego.partida!;
  const [corrido, setCorrido] = useState(0);
  useEffect(() => setCorrido(estado.puntos), [estado.puntos]);
  const puntos = useConteo(corrido, 1100);
  const [nombre, setNombre] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [mandando, setMandando] = useState(false);
  const [mio, setMio] = useState<{ nombre: string; puntos: number }>();
  useEffect(() => setNombre(leer("nombre", "")), []);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    const limpio = limpiarNombre(nombre);
    if (!NOMBRE_VALIDO.test(limpio)) return setAviso("Usá entre 2 y 16 letras o números.");
    if (!partida.ficha) return setAviso("No había conexión con el ranking al empezar. Tu récord quedó en este navegador.");
    setMandando(true);
    try {
      const { puesto } = await mandarPuntaje(partida.ficha, limpio, respuestas);
      escribir("nombre", limpio);
      setMio({ nombre: limpio, puntos: estado.puntos });
      setAviso(puesto ? `Quedaste en el puesto ${puesto}.` : "Esta vez no entró entre los 100 mejores.");
    } catch (error) {
      setAviso(error instanceof Error ? `${error.message}.` : "No se pudo guardar.");
    } finally {
      setMandando(false);
    }
  };

  return (
    <main className="inicio fin">
      <div className="inicio-texto">
        <h1 className="total"><span className="solo-lector">{estado.puntos} puntos</span><span aria-hidden="true">{numero(puntos)}</span></h1>
        <p className="bajada">
          {record.nuevo ? (record.previo ? `Nuevo récord: superaste tus ${numero(record.previo)}. ` : "Tu primer récord. ") : `Tu récord es ${numero(record.previo)}. `}
          {comentario}
        </p>
        <Marcas marcas={marcas} />
        <p className="nota">{estado.aciertos} de {marcas.length} aciertos, mejor racha de {estado.mejorRacha}</p>
        {estado.puntos > 0 && !mio && (
          <form className="guardar" onSubmit={guardar}>
            <label htmlFor="nombre">Guardar en el ranking como</label>
            <div>
              <input id="nombre" value={nombre} maxLength={16} autoComplete="nickname" placeholder="Tu nombre" onChange={(e) => setNombre(e.target.value)} />
              <button className="boton" disabled={mandando}>{mandando ? "Guardando…" : "Guardar"}</button>
            </div>
          </form>
        )}
        {aviso && <p className="aviso" role="status">{aviso}</p>}
        <div className="acciones">
          {!MODOS[modo].diario && (
            <button className="boton grande" disabled={juego.preparando} onClick={() => juego.empezar(modo)}>Jugar otra vez</button>
          )}
          {MODOS[modo].diario && <Compartir titulo={titulo} ruta={ruta} jugado={{ fecha: partida.fecha, puntos: estado.puntos, marcas }} />}
          <button className="boton suave" onClick={juego.salir}>Otros modos</button>
        </div>
      </div>
      <section className="tabla" aria-label="Ranking">
        <h2>{MODOS[modo].nombre}</h2>
        <Ranking modo={modo} mio={mio} />
      </section>
    </main>
  );
};

export const Cargando = ({ fallo, cargar }: { fallo: boolean; cargar: () => void }) =>
  fallo ? (
    <div className="aviso-carga" role="alert">
      No se pudieron cargar los datos del juego. <button className="boton suave" onClick={cargar}>Reintentar</button>
    </div>
  ) : null;
