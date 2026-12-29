"use client";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { cantidad, fechaLarga } from "../comun/formato";
import { precargar } from "../comun/navegador";
import { TIEMPO_BONUS, type Modo } from "../comun/partida";
import { usePartida } from "../comun/usePartida";
import { Cargando, Fin, Inicio, Marcador } from "../ui/Comunes";
import { Escudo, MapaDelVoto, Ubicacion } from "./Mapa";
import {
  contar, opcionDe, pregunta, responder, votoDelBloque,
  type DatosVoto, type Ley, type Persona, type Pregunta, type PreguntaVoto, type Voto,
} from "./dominio";

const MODOS_VOTO: { modo: Modo; detalle: string }[] = [
  { modo: "voto-libre", detalle: "Tres vidas. Cada tres aciertos seguidos, los puntos se multiplican." },
  { modo: "voto-diario", detalle: "Diez votos, los mismos para todo el mundo. Un solo intento." },
];
const OPCIONES = ["A favor", "En contra", "No votó"];
const SELLOS: Record<Voto, string> = { S: "A favor", N: "En contra", B: "Se abstuvo", A: "Ausente" };
const FRASES: Record<Voto, string> = {
  S: "votó a favor",
  N: "votó en contra",
  B: "se abstuvo",
  A: "no estuvo en la votación",
};

const fotoGrande = (p: Persona) => (p.big ? p.img?.replace("/500px-", "/960px-") : p.img);

const Foto = ({ persona }: { persona: Persona }) => {
  const [rota, setRota] = useState(false);
  const iniciales = persona.nombre.split(" ").filter((_, i, l) => i === 0 || i === l.length - 1).map((p) => p[0]).join("");
  if (!persona.img || rota) return <div className="foto-vacia" aria-hidden="true">{iniciales}</div>;
  return (
    <>
      <img className={persona.chica ? "foto-fondo" : "foto-fondo solo-baja"} src={persona.img} alt="" aria-hidden="true" />
      <img
        className={persona.chica ? "foto chica" : "foto"}
        src={persona.img}
        srcSet={persona.big ? `${persona.img} 500w, ${fotoGrande(persona)} 960w` : undefined}
        sizes="(min-width: 900px) 460px, 100vw"
        alt={`Foto de ${persona.nombre}`}
        onError={() => setRota(true)}
      />
    </>
  );
};

/** Las 72 bancas, a favor a la izquierda y en contra a la derecha. */
const Hemiciclo = ({ ley, destacada }: { ley: Ley; destacada?: number }) => {
  const bancas = useMemo(() => {
    const filas = [12, 16, 20, 24];
    const puntos = filas
      .flatMap((cuantas, f) =>
        Array.from({ length: cuantas }, (_, i) => {
          const angulo = Math.PI * (1 - i / (cuantas - 1));
          const radio = 52 + f * 17;
          return { angulo, x: 110 + radio * Math.cos(angulo), y: 108 - radio * Math.sin(angulo) };
        })
      )
      .sort((a, b) => b.angulo - a.angulo);
    const orden = [0, 2, 1];
    const votos = [...ley.votos].sort((a, b) => orden.indexOf(opcionDe(a[2])) - orden.indexOf(opcionDe(b[2])));
    return votos.map((v, i) => ({ ...puntos[i], opcion: opcionDe(v[2]), es: v[0] === destacada }));
  }, [ley, destacada]);
  const [si, no, resto] = contar(ley.votos);
  return (
    <figure className="hemiciclo">
      <svg viewBox="0 0 220 116" role="img" aria-label={`${si} a favor, ${no} en contra, ${resto} no votaron`}>
        {bancas.map((b, i) => (
          <circle key={i} cx={b.x} cy={b.y} r={b.es ? 7.5 : 5.4} className={`banca v${b.opcion} ${b.es ? "es" : ""}`} style={{ animationDelay: `${i * 7}ms` }} />
        ))}
      </svg>
      <figcaption>
        <span className="v0"><b>{si}</b> a favor</span>
        <span className="v2"><b>{resto}</b> no votaron</span>
        <span className="v1"><b>{no}</b> en contra</span>
      </figcaption>
    </figure>
  );
};

const quienPresento = (ley: Ley) => {
  if (!ley.autores.length) return ley.origen === "Poder Ejecutivo" ? "El Poder Ejecutivo" : "Cámara de Diputados";
  const nombres = ley.autores.map((a) => a.nombre);
  return nombres.length > 3 ? `${nombres.slice(0, 3).join(", ")} y más` : nombres.join(", ").replace(/, ([^,]*)$/, " y $1");
};

