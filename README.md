# ¿Cómo votó? y ¿Cuánto sale?

Dos juegos con datos reales de Argentina: https://comovoto.gabrielalabi.site

- **¿Cómo votó?** Sale alguien del Senado y una ley, y hay que decir qué votó. Son 58 votaciones de 2024 a 2026, con quién presentó cada proyecto, cómo quedó la votación y qué pasó después.
- **¿Cuánto sale?** Departamentos de Buenos Aires: comparar dos precios o poner el precio de la noche.

Los dos tienen partida libre, desafío del día, racha con multiplicador y ranking compartido.

## Cómo está hecho

| Carpeta | Qué hay |
| --- | --- |
| `src/juegos/*/dominio.ts` | Reglas y puntajes, sin nada de interfaz. Los usan el navegador y el servidor. |
| `src/juegos/*/Juego.tsx` | Pantallas de cada juego. |
| `src/data/leyes.json` | Las leyes elegidas, con su resumen y sus autores. |
| `worker/` | Ranking en Cloudflare (Worker y D1). |
| `scripts/` | Arman los datos de `public/datos`. |

La web es estática. El Worker corre solo en `/api/*`.

**El ranking no le cree al navegador.** Al empezar, el servidor firma la partida con su semilla y su hora. Al guardar, el navegador manda las respuestas, no los puntos: el servidor rehace la partida, calcula el puntaje y comprueba que los tiempos entren en lo que pasó de verdad. Cada partida se guarda una sola vez, hay un límite de pedidos por IP y solo se escribe si entra entre los 100 mejores.
Los datos son públicos, así que alguien decidido puede averiguar las respuestas: para un juego alcanza.

## Usarlo

```bash
npm install
npm test
npm run dev            # sin ranking
npx wrangler d1 execute puntajes --local --file worker/esquema.sql
npm run dev:completo   # con ranking local
```

## Publicar

La primera vez:

1. `npx wrangler d1 create puntajes` y copiar el id en `wrangler.jsonc`.
2. `npx wrangler d1 execute puntajes --remote --file worker/esquema.sql`
3. `openssl rand -hex 32 | npx wrangler secret put CLAVE`

Después, `npm run deploy`.

## Datos

- **Votaciones, autores y expedientes:** [Senado de la Nación](https://www.senado.gob.ar/votaciones/actas). Para sumar una ley, agregarla en `src/data/leyes.json` con el número de su acta y correr `npm run data:votos`.
- **Fotos:** Wikipedia, y el Senado cuando no hay. `src/data/articulos.json` guarda qué artículo es de cada persona; conviene revisar a ojo los que se agregan.
- **Cargo:** `src/data/cargos.json`, según la ficha de cada persona en el Senado. `diputado` marca a quienes también pasaron por esa cámara, según Wikidata; puede faltar alguien.
- **Escudos:** `public/escudos`, logos de dominio público de Wikimedia Commons. Los bloques sin logo libre muestran sus iniciales.
- **Mapa:** `src/data/provincias.json`, límites del Instituto Geográfico Nacional ([API Georef](https://apis.datos.gob.ar/georef)), simplificados con mapshaper.
- **Precios:** [Inside Airbnb](https://insideairbnb.com), relevamiento de septiembre de 2026, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es), con avisos seleccionados y precios redondeados. Las fotos son de cada anfitrión y se muestran desde Airbnb con enlace al aviso.
- **Alquiler promedio:** datos abiertos del Gobierno de la Ciudad de Buenos Aires.
