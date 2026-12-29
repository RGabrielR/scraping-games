import Link from "next/link";

// La misma disposición de bancas que se ve al jugar, con una votación pareja.
const BANCAS = [12, 16, 20, 24].flatMap((cuantas, fila) =>
  Array.from({ length: cuantas }, (_, i) => {
    const angulo = Math.PI * (1 - i / (cuantas - 1));
    const radio = 52 + fila * 17;
    const parte = i / (cuantas - 1);
    return {
      x: (110 + radio * Math.cos(angulo)).toFixed(1),
      y: (108 - radio * Math.sin(angulo)).toFixed(1),
      voto: parte < 0.5 ? 0 : parte < 0.56 ? 2 : 1,
    };
  })
);

export default function Portada() {
  return (
    <main className="portada">
      <Link href="/como-voto/" data-juego="voto">
        <svg className="adorno" viewBox="0 0 220 116" aria-hidden="true">
          {BANCAS.map((b, i) => <circle key={i} cx={b.x} cy={b.y} r="5.4" className={`banca v${b.voto}`} style={{ animationDelay: `${i * 8}ms` }} />)}
        </svg>
        <h2>¿Cómo votó?</h2>
        <p>Una cara del Senado, una ley. ¿A favor o en contra?</p>
        <span className="boton">Jugar</span>
      </Link>
      <Link href="/cuanto-sale/" data-juego="sale">
        <span className="adorno colgante" aria-hidden="true"><b>$ ???.???</b> la noche</span>
        <h2>¿Cuánto sale?</h2>
        <p>Un departamento de Buenos Aires. ¿Cuánto cuesta la noche?</p>
        <span className="boton">Jugar</span>
      </Link>
    </main>
  );
}
