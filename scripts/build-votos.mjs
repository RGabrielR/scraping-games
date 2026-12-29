// Arma public/datos/votos.json con las actas oficiales del Senado.
// Uso: npm run data:votos   (opcional: ACTAS_DIR=carpeta con <id>.html ya bajados)
import { mkdir, readFile, writeFile } from "node:fs/promises";
import * as cheerio from "cheerio";

const OUT = "public/datos/votos.json";
const ARTICLES = "src/data/articulos.json";
// Cargo según el Senado; "diputado": pasó por esa cámara según Wikidata.
const cargos = JSON.parse(await readFile("src/data/cargos.json", "utf8"));
const leyes = JSON.parse(await readFile("src/data/leyes.json", "utf8"));
const actaUrl = (id) => `https://www.senado.gob.ar/votaciones/detalleActa/${id}`;

const plain = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const wait = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));
const CODES = { afirmativo: "S", negativo: "N", abstencion: "B", ausente: "A" };

const readActa = async (id) => {
  if (process.env.ACTAS_DIR) return readFile(`${process.env.ACTAS_DIR}/${id}.html`, "utf8");
  const response = await fetch(actaUrl(id));
  if (!response.ok) throw new Error(`Acta ${id}: ${response.status}`);
  return response.text();
};

const parseActa = (id, html) => {
  const $ = cheerio.load(html);
  const votes = [];
  $("table tr").each((_, row) => {
    const cell = (i) => $(row).find("td").eq(i).text().trim().replace(/\s+/g, " ");
    const vote = CODES[plain(cell(4))];
    if (!cell(1) || !vote) return;
    const senator = $(row).find('a[href*="/senadores/senador/"]').attr("href")?.split("/").pop();
    votes.push({ name: cell(1), party: cell(2), province: cell(3), vote, senator });
  });
  if (votes.length !== 72) throw new Error(`Acta ${id}: se esperaban 72 votos y hay ${votes.length}`);
  const date = $.text().match(/\b(\d{2})\/(\d{2})\/(20\d{2})\b/);
  return { votes, date: date ? `${date[3]}-${date[2]}-${date[1]}` : null };
};

// Wikipedia limita los pedidos: si responde 429, espera lo que indica.
const askWikipedia = async (params) => {
  for (let attempt = 0; attempt < 6; attempt++) {
    const response = await fetch(`https://es.wikipedia.org/w/api.php?${params}`, {
      headers: { "user-agent": "como-voto-datos/2.0 (juego sin fines de lucro)" },
    });
    if (response.ok) return response.json();
    if (response.status !== 429) throw new Error(`Wikipedia: ${response.status}`);
    await wait(Number(response.headers.get("retry-after") ?? 15) + 1);
  }
  throw new Error("Wikipedia sigue limitando los pedidos");
};

const toPhoto = (page) => ({
  img: page.thumbnail.source.split("?")[0],
  big: (page.original?.width ?? 0) > 960,
  // Algunas son miniaturas: agrandadas a toda la pantalla se pixelan.
  ...(page.thumbnail.width < 300 ? { chica: true } : {}),
  wiki: `https://es.wikipedia.org/wiki/${encodeURIComponent(page.title.replaceAll(" ", "_"))}`,
});

// Artículos ya revisados a mano, de a 50 por pedido.
const photosByTitle = async (titles) => {
  const found = new Map();
  for (let i = 0; i < titles.length; i += 50) {
    const params = new URLSearchParams({
      action: "query", format: "json", titles: titles.slice(i, i + 50).join("|"),
      prop: "pageimages", piprop: "thumbnail|original", pithumbsize: "500", pilimit: "50",
    });
    for (const page of Object.values((await askWikipedia(params)).query.pages)) {
      if (page.thumbnail) found.set(page.title, toPhoto(page));
    }
  }
  return found;
};

// Solo acepta un artículo si es de esa persona: coinciden apellido y nombre en
// el título, y la introducción habla de un cargo en el Senado argentino.
const findArticle = async (name) => {
  const [last = "", first = ""] = name.split(",").map((part) => plain(part).trim().split(/\s+/));
  const params = new URLSearchParams({
    action: "query", format: "json", generator: "search", gsrsearch: `${name.replace(",", "")} senador Argentina`,
    gsrlimit: "3", prop: "extracts", exlimit: "3", exintro: "1", explaintext: "1",
  });
  const pages = Object.values((await askWikipedia(params)).query?.pages ?? {}).sort((a, b) => a.index - b.index);
  return pages.find((p) => {
    const words = plain(p.title).split(/[^a-zñ]+/);
    const extract = plain(p.extract ?? "");
    return (
      words.includes(last[0]) && first.some((n) => n.length > 2 && words.includes(n)) &&
      /senador/.test(extract) && /argentin/.test(extract)
    );
  })?.title;
};

