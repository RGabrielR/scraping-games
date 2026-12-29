const entero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
export const numero = (n: number) => entero.format(n);
export const pesos = (n: number) => `$${entero.format(n)}`;
export const cantidad = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
export const fechaLarga = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const mesLargo = (iso: string) =>
  new Date(`${iso}-15T12:00:00Z`).toLocaleDateString("es-AR", { month: "long", year: "numeric", timeZone: "UTC" });
