"use client";
import { useMemo, useState } from "react";
import provincias from "@/data/provincias.json";
import { contar, opcionDe, type DatosVoto, type Ley, type Voto } from "./dominio";

const FORMAS = Object.entries(provincias);
const CIUDAD = "Ciudad de Buenos Aires";
// La Ciudad no se llega a ver a esta escala: se marca con un círculo al costado.
const MARCA = { desde: [208, 247], x: 262, y: 236 };

// Solo los que tienen un logo de uso libre que es de ese mismo espacio.
const ESCUDOS: Record<string, string> = {
  Justicialista: "pj.svg",
  "La Libertad Avanza": "lla.svg",
  UCR: "ucr.svg",
  "Frente PRO": "pro.png",
  "Unidad Ciudadana": "uc.svg",
  "Frente Cívico Por Santiago": "fcs.png",
  "Juntos Somos Río Negro": "jsrn.svg",
};

export const Escudo = ({ partido }: { partido: string }) => {
  if (ESCUDOS[partido]) return <span className="escudo"><img src={`/escudos/${ESCUDOS[partido]}`} alt="" /></span>;
  if (partido === "Sin especificar") return null;
  const letras = partido.split(" ").filter((p) => !/^(por|los|la|y|el|de)$/i.test(p)).map((p) => p[0]).join("").slice(0, 3);
  return <span className="escudo letras" aria-hidden="true">{letras}</span>;
};

export const Ubicacion = ({ provincia }: { provincia: string }) => (
  <svg className="ubicacion" viewBox="0 0 300 636" aria-hidden="true">
    {FORMAS.map(([nombre, d]) => <path key={nombre} d={d} className={nombre === provincia ? "aca" : ""} />)}
    {provincia === CIUDAD && <circle className="aca" cx={MARCA.desde[0]} cy={MARCA.desde[1]} r="15" strokeWidth="5" />}
  </svg>
);

const DICE: Record<Voto, string> = { S: "A favor", N: "En contra", B: "Se abstuvo", A: "Ausente" };

/** Cómo votó cada provincia. Se elige tocando el mapa o desde la lista. */
export const MapaDelVoto = ({ ley, datos, destacada }: { ley: Ley; datos: DatosVoto; destacada?: number }) => {
  const [elegida, setElegida] = useState(destacada === undefined ? "Buenos Aires" : datos.personas[destacada].provincia);
  const votos = useMemo(() => {
    const grupos: Record<string, Ley["votos"]> = {};
    for (const v of ley.votos) (grupos[datos.personas[v[0]].provincia] ??= []).push(v);
    return grupos;
  }, [ley, datos]);
  const clase = (provincia: string) => {
    const cuenta = contar(votos[provincia] ?? []);
    const mayor = Math.max(...cuenta);
    const empate = cuenta.filter((c) => c === mayor).length > 1;
    return `v${empate ? 2 : cuenta.indexOf(mayor)} ${mayor < (votos[provincia]?.length ?? 0) ? "dividida" : ""}`;
  };
  // La elegida va al final para que su borde no quede tapado.
  const orden = [...FORMAS].sort((a, b) => Number(a[0] === elegida) - Number(b[0] === elegida));

  return (
    <section className="mapa-voto" aria-label="Cómo votó cada provincia">
      <svg viewBox="0 0 300 636" aria-hidden="true">
        {orden.map(([nombre, d]) => (
          <g key={nombre} className={nombre === elegida ? "elegida" : ""} onClick={() => setElegida(nombre)}>
            <title>{nombre}</title>
            <path d={d} className={clase(nombre)} />
            {nombre === CIUDAD && (
              <>
                <line x1={MARCA.desde[0]} y1={MARCA.desde[1]} x2={MARCA.x} y2={MARCA.y} />
                <circle cx={MARCA.x} cy={MARCA.y} r="17" className={clase(nombre)} />
              </>
            )}
          </g>
        ))}
      </svg>
      <div className="mapa-lado">
        <label>
          Cómo votó cada provincia
          <select value={elegida} onChange={(e) => setElegida(e.target.value)}>
            {FORMAS.map(([nombre]) => nombre).sort((a, b) => a.localeCompare(b, "es")).map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <ul aria-live="polite">
          {(votos[elegida] ?? []).map(([quien, partido, voto]) => (
            <li key={quien} className={`v${opcionDe(voto)}`}>
              <img src={datos.personas[quien].img} alt="" loading="lazy" />
              <div>
                <b>{datos.personas[quien].nombre}</b>
                {datos.partidos[partido]}<br /><span>{DICE[voto]}</span>
              </div>
            </li>
          ))}
        </ul>
        <p className="nota">Color claro: la provincia votó dividida.</p>
      </div>
    </section>
  );
};
