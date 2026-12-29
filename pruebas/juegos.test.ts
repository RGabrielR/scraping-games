import provincias from "@/data/provincias.json";
import votos from "../public/datos/votos.json";
import deptos from "../public/datos/deptos.json";
import { avanzar, estadoInicial, hoy, puntosPorAcierto, type Respuesta } from "@/juegos/comun/partida";
import { rehacer } from "@/juegos/comun/rehacer";
import { cadena, depto, diferenciaMinima, puntosPorPrecio, type DatosSale } from "@/juegos/sale/dominio";
import { contar, opcionDe, pregunta, votoDelBloque, type DatosVoto } from "@/juegos/voto/dominio";

const V = votos as unknown as DatosVoto;
const S = deptos as unknown as DatosSale;

describe("reglas comunes", () => {
  it("multiplica por racha, premia la rapidez y descuenta la pista", () => {
    expect(puntosPorAcierto(0, 0)).toBe(150);
    expect(puntosPorAcierto(2, 60_000)).toBe(200);
    expect(puntosPorAcierto(9, 60_000)).toBe(400);
    expect(puntosPorAcierto(0, 60_000, true)).toBe(50);
  });
  it("termina a la tercera vida perdida; la ronda extra no saca vidas", () => {
    let e = estadoInicial("voto-libre");
    e = avanzar(e, "voto-libre", { acierto: false, puntos: 0, sinRiesgo: true });
    expect(e.vidas).toBe(3);
    for (let i = 0; i < 3; i++) e = avanzar(e, "voto-libre", { acierto: false, puntos: 0 });
    expect(e).toMatchObject({ vidas: 0, termino: true });
  });
  it("usa la fecha de Argentina", () => {
    expect(hoy(Date.UTC(2026, 11, 30, 2, 0))).toBe("2026-12-29");
  });
});

describe("¿Cómo votó?", () => {
  it("cada acta tiene 72 votos y datos completos", () => {
    for (const ley of V.leyes) {
      expect(contar(ley.votos).reduce((a, b) => a + b)).toBe(72);
      expect(ley.fecha).toMatch(/^202[4-6]-\d\d-\d\d$/);
      expect(ley.resumen && ley.resultado).toBeTruthy();
      for (const a of ley.autores) if (a.persona !== undefined) expect(V.personas[a.persona]).toBeDefined();
    }
  });
  it("cada provincia está en el mapa y tiene tres bancas", () => {
    for (const p of V.personas) expect(p.cargo).toMatch(/^Senadora?$/);
    for (const ley of V.leyes) {
      const bancas: Record<string, number> = {};
      for (const [quien] of ley.votos) bancas[V.personas[quien].provincia] = (bancas[V.personas[quien].provincia] ?? 0) + 1;
      expect(Object.keys(bancas).sort()).toEqual(Object.keys(provincias).sort());
      expect(new Set(Object.values(bancas))).toEqual(new Set([3]));
    }
  });
  it("la respuesta correcta es la del acta", () => {
    for (let n = 0; n < 200; n++) {
      const p = pregunta(V, "prueba", n);
      if (p.tipo === "autor") {
        expect(new Set(p.opciones.map((o) => o.nombre)).size).toBe(3);
        const esperado = p.ley.autores[0]?.nombre ?? p.ley.origen;
        expect(p.opciones[p.correcta].nombre).toBe(esperado);
      } else {
        const fila = p.ley.votos.find((v) => V.personas[v[0]] === p.persona)!;
        expect(opcionDe(fila[2])).toBe(p.correcta);
        const bloque = p.ley.votos.filter((v) => v[1] === fila[1]).length;
        expect(votoDelBloque(p).reduce((a, b) => a + b)).toBe(bloque - 1);
      }
    }
  });
  it("no conviene contestar siempre lo mismo", () => {
    const cuenta = [0, 0, 0];
    for (let n = 0; n < 1000; n++) {
      const p = pregunta(V, "reparto", n);
      if (p.tipo === "voto") cuenta[p.correcta]++;
    }
    for (const c of cuenta) expect(c / 800).toBeLessThan(0.6);
  });
  it("no repite leyes hasta dar la vuelta al mazo", () => {
    const ids = [0, 1, 2, 3, 5, 6, 7, 8].map((n) => pregunta(V, "x", n).ley.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("¿Cuánto sale?", () => {
  it("la cadena no cambia al alargarla y respeta la diferencia de precios", () => {
    const larga = cadena(S, "a", 301);
    cadena(S, "b", 5);
    expect(cadena(S, "a", 10)).toEqual(larga.slice(0, 10));
    for (let i = 1; i < larga.length; i++) {
      const [x, y] = [larga[i - 1].precio, larga[i].precio];
      expect(Math.max(x, y) / Math.min(x, y)).toBeGreaterThanOrEqual(diferenciaMinima(i - 1));
    }
  });
  it("puntúa igual el doble que la mitad", () => {
    expect(puntosPorPrecio(100_000, 100_000)).toBe(1000);
    expect(puntosPorPrecio(200_000, 100_000)).toBe(puntosPorPrecio(50_000, 100_000));
    expect(puntosPorPrecio(0, 100_000)).toBe(0);
  });
});

describe("rehacer la partida en el servidor", () => {
  it("reproduce una partida de cada modo", () => {
    const diario = Array.from({ length: 10 }, (_, n): Respuesta => [pregunta(V, "d", n).correcta, 20_000]);
    expect(rehacer(V, "d", "voto-diario", diario)).toMatchObject({ aciertos: 10, termino: true });
    const precio = Array.from({ length: 5 }, (_, n): Respuesta => [depto(S, "p", n).precio, 3000]);
    expect(rehacer(S, "p", "sale-precio", precio)).toMatchObject({ puntos: 5000, termino: true });
  });
  it("rechaza respuestas después del final", () => {
    const mal = (n: number): Respuesta => [(pregunta(V, "m", n).correcta + 1) % 3, 1000];
    expect(() => rehacer(V, "m", "voto-libre", [0, 1, 2, 3].map(mal))).toThrow();
  });
});
