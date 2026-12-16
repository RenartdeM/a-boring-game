// Moteur de jeu pur, indépendant de l'interface et du méta-jeu.
export type IssuesMode = 'random-max' | 'fixed';
export type MotivationMode = 'random-max' | 'player-total' | 'stake-fixed';

export type Config = {
  stakes: number;
  issues: number;
  issuesMode: IssuesMode;
  players: number;
  motivation: number;
  motivationMode: MotivationMode;
};
export type Board = { config: Config; issueCounts: number[]; bets: number[][][]; votes: (number | null)[][] };
export const BASE_CONFIG: Config = { stakes: 1, issues: 1, issuesMode: 'fixed', players: 1, motivation: 1, motivationMode: 'stake-fixed' };

export function validateConfig(c: Config): boolean {
  return Number.isInteger(c.stakes) && c.stakes >= 1 && c.stakes <= 20
    && (c.issuesMode === 'fixed' || c.issuesMode === 'random-max')
    && Number.isInteger(c.issues) && c.issues >= (c.issuesMode === 'random-max' ? 2 : 1) && c.issues <= 8
    && Number.isInteger(c.players) && c.players >= 1 && c.players <= 16
    && (c.motivationMode === 'random-max' || c.motivationMode === 'player-total' || c.motivationMode === 'stake-fixed')
    && Number.isInteger(c.motivation) && c.motivation >= 0 && c.motivation <= 1000;
}

const integer = (max: number, random: () => number) => Math.floor(random() * (max + 1));

// Répartition aléatoire uniforme parmi les compositions entières faibles (stars and bars).
function distribute(total: number, slots: number, random: () => number): number[] {
  if (slots === 1) return [total];
  const positions = Array.from({ length: total + slots - 1 }, (_, i) => i);
  for (let i = 0; i < slots - 1; i++) {
    const j = i + integer(positions.length - i - 1, random);
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }
  const bars = positions.slice(0, slots - 1).sort((a, b) => a - b);
  return [...bars, positions.length].map((position, i) => position - (i ? bars[i - 1] : -1) - 1);
}

export function createGame(config: Config = BASE_CONFIG, random = Math.random): Board {
  if (!validateConfig(config)) throw new Error('Paramètres invalides.');
  const c = { ...config };
  const issueCounts = Array.from({ length: c.stakes }, () => c.issuesMode === 'fixed' ? c.issues : 2 + integer(c.issues - 2, random));
  const bets = Array.from({ length: c.players }, () => {
    const rows = issueCounts.map(n => Array<number>(n).fill(0));
    // Conserve la règle de tirage précédente : au moins un Bet nul si plusieurs issues.
    const eligible = issueCounts.map(n => {
      const zero = n > 1 ? integer(n - 1, random) : -1;
      return Array.from({ length: n }, (_, i) => i).filter(i => i !== zero);
    });
    if (c.motivationMode === 'player-total') {
      const all = eligible.flatMap((indices, s) => indices.map(i => [s, i] as const));
      distribute(c.motivation, all.length, random).forEach((value, k) => {
        const [s, i] = all[k]; rows[s][i] = value;
      });
    } else {
      eligible.forEach((indices, s) => {
        const total = c.motivationMode === 'stake-fixed' ? c.motivation : integer(c.motivation, random);
        distribute(total, indices.length, random).forEach((value, k) => { rows[s][indices[k]] = value; });
      });
    }
    return rows;
  });
  return { config: c, issueCounts, bets, votes: Array.from({ length: c.players }, () => Array<number | null>(c.stakes).fill(null)) };
}

export function setVote(board: Board, player: number, stake: number, issue: number): Board {
  if (!Number.isInteger(issue) || issue < 0 || !board.votes[player] || board.bets[player]?.[stake]?.[issue] === undefined) return board;
  return { ...board, votes: board.votes.map((row, p) => p === player ? row.map((v, s) => s === stake ? issue : v) : row) };
}

export function setBet(board: Board, player: number, stake: number, issue: number, value: number): Board {
  if (!Number.isInteger(value) || value < 0 || value > board.config.motivation || board.bets[player]?.[stake]?.[issue] === undefined) return board;
  return { ...board, bets: board.bets.map((row, p) => p === player ? row.map((values, s) => s === stake ? values.map((n, i) => i === issue ? value : n) : values) : row) };
}

export function respectsMotivation(board: Board): boolean {
  const { motivation: x, motivationMode: mode } = board.config;
  return board.bets.every(row => {
    const sums = row.map(values => values.reduce((a, b) => a + b, 0));
    if (mode === 'player-total') return sums.reduce((a, b) => a + b, 0) === x;
    return sums.every(sum => mode === 'stake-fixed' ? sum === x : sum <= x);
  });
}

export function clearVotes(board: Board): Board {
  return { ...board, votes: board.votes.map(row => row.map(() => null)) };
}

export function results(board: Board) {
  const { config: c, issueCounts, votes, bets } = board;
  const counts = issueCounts.map((n, s) =>
    Array.from({ length: n }, (_, i) => votes.filter(row => row[s] === i).length)
  );
  const winners = counts.map(row => {
    const winner = row.findIndex(n => n > c.players / 2);
    return winner === -1 ? null : winner;
  });
  const scores = bets.map(row => winners.reduce<number>((total, winner, s) =>
    total + (winner === null ? 0 : row[s][winner]), 0));
  return { counts, winners, scores, resolved: winners.every(w => w !== null) };
}
