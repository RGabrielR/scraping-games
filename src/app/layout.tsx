import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], display: "swap", variable: "--fuente" });

export const metadata: Metadata = {
  metadataBase: new URL("https://comovoto.gabrielalabi.site"),
  title: { default: "¿Cómo votó? y ¿Cuánto sale?", template: "%s" },
  description: "Dos juegos con datos reales de Argentina: votaciones del Senado y precios de Buenos Aires.",
  openGraph: { locale: "es_AR", type: "website" },
  icons: "/favicon.ico",
  viewport: { width: "device-width", initialScale: 1 },
};

export default function Raiz({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={archivo.variable}>
      <body>{children}</body>
    </html>
  );
}
