// Arma public/votaciones-senado.json con las actas oficiales del Senado.
// Uso: npm run data:votes   (opcional: ACTAS_DIR=carpeta con <id>.html ya bajados)
import { readFile, writeFile } from "node:fs/promises";
import * as cheerio from "cheerio";

const projects = JSON.parse(await readFile("src/data/lawProjects.json", "utf8")).filter((p) =>
  p.link.includes("senado.gob.ar")
);

const plain = (text) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const readActa = async (link) => {
  const id = link.split("/").pop();
  if (process.env.ACTAS_DIR) return readFile(`${process.env.ACTAS_DIR}/${id}.html`, "utf8");
  const response = await fetch(link);
  if (!response.ok) throw new Error(`${link}: ${response.status}`);
  return response.text();
};

const parseVotes = (html) => {
  const $ = cheerio.load(html);
  const votes = [];
  $("table tr").each((_, row) => {
    const cell = (i) => $(row).find("td").eq(i).text().trim().replace(/\s+/g, " ");
    if (!cell(1) || !cell(4)) return;
    votes.push([cell(1), cell(2), cell(3), plain(cell(4)).toUpperCase()]);
  });
  return votes;
};

const wait = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

// Wikipedia limita los pedidos: si responde 429, espera lo que indica.
const askWikipedia = async (params) => {
  for (let attempt = 0; attempt < 6; attempt++) {
    const response = await fetch(`https://es.wikipedia.org/w/api.php?${params}`);
    if (response.ok) return response.json();
    if (response.status !== 429) throw new Error(`Wikipedia: ${response.status}`);
    await wait(Number(response.headers.get("retry-after") ?? 15) + 1);
  }
  throw new Error("Wikipedia sigue limitando los pedidos");
};

// Solo acepta una foto si el artículo es de esa persona: coinciden apellido y
// nombre en el título, y la introducción habla de un cargo en el Senado.
const findPhoto = async (name) => {
  const [last = "", first = ""] = name.split(",").map((part) => plain(part).trim().split(/\s+/));
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: `${name.replace(",", "")} senador Argentina`,
    gsrlimit: "3",
    prop: "pageimages|extracts",
    pithumbsize: "400",
    exintro: "1",
    explaintext: "1",
    exlimit: "3",
  });
  const pages = Object.values((await askWikipedia(params)).query?.pages ?? {}).sort((a, b) => a.index - b.index);
  const page = pages.find((p) => {
    const words = plain(p.title).split(/[^a-zñ]+/);
    return (
      p.thumbnail &&
      words.includes(last[0]) &&
      first.some((n) => n.length > 2 && words.includes(n)) &&
      /senador/.test(plain(p.extract ?? "")) &&
      /argentin/.test(plain(p.extract ?? ""))
    );
  });
  return page
    ? [page.thumbnail.source, `https://es.wikipedia.org/wiki/${encodeURIComponent(page.title.replaceAll(" ", "_"))}`]
    : null;
};

const acts = [];
for (const project of projects) {
  const votes = parseVotes(await readActa(project.link));
  if (votes.length !== 72) throw new Error(`${project.link}: se esperaban 72 votos y hay ${votes.length}`);
  acts.push({ name: project.name, moreInfo: project.moreInfo, source: project.link, votes });
}

const names = [...new Set(acts.flatMap((act) => act.votes.map(([name]) => name)))];
const photos = {};
// Wikipedia devuelve a un familiar con el mismo apellido y segundo nombre.
const withoutPhoto = new Set(["BENEGAS LYNCH, JOAQUÍN ALBERTO"]);
for (const name of names) {
  if (withoutPhoto.has(name)) continue;
  const photo = await findPhoto(name);
  if (photo) photos[name] = photo;
  await wait(1);
}

await writeFile("public/votaciones-senado.json", JSON.stringify({ acts, photos }));
console.log(`${acts.length} actas, ${names.length} personas, ${Object.keys(photos).length} con foto`);
