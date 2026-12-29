import { escribir, leer } from "./navegador";

let contexto: AudioContext | null = null;
export const conSonido = () => leer("sonido", true);
export const cambiarSonido = (prendido: boolean) => escribir("sonido", prendido);

const nota = (frecuencia: number, desde: number, dura: number, tipo: OscillatorType = "triangle") => {
  if (!contexto) return;
  const inicio = contexto.currentTime + desde;
  const oscilador = contexto.createOscillator();
  const volumen = contexto.createGain();
  oscilador.type = tipo;
  oscilador.frequency.value = frecuencia;
  volumen.gain.setValueAtTime(0.09, inicio);
  volumen.gain.exponentialRampToValueAtTime(0.0001, inicio + dura);
  oscilador.connect(volumen).connect(contexto.destination);
  oscilador.start(inicio);
  oscilador.stop(inicio + dura);
};

/** El acierto sube de tono con la racha. */
export const sonar = (que: "acierto" | "error" | "fin", racha = 0) => {
  if (!conSonido()) return;
  try {
    contexto ??= new AudioContext();
    if (que === "acierto") {
      const base = 440 * 2 ** (Math.min(racha, 12) / 12);
      nota(base, 0, 0.12);
      nota(base * 1.5, 0.08, 0.2);
    } else if (que === "error") nota(150, 0, 0.28, "sawtooth");
    else [392, 523, 659].forEach((f, i) => nota(f, i * 0.12, 0.3));
  } catch {
    // Sin audio se juega igual.
  }
};
