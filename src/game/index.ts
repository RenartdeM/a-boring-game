// Moteur de jeu pur, indépendant de l'interface et du méta-jeu.
export type Config = {
  players: number; stakes: number; issues: number; motivation: number;
  minTwoIssues: boolean; equalIssues: boolean;
  minPlayerOne: boolean; minPlayerZ: boolean; equalPlayerTotals: boolean;
  equalStakeTotals: boolean; zeroIssue: boolean; positiveIssue: boolean;
  equalPlayersPerStake: boolean; singlePositiveIssue: boolean;
};
export type Board = { config: Config; issueCounts: number[]; bets: number[][][]; votes: (number | null)[][] };
export const BASE_CONFIG: Config = {
  players: 1, stakes: 1, issues: 1, motivation: 1,
  minTwoIssues: false, equalIssues: true,
  minPlayerOne: true, minPlayerZ: false, equalPlayerTotals: false,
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
const capMin = (c: Config) => c.minPlayerZ ? Math.max(1,c.issues) : c.minPlayerOne ? 1 : 0;
const positive = (c: Config) => c.positiveIssue || c.singlePositiveIssue || c.equalPlayersPerStake;
function shuffle<T>(values: T[], random: () => number): T[] {
  const result = values.slice();
  for(let i=result.length-1;i>0;i--) {
    const j=pick(0,i,random); [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}

// Choisit un vecteur sous bornes et de somme imposée, sans boucle de rejet.
function bounded(total: number, lower: number[], upper: number[], random: () => number): number[] {
  if(total < sum(lower) || total > sum(upper)) throw new Error('Budget incompatible avec les contraintes.');
  const values = lower.slice();
  let remaining = total - sum(lower);
  let capacity = sum(upper) - sum(lower);
  for(const i of shuffle(indices(values.length),random)) {
    const available = upper[i]-lower[i];
    capacity -= available;
    const add = pick(Math.max(0,remaining-capacity),Math.min(available,remaining),random);
    values[i] += add;
    remaining -= add;
  }
  return values;
}

// Génère les totaux de motivation M[joueur][stake] avant d'allouer les issues.
function matrix(c: Config, lower: number[], upper: number[], random: () => number): number[][] {
  const p = c.players, s = c.stakes;
  const minTotal = Math.max(capMin(c),sum(lower)), maxTotal = sum(upper);
  if(minTotal > maxTotal || lower.some((l,i)=>l>upper[i])) throw new Error('Motivation insuffisante pour satisfaire les minimums.');
  if(c.equalPlayersPerStake) {
    let row: number[];
    if(c.equalStakeTotals) {
      const lo = Math.max(...lower,Math.ceil(minTotal/s));
      const hi = Math.min(...upper);
      if(lo>hi) throw new Error('Les égalisations sont incompatibles avec les minimums.');
      row = Array(s).fill(pick(lo,hi,random));
    } else {
      const tentative = lower.map((l,i)=>pick(l,upper[i],random));
      row = sum(tentative)>=minTotal ? tentative : bounded(minTotal,tentative,upper,random);
    }
    return indices(p).map(()=>row.slice());
  }
  if(c.equalStakeTotals) {
    const lo = Math.max(...lower.map(l=>p*l),Math.ceil(minTotal*p/s));
    const hi = Math.min(...upper.map(u=>p*u));
    const possible = Array.from({length:Math.max(0,hi-lo+1)},(_,i)=>lo+i)
      .filter(n=>!c.equalPlayerTotals || (n*s)%p===0);
    if(!possible.length) throw new Error('Impossible d’égaliser les totaux des stakes avec ces paramètres.');
    const total = possible[pick(0,possible.length-1,random)];
    const rows = indices(p).map(()=>Array<number>(s).fill(0));
    for(let i=0;i<s;i++){
      const col = bounded(total,Array(p).fill(lower[i]),Array(p).fill(upper[i]),random);
      col.forEach((v,j)=>rows[j][i]=v);
    }
    // Rééquilibre les lignes par transferts dans une même colonne, donc sans changer les totaux des stakes.
    const target = c.equalPlayerTotals ? total*s/p : minTotal;
    const sums = rows.map(sum);
    for(const to of shuffle(indices(p),random)) {
      while(sums[to] < target) {
        const from = shuffle(indices(p),random).find(j=>j!==to && sums[j]>target);
        if(from===undefined) throw new Error('Impossible de satisfaire les minimums des joueurs.');
        const col = shuffle(indices(s),random).find(i=>rows[from][i]>rows[to][i]);
        if(col===undefined) throw new Error('Impossible de rééquilibrer les motivations.');
        const moved=Math.min(target-sums[to],sums[from]-target,rows[from][col]-lower[col],upper[col]-rows[to][col]);
        rows[from][col]-=moved; rows[to][col]+=moved;
        sums[from]-=moved; sums[to]+=moved;
      }
    }
    return rows;
  }
  if(c.equalPlayerTotals) {
    const target=pick(minTotal,maxTotal,random);
    return indices(p).map(()=>bounded(target,lower,upper,random));
  }
  return indices(p).map(()=>{
    const tentative=lower.map((l,i)=>pick(l,upper[i],random));
    return sum(tentative)>=minTotal ? tentative : bounded(minTotal,tentative,upper,random);
  });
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
  const c={...config}, W=c.motivation, minTotal=capMin(c), hasPositive=positive(c);
  if(c.minTwoIssues && c.issues<2) throw new Error('Z doit être au moins égal à 2.');
  if(c.zeroIssue && c.issues===1 && (hasPositive || minTotal>0)) throw new Error('Une issue unique ne peut pas être à zéro et porter une motivation positive.');
  let minIssues=c.minTwoIssues?2:1;
  if(c.zeroIssue && (hasPositive || (c.equalStakeTotals && minTotal>0))) minIssues=2;
  const issueCounts=indices(c.stakes).map(()=>c.equalIssues?c.issues:pick(minIssues,c.issues,random));
  if(c.zeroIssue && !c.equalIssues && minTotal>0 && W>0) {
    const need=Math.ceil(minTotal/W);
    let active=issueCounts.filter(n=>n>1).length;
    if(need>c.stakes) throw new Error('La motivation maximale W est trop faible pour les minimums.');
    for(const i of shuffle(indices(c.stakes),random)) {
      if(active>=need) break;
      if(issueCounts[i]===1 && c.issues>=2) { issueCounts[i]=pick(2,c.issues,random); active++; }
    }
  }
  const lower=issueCounts.map(()=>hasPositive?1:0);
  const upper=issueCounts.map(n=>c.zeroIssue && n===1?0:W);
  const totals=matrix(c,lower,upper,random);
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
    sum(values)<=c.motivation
    && (!c.zeroIssue || values.includes(0))
    && (!positive(c) || values.some(v=>v>0))
    && (!c.singlePositiveIssue || values.filter(v=>v>0).length===1)))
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
  if (!Number.isInteger(value) || value < 0 || value > board.config.motivation || board.bets[player]?.[stake]?.[issue] === undefined) return board;
  return { ...board, bets: board.bets.map((row, p) => p === player ? row.map((values, s) => s === stake ? values.map((n, i) => i === issue ? value : n) : values) : row) };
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
