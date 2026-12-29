import { responder as responderSale, type DatosSale } from "../sale/dominio";
import { responder as responderVoto, type DatosVoto } from "../voto/dominio";
import { estadoInicial, type Estado, type Modo, type Respuesta } from "./partida";

export type Datos = { voto: DatosVoto; sale: DatosSale };

/** Rehace una partida entera desde la semilla. Es lo que usa el servidor. */
export const rehacer = (
  datos: DatosVoto | DatosSale,
  semilla: string,
  modo: Modo,
  respuestas: Respuesta[]
): Estado => {
  let estado = estadoInicial(modo);
  for (const respuesta of respuestas) {
    if (estado.termino) throw new Error("La partida ya había terminado");
    estado = modo.startsWith("voto")
      ? responderVoto(datos as DatosVoto, semilla, modo, estado, respuesta).estado
      : responderSale(datos as DatosSale, semilla, modo, estado, respuesta).estado;
  }
  return estado;
};
