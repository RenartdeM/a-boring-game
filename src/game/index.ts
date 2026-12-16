// Moteur de jeu pur, indépendant de l'interface et du méta-jeu.
export type Config = { stakes: number; issues: number; players: number; maxMotivation: number };
export type Board = { config: Config; bets: number[][][]; votes: (number | null)[][] };
export const BASE_CONFIG: Config = { stakes: 1, issues: 1, players: 1, maxMotivation: 1 };

export function validateConfig(c: Config): boolean {
  return Number.isInteger(c.stakes) && c.stakes >= 1 && c.stakes <= 20
    && Number.isInteger(c.issues) && c.issues >= 1 && c.issues <= 8
    && Number.isInteger(c.players) && c.players >= 1 && c.players <= 16
    && Number.isInteger(c.maxMotivation) && c.maxMotivation >= 0 && c.maxMotivation <= 1000;
}

export function createGame(config: Config = BASE_CONFIG, random = Math.random): Board {
  if (!validateConfig(config)) throw new Error('Paramètres invalides.');
  const c = { ...config };
  const bets = Array.from({ length: c.players }, () =>
    Array.from({ length: c.stakes }, () => {
      if (c.issues === 1) return [c.maxMotivation];
      const row = Array.from({ length: c.issues }, () => Math.floor(random() * (c.maxMotivation + 1)));
      const zero = Math.floor(random() * c.issues);
      row[zero] = 0;
      if (c.maxMotivation > 0 && row.reduce((sum, n) => sum + n, 0) === 0) row[(zero + 1) % c.issues] = 1;
      return row;
    })
  );
  return { config: c, bets, votes: Array.from({ length: c.players }, () => Array<number | null>(c.stakes).fill(null)) };
}

export function setVote(board: Board, player: number, stake: number, issue: number): Board {
  if (!Number.isInteger(issue) || issue < 0 || issue >= board.config.issues || !board.votes[player] || !board.bets[player]?.[stake]) return board;
  return { ...board, votes: board.votes.map((row, p) => p === player ? row.map((v, s) => s === stake ? issue : v) : row) };
}

export function setBet(board: Board, player: number, stake: number, issue: number, value: number): Board {
  if (!Number.isInteger(value) || value < 0 || value > board.config.maxMotivation || board.bets[player]?.[stake]?.[issue] === undefined) return board;
  return { ...board, bets: board.bets.map((row, p) => p === player ? row.map((values, s) => s === stake ? values.map((n, i) => i === issue ? value : n) : values) : row) };
}

export function clearVotes(board: Board): Board {
  return { ...board, votes: board.votes.map(row => row.map(() => null)) };
}

export function results(board: Board) {
  const { config: c, votes, bets } = board;
  const counts = Array.from({ length: c.stakes }, (_, s) =>
    Array.from({ length: c.issues }, (_, i) => votes.filter(row => row[s] === i).length)
  );
  const winners = counts.map(row => {
    const winner = row.findIndex(n => n > c.players / 2);
    return winner === -1 ? null : winner;
  });
  const scores = bets.map(row => winners.reduce<number>((total, winner, s) =>
    total + (winner === null ? 0 : row[s][winner]), 0));
  return { counts, winners, scores, resolved: winners.every(w => w !== null) };
}
