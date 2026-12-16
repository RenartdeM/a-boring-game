// Moteur de jeu pur, indépendant de l'interface et du méta-jeu.
export type Config = {
  players: number; stakes: number; issues: number; motivation: number;
  minTwoIssues: boolean; equalIssues: boolean;
  minPlayerOne: boolean; minPlayerY: boolean; equalPlayerTotals: boolean;
  equalStakeTotals: boolean; zeroIssue: boolean; positiveIssue: boolean;
  equalPlayersPerStake: boolean; singlePositiveIssue: boolean;
};
export type Board = { config: Config; issueCounts: number[]; bets: number[][][]; votes: (number | null)[][] };
export const BASE_CONFIG: Config = {
  players: 1, stakes: 1, issues: 1, motivation: 1,
  minTwoIssues: false, equalIssues: false,
  minPlayerOne: true, minPlayerY: false, equalPlayerTotals: false,
  equalStakeTotals: false, zeroIssue: false, positiveIssue: true,
  equalPlayersPerStake: false, singlePositiveIssue: false
};

export function validateConfig(c: Config): boolean {
  return Number.isInteger(c.players) && c.players >= 1 && c.players <= 16
    && Number.isInteger(c.stakes) && c.stakes >= 1 && c.stakes <= 20
    && Number.isInteger(c.issues) && c.issues >= 1 && c.issues <= 8
    && Number.isInteger(c.motivation) && c.motivation >= 0 && c.motivation <= 1000;
}

