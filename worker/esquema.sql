CREATE TABLE IF NOT EXISTS puntajes (
  id TEXT PRIMARY KEY,
  tablero TEXT NOT NULL,
  nombre TEXT NOT NULL,
  puntos INTEGER NOT NULL,
  racha INTEGER NOT NULL,
  creado TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS puntajes_tablero ON puntajes (tablero, puntos DESC, creado);