const Ficha = ({ p, datos }: { p: Pregunta; datos: DatosVoto }) => {
  const { ley } = p;
  const conFoto = ley.autores.filter((a) => a.persona !== undefined && datos.personas[a.persona].img).slice(0, 3);
  return (
    <>
      <Hemiciclo ley={ley} destacada={p.tipo === "voto" ? p.lugar : undefined} />
      <MapaDelVoto ley={ley} datos={datos} destacada={p.tipo === "voto" ? p.lugar : ley.autores.find((a) => a.persona !== undefined)?.persona} />
      <dl className="datos-ley">
        <div>
          <dt>{ley.autores.length > 1 ? "Lo presentaron" : ley.origen === "Cámara de Diputados" ? "Empezó en" : "Lo presentó"}</dt>
          <dd className="autores">
            {conFoto.length > 0 && (
              <span className="caritas" aria-hidden="true">
                {conFoto.map((a) => <img key={a.nombre} src={datos.personas[a.persona!].img} alt="" />)}
              </span>
            )}
            {quienPresento(ley)}
          </dd>
        </div>
        <div><dt>Qué pasó</dt><dd>{ley.resultado}</dd></div>
        <div><dt>Se votó</dt><dd>{fechaLarga(ley.fecha)}</dd></div>
      </dl>
      <p className="enlaces">
        <a href={`https://www.senado.gob.ar/votaciones/detalleActa/${ley.id}`} target="_blank" rel="noopener noreferrer">Acta oficial</a>
        {ley.expediente && (
          <a href={`https://www.senado.gob.ar/parlamentario/comisiones/verExp/${ley.expediente}`} target="_blank" rel="noopener noreferrer">Expediente</a>
        )}
        {p.tipo === "voto" && p.persona.wiki && (
          <a href={p.persona.wiki} target="_blank" rel="noopener noreferrer">Foto: Wikipedia</a>
        )}
      </p>
    </>
  );
};

const Veredicto = ({ p, acierto }: { p: Pregunta; acierto: boolean }) => (
  <p className={`veredicto ${acierto ? "bien" : "mal"}`} role="status">
    <strong>{acierto ? "¡Bien!" : "No."}</strong>{" "}
    {p.tipo === "voto" ? `${p.persona.nombre} ${FRASES[p.voto]}.` : `${acierto ? "Lo presentó" : "Fue"} ${p.opciones[p.correcta].nombre.replace(/^Poder/, "el Poder")}.`}
  </p>
);

const Pista = ({ p, quedan, usada, usar }: { p: PreguntaVoto; quedan: number; usada: boolean; usar: () => void }) => {
  if (usada) {
    if (p.partido === "Sin especificar") return <p className="pista abierta">El acta no dice a qué bloque pertenece.</p>;
    const [si, no, resto] = votoDelBloque(p);
    if (!(si + no + resto)) return <p className="pista abierta">Es la única banca de su bloque.</p>;
    return <p className="pista abierta">El resto de su bloque: {si} a favor, {no} en contra, {resto} sin votar.</p>;
  }
  if (!quedan) return <p className="pista abierta">Ya usaste tus pistas.</p>;
  return (
    <button className="pista" onClick={usar}>
      Ver cómo votó su bloque <span>vale la mitad, {cantidad(quedan, "pista", "pistas")}</span>
    </button>
  );
};

