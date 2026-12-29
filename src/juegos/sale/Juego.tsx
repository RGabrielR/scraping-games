"use client";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { cantidad, mesLargo, numero, pesos } from "../comun/formato";
import { precargarMedida } from "../comun/navegador";
import { MODOS, type Modo } from "../comun/partida";
import { useConteo, usePartida } from "../comun/usePartida";
import { Cargando, Fin, Inicio, Marcador } from "../ui/Comunes";
import { cadena, depto, PRECIO_MAX, PRECIO_MIN, responder, type DatosSale, type Depto } from "./dominio";

const MODOS_SALE: { modo: Modo; detalle: string }[] = [
  { modo: "sale-duelo", detalle: "Dos departamentos: ¿el segundo sale más o menos? Tres vidas." },
  { modo: "sale-precio", detalle: "Mirá la foto y poné vos el precio. Cinco departamentos." },
  { modo: "sale-diario", detalle: "Cinco precios, los mismos para todo el mundo. Un solo intento." },
];
const PAUSA = 1700;

// Solo la ruta /im/ achica la foto: sin ella Airbnb manda la original, de varios MB.
const foto = (d: Depto, ancho: number) => `${d.img.replace(".com/", ".com/im/")}?im_w=${ancho}`;
const medidas = (d: Depto) => [480, 720, 960, 1200].map((ancho) => `${foto(d, ancho)} ${ancho}w`).join(", ");
const EN_DUELO = "(min-width: 900px) 50vw, 100vw";
const EN_PRECIO = "(min-width: 900px) 60vw, 100vw";
const Foto = ({ d, tam }: { d: Depto; tam: string }) => (
  <img className="foto" sizes={tam} srcSet={medidas(d)} src={foto(d, 720)} alt={`Departamento en ${d.barrio}`} />
);
const detalle = (d: Depto) =>
  [cantidad(d.personas, "persona", "personas"), d.dormitorios ? cantidad(d.dormitorios, "dormitorio", "dormitorios") : "Monoambiente", `${numero(d.banos) === String(d.banos) ? d.banos : String(d.banos).replace(".", ",")} ${d.banos === 1 ? "baño" : "baños"}`].join(", ");
const Aviso = ({ d }: { d: Depto }) => (
  <a className="aviso-link" href={`https://www.airbnb.com.ar/rooms/${d.id}`} target="_blank" rel="noopener noreferrer">Ver aviso y fotos</a>
);

const PrecioQueCorre = ({ valor }: { valor: number }) => {
  const [meta, setMeta] = useState(Math.round(valor / 3));
  useEffect(() => setMeta(valor), [valor]);
  return <>{pesos(useConteo(meta, 700))}</>;
};

const equivale = (d: Depto, datos: DatosSale) => {
  const ambientes = String(Math.min(3, d.dormitorios + 1)) as "1" | "2" | "3";
  const mes = datos.alquiler.ambientes[ambientes];
  const noches = Math.max(1, Math.round(mes / d.precio));
  return `${noches === 1 ? "Una noche acá cuesta" : `Unas ${noches} noches acá cuestan`} como un mes de alquiler promedio de ${ambientes === "1" ? "un ambiente" : `${ambientes} ambientes`} en la Ciudad: ${pesos(mes)}.`;
};

type Juego = ReturnType<typeof usePartida<DatosSale>>;

