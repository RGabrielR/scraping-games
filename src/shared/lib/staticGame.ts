import type { Deputy, LeaderboardEntry, SaveScoreResult } from "@/types";
import { canEnterLeaderboard } from "@/shared/domain/leaderboard";

// En la versión estática no hay servidor: los votos salen de un archivo armado
// con las actas del Senado y el ranking queda en el navegador.
export const isStaticGame = process.env.NEXT_PUBLIC_STATIC_GAME === "true";

type VoteRow = [name: string, party: string, province: string, vote: string];

export interface SenateVotes {
  acts: { name: string; moreInfo: string; source: string; votes: VoteRow[] }[];
  photos: Record<string, [image: string, article: string]>;
}

export const pickVote = (data: SenateVotes, random: () => number = Math.random): Deputy => {
  const act = data.acts[Math.floor(random() * data.acts.length)];
  const [name, party, province, vote] = act.votes[Math.floor(random() * act.votes.length)];
  const photo = data.photos[name];
  return {
    name,
    party,
    province,
    vote,
    photoLink: photo?.[0],
    photoSource: photo?.[1],
    project: act.name,
    moreInfo: act.moreInfo,
    chamber: "senadores",
  };
};

let votes: Promise<SenateVotes> | null = null;

export const fetchStaticVote = async (): Promise<Deputy> => {
  votes ??= fetch("/votaciones-senado.json").then((r) => {
    if (!r.ok) throw new Error("Failed to fetch voting data");
    return r.json() as Promise<SenateVotes>;
  });
  try {
    return pickVote(await votes);
  } catch (error) {
    votes = null;
    throw error;
  }
};

export const insertScore = (
  top: LeaderboardEntry[],
  entry: LeaderboardEntry
): { top: LeaderboardEntry[]; result: SaveScoreResult } => {
  if (!canEnterLeaderboard(entry.score, top)) {
    return { top, result: { saved: false, qualified: false } };
  }
  const next = [...top, entry].sort((a, b) => b.score - a.score).slice(0, 50);
  return { top: next, result: { saved: true, qualified: true, rank: next.indexOf(entry) + 1 } };
};

const storageKey = (game: string) => `ranking:${game}`;

const readLocalScores = (game: string): LeaderboardEntry[] => {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey(game)) ?? "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
};

export const fetchTopScores = async (game: string): Promise<LeaderboardEntry[]> => {
  if (isStaticGame) return readLocalScores(game);
  const response = await fetch(`/api/leaderboard?game=${game}`);
  const data = (await response.json()) as { entries?: LeaderboardEntry[] };
  return data.entries ?? [];
};

export const saveScore = async (entry: {
  game: string;
  name: string;
  score: number;
  strikes: number;
}): Promise<SaveScoreResult> => {
  if (isStaticGame) {
    const { top, result } = insertScore(readLocalScores(entry.game), {
      ...entry,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    });
    localStorage.setItem(storageKey(entry.game), JSON.stringify(top));
    return result;
  }
  const response = await fetch("/api/leaderboard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(entry),
  });
  return response.json();
};
