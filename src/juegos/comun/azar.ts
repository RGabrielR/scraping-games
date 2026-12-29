// Azar repetible: la misma semilla da siempre la misma partida. Así el
// servidor puede rehacerla y calcular el puntaje por su cuenta.
export type Azar = () => number;

export const azar = (semilla: string): Azar => {
  let h = 2166136261;
  for (let i = 0; i < semilla.length; i++) h = Math.imul(h ^ semilla.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const elegir = <T>(lista: readonly T[], r: Azar): T => lista[Math.floor(r() * lista.length)];

export const mezclar = <T>(lista: readonly T[], r: Azar): T[] => {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
};

/** Carta número n de un mazo que se vuelve a mezclar cada vez que se termina. */
export const deMazo = <T>(lista: readonly T[], semilla: string, n: number): T =>
  mezclar(lista, azar(`${semilla}|mazo${Math.floor(n / lista.length)}`))[n % lista.length];
