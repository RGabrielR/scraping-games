// Arma public/datos/deptos.json con precios relevados por Inside Airbnb (CC BY 4.0)
// y el alquiler promedio que publica el Gobierno de la Ciudad.
// Uso: node scripts/build-deptos.mjs listings.csv.gz precios_alquileres.csv
// Los avisos salen de src/data/deptosElegidos.json, elegidos mirando sus fotos.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";

const [listings, alquileres] = process.argv.slice(2);
if (!listings || !alquileres) throw new Error("Faltan los dos archivos CSV");

const parseCsv = (text) => {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') cell += text[i++];
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push(cell), (cell = "");
    else if (c === "\n") row.push(cell), rows.push(row), (row = []), (cell = "");
    else if (c !== "\r") cell += c;
  }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
};

const BARRIOS = {
  "San Nicolas": "San Nicolás", Constitucion: "Constitución", "San Cristobal": "San Cristóbal",
  "Villa Ortuzar": "Villa Ortúzar", "Villa Pueyrredon": "Villa Pueyrredón", Boca: "La Boca",
  Agronomia: "Agronomía", Paternal: "La Paternal", "Villa Gral. Mitre": "Villa General Mitre",
  "Velez Sarsfield": "Vélez Sarsfield", "Villa Del Parque": "Villa del Parque",
};
const EXTRAS = [
  ["Pileta", /\bpool\b(?! table)/i], ["Balcón o patio", /balcony|patio/i], ["Cochera", /garage|free parking on premises|carport/i],
  ["Gimnasio", /\bgym\b/i], ["Parrilla", /bbq|barbecue/i], ["Ascensor", /elevator/i], ["Aire", /air conditioning/i],
];

const elegidos = new Set(JSON.parse(await readFile("src/data/deptosElegidos.json", "utf8")));
const filas = parseCsv(gunzipSync(await readFile(listings)).toString("utf8")).filter((f) => elegidos.has(f.id));
const deptos = filas.map((f) => ({
  id: f.id,
  barrio: BARRIOS[f.neighbourhood_cleansed] ?? f.neighbourhood_cleansed,
  precio: Math.round(Number(f.price.replace(/[$,]/g, "")) / 100) * 100,
  personas: Number(f.accommodates),
  dormitorios: Number(f.bedrooms),
  banos: parseFloat(f.bathrooms_text) || 1,
  puntaje: Number(f.review_scores_rating),
  resenas: Number(f.number_of_reviews),
  extras: EXTRAS.filter(([, test]) => test.test(f.amenities)).map(([nombre]) => nombre).slice(0, 4),
  img: f.picture_url,
}));
if (deptos.length !== elegidos.size) throw new Error(`Se encontraron ${deptos.length} de ${elegidos.size} avisos`);

const meses = (await readFile(alquileres, "utf8")).trim().split(/\r?\n/).slice(1).map((l) => l.split(";"));
const [anio, mes] = meses.at(-1);
const ambientes = Object.fromEntries(
  meses.filter((m) => m[0] === anio && m[1] === mes).map((m) => [m[2], Number(m[3])])
);

await mkdir("public/datos", { recursive: true });
await writeFile(
  "public/datos/deptos.json",
  JSON.stringify({ relevado: "2026-09", deptos, alquiler: { mes: `${anio}-${mes.padStart(2, "0")}`, ambientes } })
);
const precios = deptos.map((d) => d.precio).sort((a, b) => a - b);
console.log(`${deptos.length} departamentos, de $${precios[0]} a $${precios.at(-1)}, mediana $${precios[precios.length >> 1]}`);