const sum = (values: number[]) => values.reduce((a,b) => a+b, 0);
const indices = (n: number) => Array.from({ length:n }, (_, i) => i);
const pick = (min: number, max: number, random: () => number) => min + Math.floor(random() * (max - min + 1));
const capMin = (c: Config) => c.minPlayerY ? c.stakes : c.minPlayerOne ? 1 : 0;
const positive = (c: Config) => c.positiveIssue || c.singlePositiveIssue || c.equalPlayersPerStake;
function shuffle<T>(values: T[], random: () => number): T[] {
  const result = values.slice();
  for(let i=result.length-1;i>0;i--) {
    const j=pick(0,i,random); [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}

// Répartit un budget fixe entre les cases autorisées, après leurs minimums.
function allocate(total: number, lower: number[], active: boolean[], random: () => number): number[] {
  const free = total - sum(lower);
  const eligible = indices(active.length).filter(i=>active[i]);
  if(free<0 || (free>0 && !eligible.length)) throw new Error('Budget incompatible avec les contraintes.');
  const values=lower.slice();
  if(free>0) distribute(free,eligible.length,random).forEach((v,i)=>values[eligible[i]]+=v);
  return values;
}

export const issueBudget = (c: Config) => c.stakes*c.issues;
export const motivationBudget = (c: Config) => c.players*c.stakes*c.motivation;

// Totaux M[joueur][stake], sans plafond individuel : seul le budget global est fixe.
function matrix(c: Config, active: boolean[], random: () => number): number[][] {
  const p=c.players,s=c.stakes, budget=motivationBudget(c);
  const lower=active.map(a=>a && positive(c)?1:0);
  const base=sum(lower), minTotal=Math.max(capMin(c),base);
  if(budget<p*minTotal) throw new Error('Budget global insuffisant pour les minimums des joueurs.');
  if(c.equalPlayersPerStake) {
    const row=c.equalStakeTotals ? Array(s).fill(c.motivation) : allocate(budget/p,lower,active,random);
    return indices(p).map(()=>row.slice());
  }
  if(c.equalStakeTotals) {
    const rows=indices(p).map(()=>Array<number>(s).fill(0));
    const colTotal=budget/s;
    for(let i=0;i<s;i++) {
      const col=allocate(colTotal,Array(p).fill(lower[i]),Array(p).fill(active[i]),random);
      col.forEach((v,j)=>rows[j][i]=v);
    }
    const target=c.equalPlayerTotals?budget/p:minTotal;
    const sums=rows.map(sum);
    // Transferts dans une même colonne : les totaux des stakes restent inchangés.
    for(const to of shuffle(indices(p),random)) {
      while(sums[to]<target) {
        const from=shuffle(indices(p),random).find(j=>j!==to && sums[j]>target);
        if(from===undefined) throw new Error('Impossible de satisfaire les minimums des joueurs.');
        const col=shuffle(indices(s),random).find(i=>rows[from][i]>lower[i]);
        if(col===undefined) throw new Error('Impossible de rééquilibrer les motivations.');
        const moved=Math.min(target-sums[to],sums[from]-target,rows[from][col]-lower[col]);
        rows[from][col]-=moved; rows[to][col]+=moved;
        sums[from]-=moved; sums[to]+=moved;
      }
    }
    return rows;
  }
  const targets=c.equalPlayerTotals?Array(p).fill(budget/p):allocate(budget,Array(p).fill(minTotal),Array(p).fill(true),random);
  return targets.map(t=>allocate(t,lower,active,random));
}

// Répartition uniforme parmi les compositions entières faibles (stars and bars).
function distribute(total: number, slots: number, random: () => number): number[] {
  if (slots === 1) return [total];
  const positions = indices(total + slots - 1);
  for (let i=0;i<slots-1;i++) {
    const j=pick(i,positions.length-1,random); [positions[i],positions[j]]=[positions[j],positions[i]];
  }
  const bars=positions.slice(0,slots-1).sort((a,b)=>a-b);
  return [...bars,positions.length].map((position,i)=>position-(i?bars[i-1]:-1)-1);
}

export function createGame(config: Config = BASE_CONFIG, random = Math.random): Board {
  if(!validateConfig(config)) throw new Error('Vérifiez les quatre valeurs.');
  const c={...config}, budget=motivationBudget(c), hasPositive=positive(c);
  // Z est une moyenne : on distribue exactement Y*Z issues.
  // Un stake existe avec au moins une issue ; certaines règles exigent deux issues.
  const minIssues=c.minTwoIssues || (c.zeroIssue && (hasPositive || (c.equalStakeTotals && budget>0))) ? 2 : 1;
  if(c.issues<minIssues) throw new Error('Budget global d’issues insuffisant : ces contraintes exigent au moins 2 issues par stake.');
  if(c.zeroIssue && c.issues===1 && budget>0) throw new Error('Aucun stake ne peut recevoir de motivation : toutes les issues devraient être à zéro.');
  const issueCounts=c.equalIssues ? Array<number>(c.stakes).fill(c.issues)
    : distribute(issueBudget(c)-minIssues*c.stakes,c.stakes,random).map(n=>n+minIssues);
  const active=issueCounts.map(n=>!c.zeroIssue || n>1);
  const totals=matrix(c,active,random);
  const bets=totals.map(row=>row.map((total,s)=>{
    const n=issueCounts[s], values=Array<number>(n).fill(0);
    if(total===0) return values;
    if(c.singlePositiveIssue) { values[pick(0,n-1,random)]=total; return values; }
    const zero=c.zeroIssue?pick(0,n-1,random):-1;
    const eligible=indices(n).filter(i=>i!==zero);
    distribute(total,eligible.length,random).forEach((value,k)=>values[eligible[k]]=value);
    return values;
  }));
  return {config:c,issueCounts,bets,votes:indices(c.players).map(()=>Array<number|null>(c.stakes).fill(null))};
}

export function respectsMotivation(board: Board): boolean {
  const c=board.config;
  const totals=board.bets.map(row=>row.map(sum));
  const rows=totals.map(sum);
  const cols=board.issueCounts.map((_,s)=>sum(totals.map(row=>row[s])));
  return board.bets.every(row=>row.every(values=>
    values.every(v=>Number.isInteger(v) && v>=0)
    && (!c.zeroIssue || values.includes(0))
    && (!positive(c) || values.some(v=>v>0))
    && (!c.singlePositiveIssue || values.filter(v=>v>0).length===1)))
    && sum(rows)===motivationBudget(c)
    && rows.every(v=>v>=capMin(c))
    && (!c.equalPlayerTotals || rows.every(v=>v===rows[0]))
    && (!c.equalStakeTotals || cols.every(v=>v===cols[0]))
    && (!c.equalPlayersPerStake || totals.every(row=>row.every((v,s)=>v===totals[0][s])));
}
export function setVote(board: Board, player: number, stake: number, issue: number): Board {
  if (!Number.isInteger(issue) || issue < 0 || !board.votes[player] || board.bets[player]?.[stake]?.[issue] === undefined) return board;
  return { ...board, votes: board.votes.map((row, p) => p === player ? row.map((v, s) => s === stake ? issue : v) : row) };
}

export function setBet(board: Board, player: number, stake: number, issue: number, value: number): Board {
  if (!Number.isInteger(value) || value < 0 || value > motivationBudget(board.config) || board.bets[player]?.[stake]?.[issue] === undefined) return board;
  return { ...board, bets: board.bets.map((row, p) => p === player ? row.map((values, s) => s === stake ? values.map((n, i) => i === issue ? value : n) : values) : row) };
}

export function clearVotes(board: Board): Board {
  return { ...board, votes: board.votes.map(row => row.map(() => null)) };
}

export type ScoringMode = 'weighted' | 'expressed' | 'absolute';

export function results(board: Board, mode: ScoringMode = 'absolute') {
  const { config: c, issueCounts, votes, bets } = board;
  const counts = issueCounts.map((n, s) =>
    Array.from({ length: n }, (_, i) => votes.filter(row => row[s] === i).length)
  );
  const expressed = counts.map(sum);
  const thresholds = expressed.map(n => Math.floor((mode === 'absolute' ? c.players : n) / 2) + 1);
  const winners = counts.map((row, s) => {
    if(mode === 'weighted') return null;
    const winner = row.findIndex(n => n >= thresholds[s]);
    return winner === -1 ? null : winner;
  });
  const scores = bets.map(row => mode === 'weighted'
    ? row.reduce((total, values, s) => total + values.reduce((t,v,i) => t + v*counts[s][i], 0), 0)
    : winners.reduce<number>((total, winner, s) => total + (winner === null ? 0 : row[s][winner]), 0));
  return { counts, expressed, thresholds, winners, scores, resolved: mode === 'weighted' ? expressed.every(n => n === c.players) : winners.every(w => w !== null) };
}