const Duelo = ({ juego, datos, semilla }: { juego: Juego; datos: DatosSale; semilla: string }) => {
  const { ronda, resultado, contestar, seguir } = juego;
  const estado = juego.estado!;
  const cartas = useMemo(() => cadena(datos, semilla, ronda + 4), [datos, semilla, ronda]);
  const sale = cartas[ronda + 1].precio > cartas[ronda].precio;

  useEffect(() => precargarMedida(medidas(cartas[ronda + 3]), EN_DUELO), [cartas, ronda]);
  useEffect(() => {
    if (!resultado) return;
    const espera = setTimeout(seguir, PAUSA);
    return () => clearTimeout(espera);
    // `seguir` cambia en cada render; alcanza con el resultado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultado]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.repeat || resultado) return;
      if (e.key === "ArrowUp") contestar(1);
      else if (e.key === "ArrowDown") contestar(0);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  return (
    <main className="duelo">
      {[ronda - 1, ronda, ronda + 1, ronda + 2].filter((n) => n >= 0).map((n) => {
        const d = cartas[n];
        const lugar = n - ronda;
        const activa = lugar === 1;
        return (
          <section key={n} className={`carta lugar${lugar}`} aria-hidden={lugar < 0 || lugar > 1} {...(lugar < 0 || lugar > 1 ? ({ inert: "" } as object) : {})}>
            <Foto d={d} tam={EN_DUELO} />
            <div className="carta-pie">
              <h2>{d.barrio}</h2>
              <p>{detalle(d)}</p>
              {lugar === 0 && <div className="cartel"><strong>{pesos(d.precio)}</strong><span>la noche</span></div>}
              {activa && resultado && (
                <div className={`cartel ${resultado.acierto ? "bien" : "mal"}`}><strong><PrecioQueCorre valor={d.precio} /></strong><span>la noche</span></div>
              )}
              {activa && !resultado && (
                <div className="mas-menos">
                  <button onClick={() => contestar(1)}>Sale más</button>
                  <button onClick={() => contestar(0)}>Sale menos</button>
                </div>
              )}
              {lugar === 0 && <Aviso d={d} />}
            </div>
          </section>
        );
      })}
      <div className={`versus ${resultado ? (resultado.acierto ? "bien" : "mal") : ""}`} aria-hidden="true">
        {resultado ? (resultado.acierto ? "✓" : "✕") : "vs"}
      </div>
      <p className="solo-lector" role="status">
        {resultado && `${resultado.acierto ? "Bien" : "No"}: sale ${sale ? "más" : "menos"}, ${pesos(cartas[ronda + 1].precio)}. Vidas: ${estado.vidas}.`}
      </p>
    </main>
  );
};

const PASOS = 400;
const aPrecio = (paso: number) => {
  const crudo = PRECIO_MIN * (PRECIO_MAX / PRECIO_MIN) ** (paso / PASOS);
  return Math.round(crudo / 1000) * 1000;
};
const aLugar = (precio: number) =>
  Math.min(100, Math.max(0, (Math.log(precio / PRECIO_MIN) / Math.log(PRECIO_MAX / PRECIO_MIN)) * 100));

const Precio = ({ juego, datos, semilla }: { juego: Juego; datos: DatosSale; semilla: string }) => {
  const { ronda, resultado, contestar, seguir } = juego;
  const estado = juego.estado!;
  const rondas = MODOS[juego.modo!].rondas!;
  const d = useMemo(() => depto(datos, semilla, ronda), [datos, semilla, ronda]);
  const [paso, setPaso] = useState(PASOS / 2);
  const dicho = aPrecio(paso);
  useEffect(() => {
    setPaso(PASOS / 2);
    if (ronda + 1 < rondas) precargarMedida(medidas(depto(datos, semilla, ronda + 1)), EN_PRECIO);
  }, [datos, semilla, ronda, rondas]);
  const diferencia = Math.round((dicho / d.precio - 1) * 100);

  return (
    <main key={ronda} className={`mesa precio ${resultado ? "revelada" : ""}`}>
      <section className="poster">
        <Foto d={d} tam={EN_PRECIO} />
        <div className="poster-pie">
          <h1>{d.barrio}</h1>
          <p>{detalle(d)}</p>
        </div>
      </section>
      <section className="panel">
        <p className="consigna">¿Cuánto sale la noche?</p>
        <p className="extras">Puntaje {String(d.puntaje).replace(".", ",")} en {cantidad(d.resenas, "reseña", "reseñas")}{d.extras.length > 0 && <>. {d.extras.join(", ")}</>}</p>
        <div className={`cartel grande ${resultado ? (resultado.acierto ? "bien" : "mal") : ""}`} aria-live="polite">
          <strong>{resultado ? <PrecioQueCorre valor={d.precio} /> : pesos(dicho)}</strong>
          <span>{resultado ? "sale la noche" : "la noche"}</span>
        </div>
        {resultado ? (
          <>
            <div className="regla" aria-hidden="true" style={{ "--vos": `${aLugar(dicho)}%`, "--real": `${aLugar(d.precio)}%` } as CSSProperties}>
              <i className="tuyo">Vos</i><i className="real">Real</i>
            </div>
            <p className={`veredicto ${resultado.acierto ? "bien" : "mal"}`} role="status">
              <strong>+{numero(resultado.puntos)}</strong>{" "}
              {Math.abs(diferencia) <= 3 ? "¡Clavado!" : `Dijiste ${pesos(dicho)}, un ${Math.abs(diferencia)}% ${diferencia > 0 ? "de más" : "de menos"}.`}
            </p>
            <p className="nota">{equivale(d, datos)}</p>
            <p className="enlaces"><Aviso d={d} /></p>
            <div className="fijo"><button className="boton grande" autoFocus onClick={seguir}>{estado.termino ? "Ver mi resultado" : "Siguiente"}</button></div>
          </>
        ) : (
          <div className="fijo">
            <div className="deslizar">
              <button className="redondo" aria-label="Bajar" onClick={() => setPaso(Math.max(0, paso - 3))}>−</button>
              <input
                type="range" min={0} max={PASOS} value={paso} aria-label="Precio por noche" aria-valuetext={pesos(dicho)}
                style={{ "--lleno": `${(paso / PASOS) * 100}%` } as CSSProperties} onChange={(e) => setPaso(Number(e.target.value))}
              />
              <button className="redondo" aria-label="Subir" onClick={() => setPaso(Math.min(PASOS, paso + 3))}>+</button>
            </div>
            <button className="boton grande" onClick={() => contestar(dicho)}>Ese es mi precio</button>
          </div>
        )}
      </section>
    </main>
  );
};

export default function JuegoSale() {
  const juego = usePartida<DatosSale>("/datos/deptos.json", responder);
  const { datos, fase, modo, partida, estado } = juego;
  if (fase === "jugando" && datos && partida && estado && modo) {
    const Modalidad = modo === "sale-duelo" ? Duelo : Precio;
    return (
      <div className="juego" data-juego="sale">
        <Marcador estado={estado} modo={modo} resultado={juego.resultado} salir={juego.salir} />
        <Modalidad key={partida.semilla + (partida.ficha ?? "")} juego={juego} datos={datos} semilla={partida.semilla} />
      </div>
    );
  }
  return (
    <div className="juego" data-juego="sale">
      <link rel="preconnect" href="https://a0.muscache.com" />
      <Cargando fallo={juego.fallo} cargar={juego.cargar} />
      {fase === "fin" && estado ? (
        <Fin juego={juego} titulo="¿Cuánto sale?" ruta="/cuanto-sale/" comentario={estado.aciertos / juego.marcas.length >= 0.6 ? "Tenés ojo para los precios." : "Los precios de la Ciudad confunden a cualquiera."} />
      ) : (
        <Inicio
          titulo="¿Cuánto sale?"
          bajada="Departamentos reales de Buenos Aires. Adiviná cuánto cuesta pasar una noche."
          ruta="/cuanto-sale/"
          modos={MODOS_SALE}
          preparando={juego.preparando}
          listo={!!datos}
          empezar={juego.empezar}
          otro={{ ruta: "/como-voto/", nombre: "¿Cómo votó?" }}
          pie={
            <>
              Precios de Airbnb relevados en {datos ? mesLargo(datos.relevado) : "2026"} por <a href="https://insideairbnb.com" target="_blank" rel="noopener noreferrer">Inside Airbnb</a> (<a href="https://creativecommons.org/licenses/by/4.0/deed.es" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, seleccionados y redondeados). Alquiler promedio: Gobierno de la Ciudad. Las fotos son de cada anfitrión.
            </>
          }
        />
      )}
    </div>
  );
}
