import type { Metadata } from "next";
import Juego from "@/juegos/voto/Juego";

export const metadata: Metadata = {
  title: "¿Cómo votó?",
  description: "Adiviná cómo votó cada integrante del Senado en las leyes más importantes de 2024 a 2026.",
};
export default function Pagina() {
  return <Juego />;
}