const small = new Set(["de", "del", "la", "las", "los", "y"]);
const titleCase = (text) =>
  text
    .toLowerCase()
    .split(" ")
    .map((w, i) => (i && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
const displayName = (name) => titleCase(name.split(",").reverse().join(" ").trim().replace(/\s+/g, " "));
const partyName = (party) =>
  /^sin especificar$/i.test(party) ? "Sin especificar" : party === "UCR - UNIÓN CÍVICA RADICAL" ? "UCR" : titleCase(party).replace(/\bPro\b/, "PRO") || "Sin especificar";

const SHORT = [[/^ciudad aut/, "Ciudad de Buenos Aires"], [/^tierra del fuego/, "Tierra del Fuego"]];
const provinceName = (province) => SHORT.find(([test]) => test.test(plain(province)))?.[1] ?? titleCase(province);

const people = new Map();
const parties = [];
const acts = [];
const index = (list, value) => (list.includes(value) ? list.indexOf(value) : list.push(value) - 1);

for (const ley of leyes) {
  const { votes, date } = parseActa(ley.id, await readActa(ley.id));
  for (const v of votes) {
    const person = people.get(v.name) ?? { key: v.name, province: provinceName(v.province) };
    person.senator ??= v.senator;
    people.set(v.name, person);
  }
  acts.push({
    ...ley,
    fecha: ley.fecha ?? date,
    votos: votes.map((v) => [[...people.keys()].indexOf(v.name), index(parties, partyName(v.party)), v.vote]),
  });
}

// null: se buscó y no tiene artículo propio. Wikipedia a veces devuelve a un
// familiar, así que hay que revisar a ojo los que se agregan.
const articles = JSON.parse(await readFile(ARTICLES, "utf8"));
for (const name of people.keys()) {
  if (name in articles) continue;
  articles[name] = (await findArticle(name)) ?? null;
  console.log(`Nuevo: ${name} -> ${articles[name]}`);
  await writeFile(ARTICLES, `${JSON.stringify(articles, null, 1)}\n`);
  await wait(1);
}
const photos = await photosByTitle([...new Set([...people.keys()].map((n) => articles[n]).filter(Boolean))]);
const personas = [];
for (const person of people.values()) {
  const nombre = displayName(person.key);
  const photo = photos.get(articles[person.key]);
  // Sin foto en Wikipedia se usa el retrato oficial, que es chico.
  const official = person.senator
    ? `https://www.senado.gob.ar/bundles/senadosenadores/images/fsenaG/${person.senator}.gif`
    : undefined;
  personas.push({
    nombre,
    provincia: person.province,
    ...cargos[person.key],
    ...(photo ?? {}),
    ...(photo ? {} : official ? { img: official, chica: true } : {}),
  });
}

// Une a cada autor con su foto si votó en alguna de estas actas.
const words = (text) => plain(text.replace(/“.*?”/g, "")).split(/[^a-zñ]+/).filter((w) => w.length > 2);
const personaDe = (autor) => {
  const buscadas = words(autor);
  const i = personas.findIndex((p) => {
    const suyas = words(p.nombre);
    return suyas.includes(buscadas.at(-1)) && buscadas.filter((w) => suyas.includes(w)).length >= 2;
  });
  return { nombre: autor, ...(i >= 0 ? { persona: i } : {}) };
};
for (const act of acts) act.autores = act.autores.map(personaDe);

const sinCargo = [...people.keys()].filter((name) => !cargos[name]);
if (sinCargo.length) throw new Error(`Falta el cargo en src/data/cargos.json: ${sinCargo.join("; ")}`);

const count = (test) => personas.filter(test).length;
await mkdir("public/datos", { recursive: true });
await writeFile(OUT, JSON.stringify({ leyes: acts, partidos: parties, personas }));
console.log(
  `${acts.length} actas, ${personas.length} personas: ${count((p) => p.wiki)} con foto de Wikipedia, ` +
    `${count((p) => p.chica)} fotos chicas, ${count((p) => p.img && !p.wiki)} con retrato oficial, ${count((p) => !p.img)} sin foto`
);