export default function JuegoVoto() {
  const juego = usePartida<DatosVoto>("/datos/votos.json", responder);
  const { datos, fase, modo, partida, estado, ronda, resultado, contestar, seguir } = juego;
  const [pista, setPista] = useState(false);
  const [elegida, setElegida] = useState<number | null>(null);
  const jugando = fase === "jugando" && datos && partida && estado && modo;
  const p = useMemo(() => (jugando ? pregunta(datos, partida.semilla, ronda) : null), [jugando, datos, partida, ronda]);

  useEffect(() => {
    setPista(false);
    setElegida(null);
    if (!datos || !partida) return;
    for (const n of [ronda + 1, ronda + 2]) {
      const q = pregunta(datos, partida.semilla, n);
      if (q.tipo === "voto") precargar(q.persona.img);
      else precargar(...q.opciones.map((o) => o.persona?.img));
    }
  }, [datos, partida, ronda]);

  const elegir = (i: number) => {
    if (resultado) return;
    setElegida(i);
    contestar(i, pista);
  };

  useEffect(() => {
    if (!jugando) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!resultado && ["1", "2", "3"].includes(e.key)) elegir(Number(e.key) - 1);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  if (jugando && p) {
    const { ley } = p;
    return (
      <div className="juego" data-juego="voto">
        <Marcador estado={estado} modo={modo} resultado={resultado} salir={juego.salir} />
        <main key={`${partida.semilla}${ronda}`} className={`mesa ${resultado ? "revelada" : ""}`}>
          {p.tipo === "voto" ? (
            <section className="poster">
              <Foto persona={p.persona} />
              <div className="poster-pie">
                <div>
                  <h1>{p.persona.nombre}</h1>
                  <p><span className="cargo">{p.persona.cargo}</span> por {p.persona.provincia}</p>
                  <p className="bloque"><Escudo partido={p.partido} /> {p.partido === "Sin especificar" ? "Bloque sin especificar" : p.partido}</p>
                  {p.persona.diputado && <p className="antes">También pasó por Diputados</p>}
                </div>
                <Ubicacion provincia={p.persona.provincia} />
              </div>
              {resultado && <span className={`sello v${p.correcta}`} aria-hidden="true">{SELLOS[p.voto]}</span>}
            </section>
          ) : (
            <section className="opciones-autor" aria-label="Opciones">
              {p.opciones.map((o, i) => (
                <button
                  key={o.nombre}
                  disabled={!!resultado}
                  className={resultado ? (i === p.correcta ? "bien" : i === elegida ? "mal" : "apagada") : ""}
                  onClick={() => elegir(i)}
                >
                  <span className="retrato">{o.persona ? <Foto persona={o.persona} /> : <span className="foto-vacia">{o.nombre === "Poder Ejecutivo" ? "PEN" : o.nombre.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>}</span>
                  <strong>{o.nombre}{o.persona && <small>{o.persona.cargo} por {o.persona.provincia}</small>}</strong>
                </button>
              ))}
            </section>
          )}

          <section className="panel">
            {!resultado && (
              <div className="tiempo" aria-hidden="true"><i style={{ "--dura": `${TIEMPO_BONUS}ms` } as CSSProperties} /></div>
            )}
            {resultado && <Veredicto p={p} acierto={resultado.acierto} />}
            <div className="ley">
              {!resultado && <p className="consigna">{p.tipo === "voto" ? "¿Cómo votó?" : "Ronda extra: ¿quién lo presentó?"}</p>}
              <h2>{ley.titulo}</h2>
              <p>{ley.resumen}</p>
              {ley.aclaracion && p.tipo === "voto" && <p className="aclaracion">{ley.aclaracion}</p>}
            </div>
            {resultado ? (
              <>
                <Ficha p={p} datos={datos} />
                <div className="fijo">
                  <button className="boton grande" autoFocus onClick={seguir}>{estado.termino ? "Ver mi resultado" : "Siguiente"}</button>
                </div>
              </>
            ) : p.tipo === "voto" ? (
              <div className="fijo">
                <Pista p={p} quedan={estado.pistas} usada={pista} usar={() => setPista(true)} />
                <div className="votar">
                  {OPCIONES.map((o, i) => (
                    <button key={o} className={`v${i}`} onClick={() => elegir(i)}>
                      {o}{i === 2 && <small>abstención o ausencia</small>}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="nota">Suma puntos y no saca vidas.</p>
            )}
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="juego" data-juego="voto">
      <Cargando fallo={juego.fallo} cargar={juego.cargar} />
      {fase === "fin" && estado ? (
        <Fin juego={juego} titulo="¿Cómo votó?" ruta="/como-voto/" comentario={estado.aciertos / juego.marcas.length >= 0.7 ? "Seguís de cerca el Senado." : "Las actas están para sorprender."} />
      ) : (
        <Inicio
          titulo="¿Cómo votó?"
          bajada="Te mostramos a alguien del Senado y una ley. Vos decís qué votó."
          ruta="/como-voto/"
          modos={MODOS_VOTO}
          preparando={juego.preparando}
          listo={!!datos}
          empezar={juego.empezar}
          otro={{ ruta: "/cuanto-sale/", nombre: "¿Cuánto sale?" }}
          pie={<>Votaciones de 2024 a 2026, tomadas de las <a href="https://www.senado.gob.ar/votaciones/actas" target="_blank" rel="noopener noreferrer">actas oficiales del Senado</a>. Fotos de Wikipedia y del Senado, escudos de Wikimedia Commons y mapa del Instituto Geográfico Nacional.</>}
        />
      )}
    </div>
  );
}
