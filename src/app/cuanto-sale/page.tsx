import type { Metadata } from "next";
import Juego from "@/juegos/sale/Juego";

export const metadata: Metadata = {
  title: "¿Cuánto sale?",
  description: "Adiviná cuánto cuesta la noche en departamentos reales de Buenos Aires.",
};
export default function Pagina() {
  return <Juego />;
}
