import data from "../../../public/votaciones-senado.json";
import { insertScore, pickVote, type SenateVotes } from "@/shared/lib/staticGame";
import type { LeaderboardEntry } from "@/types";

const votes = data as unknown as SenateVotes;
const entry = (score: number): LeaderboardEntry => ({
  id: String(score), game: "como-voto", name: "Ana", score, strikes: 3, createdAt: "2026-12-24",
});

describe("actas del Senado", () => {
  it("trae 72 votos conocidos por acta", () => {
    for (const act of votes.acts) {
      expect(act.votes).toHaveLength(72);
      for (const [name, , , vote] of act.votes) {
        expect(name).not.toBe("");
        expect(["AFIRMATIVO", "NEGATIVO", "ABSTENCION", "AUSENTE"]).toContain(vote);
      }
    }
  });

  it("elige una fila y le suma los datos del acta", () => {
    const deputy = pickVote(votes, () => 0);
    expect(deputy.name).toBe(votes.acts[0].votes[0][0]);
    expect(deputy.project).toBe(votes.acts[0].name);
    expect(deputy.chamber).toBe("senadores");
  });
});

describe("ranking local", () => {
  it("ordena por puntaje e informa el puesto", () => {
    const { top, result } = insertScore([entry(30), entry(10)], entry(20));
    expect(top.map((e) => e.score)).toEqual([30, 20, 10]);
    expect(result).toEqual({ saved: true, qualified: true, rank: 2 });
  });

  it("descarta lo que no llega al top 50", () => {
    const full = Array.from({ length: 50 }, (_, i) => entry(100 - i));
    expect(insertScore(full, entry(1)).result.saved).toBe(false);
  });
});
