// Moteur de jeu pur, indépendant de l'interface et du méta-jeu.
export type Config = {
  players: number; stakes: number; issues: number; motivation: number;
  minTwoIssues: boolean; equalIssues: boolean;
  minPlayerOne: boolean; minPlayerY: boolean; equalPlayerTotals: boolean;
  equalStakeTotals: boolean; equalIssueTotals: boolean; zeroIssue: boolean; positiveIssue: boolean;
  equalPlayersPerStake: boolean; singlePositiveIssue: boolean;
};
export type Board = { config: Config; issueCounts: number[]; bets: number[][][]; votes: (number | null)[][] };
export const BASE_CONFIG: Config = {
  players: 1, stakes: 1, issues: 1, motivation: 1,
  minTwoIssues: false, equalIssues: false,
  minPlayerOne: true, minPlayerY: false, equalPlayerTotals: false,
  equalStakeTotals: false, equalIssueTotals: false, zeroIssue: false, positiveIssue: true,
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

// Circulation à capacités entières et bornes inférieures.
type Edge = { to: number; rev: number; cap: number };
function issueBalancedBets(c: Config, issueCounts: number[], random: () => number): number[][][] {
  const p=c.players,s=c.stakes,budget=motivationBudget(c), min=capMin(c);
  const pos=positive(c);
  const targetByStake=issueCounts.map(n=>p*c.motivation/n);
  const oneByStake=issueCounts.map(n=>c.singlePositiveIssue || (c.zeroIssue && n===2));
  if(targetByStake.some(t=>!Number.isInteger(t))) throw new Error('Impossible : chaque nombre d’issues doit diviser le budget du stake.');
  if(budget===0) {
    if(min>0 || pos) throw new Error('Budget global insuffisant pour les minimums.');
    return indices(p).map(()=>issueCounts.map(n=>Array<number>(n).fill(0)));
  }
  // Chaque issue reçoit target points. Les arcs représentent les totaux joueur,
  // joueur/stake, puis joueur/issue. La circulation impose toutes les marges.
  const source=0, sink=1, playerBase=2, stakeBase=playerBase+p, issueBase=stakeBase+p*s;
  const offsets=[0]; for(const n of issueCounts) offsets.push(offsets[offsets.length-1]+n);
  const ss=issueBase+offsets[s], tt=ss+1, size=tt+1;
  const attempts = c.zeroIssue || c.singlePositiveIssue ? 160 : 1;
  for(let attempt=0;attempt<attempts;attempt++) {
    const g:Edge[][]=indices(size).map(()=>[]), balance=Array<number>(size).fill(0);
    function arc(u:number,v:number,cap:number):Edge {
      const e={to:v,rev:g[v].length,cap}; g[u].push(e); g[v].push({to:u,rev:g[u].length-1,cap:0}); return e;
    }
    function boundedArc(u:number,v:number,lo:number,hi:number) {
      balance[u]-=lo; balance[v]+=lo; return arc(u,v,hi-lo);
    }
    boundedArc(sink,source,budget,budget);
    for(const j of shuffle(indices(p),random)) {
      const lo=c.equalPlayerTotals?budget/p:min, hi=c.equalPlayerTotals?budget/p:budget;
      boundedArc(source,playerBase+j,lo,hi);
      for(const k of shuffle(indices(s),random)) {
        const lower=c.equalPlayersPerStake?c.motivation:pos?1:0;
        const upper=c.equalPlayersPerStake?c.motivation:budget;
        boundedArc(playerBase+j,stakeBase+j*s+k,lower,upper);
      }
    }
    const refs:(Edge|null)[][][]=indices(p).map(()=>issueCounts.map(n=>Array<Edge|null>(n).fill(null)));
    for(let k=0;k<s;k++){
      const n=issueCounts[k], target=targetByStake[k], one=oneByStake[k], players=shuffle(indices(p),random), issues=shuffle(indices(n),random);
      // En mode mono-issue, répartit les supports entre les issues avant le flux.
      const assignments=players.map((_,i)=>issues[i%n]);
      if(one && attempt%2===1 && !c.equalPlayersPerStake) {
        for(let i=n;i<p;i++) assignments[i]=issues[pick(0,n-1,random)];
      }
      for(let i=0;i<n;i++) boundedArc(issueBase+offsets[k]+i,sink,target,target);
      for(let r=0;r<p;r++){
        const j=players[r];
        const banned=c.zeroIssue? (attempt%2===0?issues[r%n]:pick(0,n-1,random)):-1;
        const allowed=one?[assignments[r]]:shuffle(indices(n).filter(i=>i!==banned),random);
        for(const i of allowed) refs[j][k][i]=arc(stakeBase+j*s+k,issueBase+offsets[k]+i,target);
      }
    }
    let need=0;
    for(let u=0;u<ss;u++) {
      if(balance[u]>0) { arc(ss,u,balance[u]); need+=balance[u]; }
      if(balance[u]<0) arc(u,tt,-balance[u]);
    }
    let sent=0;
    // Dinic : flux maximal par niveaux, pas de boucle point par point.
    while(sent<need) {
      const level=Array<number>(size).fill(-1), q=[ss]; level[ss]=0;
      for(let t=0;t<q.length;t++) for(const e of g[q[t]]) if(e.cap>0 && level[e.to]===-1) {level[e.to]=level[q[t]]+1;q.push(e.to);}
      if(level[tt]===-1)break;
      const next=Array<number>(size).fill(0);
      function send(u:number,amount:number):number{
        if(u===tt)return amount;
        for(;next[u]<g[u].length;next[u]++){
          const e=g[u][next[u]];
          if(e.cap>0 && level[e.to]===level[u]+1){
            const pushed=send(e.to,Math.min(amount,e.cap));
            if(pushed){e.cap-=pushed;g[e.to][e.rev].cap+=pushed;return pushed;}
          }
        }
        return 0;
      }
      let pushed=0; while(sent<need && (pushed=send(ss,need-sent))>0) sent+=pushed;
    }
    if(sent===need) {
      const bets=refs.map(row=>row.map((values,k)=>values.map(e=>e?targetByStake[k]-e.cap:0)));
      // Mélange par cycles de transferts : conserve chaque total de ligne et
      // d’issue, et les zéros imposés, sans privilégier une solution extrême du flux.
      for(let k=0;k<s;k++){
        if(oneByStake[k]) continue;
        const n=issueCounts[k], target=targetByStake[k], count=p+n, steps=Math.min(80,p*n*3);
        for(let t=0;t<steps;t++){
          const start=pick(0,p-1,random), i=pick(0,n-1,random);
          if(!refs[start][k][i] || bets[start][k][i]>=target) continue;
          const root=p+i, prev=Array<number>(count).fill(-1), q=[root];prev[root]=root;
          for(let head=0;head<q.length && prev[start]===-1;head++){
            const u=q[head];
            const neighbors=u<p
              ? indices(n).filter(j=>refs[u][k][j] && bets[u][k][j]<target).map(j=>p+j)
              : indices(p).filter(j=>bets[j][k][u-p]>0 && !(u===root && j===start));
            for(const v of shuffle(neighbors,random)) if(prev[v]===-1){prev[v]=u;q.push(v);}
          }
          if(prev[start]===-1)continue;
          const moves=[{j:start,i,sign:1}];
          for(let v=start;v!==root;v=prev[v]){
            const u=prev[v];
            moves.push(u<p?{j:u,i:v-p,sign:1}:{j:v,i:u-p,sign:-1});
          }
          const cap=Math.min(...moves.map(m=>m.sign===1?target-bets[m.j][k][m.i]:bets[m.j][k][m.i]));
          if(cap<=0)continue;
          const amount=pick(1,cap,random);
          for(const m of moves) bets[m.j][k][m.i]+=m.sign*amount;
        }
      }
      return bets;
    }
  }
  throw new Error('Aucun tirage compatible trouvé avec ces contraintes. Essayez de régénérer ou d’assouplir une contrainte.');
}

// Les tailles de stake sont tirées parmi les diviseurs admissibles,
// avec exactement Y*Z issues au total. DP de faisabilité des sommes.
function balancedIssueCounts(c: Config, minimum: number, random: () => number): number[] {
  const total=issueBudget(c), stakeBudget=c.players*c.motivation;
  const max=total-(c.stakes-1)*minimum;
  const possible=indices(max-minimum+1).map(i=>i+minimum).filter(n=>{
    if(c.equalIssues && n!==c.issues) return false;
    if(stakeBudget===0) return true;
    if(stakeBudget%n!==0) return false;
    if(c.zeroIssue && (n===1 || c.players===1)) return false;
    const one=c.singlePositiveIssue || (c.zeroIssue && n===2);
    return !one || (c.players>=n && (!(c.equalPlayersPerStake || (c.stakes===1 && c.equalPlayerTotals)) || c.players%n===0));
  });
  const dp=indices(c.stakes+1).map(()=>Array<boolean>(total+1).fill(false));
  dp[0][0]=true;
  for(let k=1;k<=c.stakes;k++) for(let t=0;t<=total;t++)
    dp[k][t]=possible.some(n=>t>=n && dp[k-1][t-n]);
  if(!dp[c.stakes][total]) throw new Error('Impossible : aucun partage des issues ne respecte le budget entier par stake et les contraintes cochées.');
  const counts:number[]=[];
  let left=total;
  for(let k=c.stakes;k>0;k--){
    const valid=possible.filter(n=>left>=n && dp[k-1][left-n]);
    const n=valid[pick(0,valid.length-1,random)];counts.push(n);left-=n;
  }
  return counts;
}

export const RULE_KEYS = ['minTwoIssues','equalIssues','minPlayerOne','minPlayerY','equalPlayerTotals','equalStakeTotals','equalIssueTotals','zeroIssue','positiveIssue','equalPlayersPerStake','singlePositiveIssue'] as const;
export type RuleKey = typeof RULE_KEYS[number];
const minimumIssues = (c: Config) => c.minTwoIssues || (c.zeroIssue && (positive(c) || ((c.equalStakeTotals || c.equalIssueTotals) && motivationBudget(c)>0))) ? 2 : 1;

// Diagnostic déterministe : ne génère ni motivations ni votes.
export function configConflict(c: Config): string | null {
  if(!validateConfig(c)) return 'Vérifiez les quatre paramètres : des valeurs entières dans les limites autorisées sont nécessaires.';
  const min=minimumIssues(c), budget=motivationBudget(c), stakeBudget=c.players*c.motivation;
  if(c.issues<min) return 'Le budget d’issues ne permet pas de garantir au moins 2 issues par stake.';
  if(c.zeroIssue && c.issues===1 && budget>0) return 'Avec une seule issue par stake, imposer un zéro à chaque joueur empêche de distribuer les points.';
  if(budget<c.players*Math.max(capMin(c),positive(c)?c.stakes:0)) return 'Budget de motivation insuffisant pour les minimums imposés aux joueurs.';
  if(c.equalIssueTotals) {
    if(budget>0 && c.zeroIssue && c.players===1) return 'Avec un seul joueur, imposer une issue à zéro contredit l’égalité des totaux positifs par issue.';
    if(c.equalIssues || c.issues===min) {
      const n=c.issues;
      if(stakeBudget%n!==0) return `Chaque stake contient ${stakeBudget} points : impossible de les partager également entre ${n} issues entières.`;
      const one=c.singlePositiveIssue || (c.zeroIssue && n===2);
      if(budget>0 && one && c.players<n) return `Il faut au moins ${n} joueurs pour alimenter ${n} issues avec une seule issue positive par joueur.`;
      if(budget>0 && one && (c.equalPlayersPerStake || (c.stakes===1 && c.equalPlayerTotals)) && c.players%n!==0) return `Avec une seule issue positive et des motivations individuelles égales, ${c.players} joueurs ne peuvent pas être répartis également entre ${n} issues.`;
    }
    try { balancedIssueCounts(c,min,()=>0); }
    catch { return `Aucune répartition de ${issueBudget(c)} issues entre ${c.stakes} stakes ne respecte le budget entier de ${stakeBudget} points par stake et les contraintes cochées.`; }
  }
  return null;
}

function disableRule(c: Config, key: RuleKey): Config {
  const d={...c,[key]:false};
  if(key==='minTwoIssues')d.equalIssues=false;
  if(key==='minPlayerOne'){d.minPlayerY=false;d.equalPlayerTotals=false;}
  if(key==='minPlayerY')d.equalPlayerTotals=false;
  if(key==='equalStakeTotals')d.equalIssueTotals=false;
  if(key==='positiveIssue'){d.equalPlayersPerStake=false;d.singlePositiveIssue=false;}
  return d;
}
function enabledParent(c: Config, key: RuleKey): boolean {
  if(key==='equalIssues')return c.minTwoIssues;
  if(key==='minPlayerY')return c.minPlayerOne;
  if(key==='equalPlayerTotals')return c.minPlayerY;
  if(key==='equalIssueTotals')return c.equalStakeTotals;
  if(key==='singlePositiveIssue'||key==='equalPlayersPerStake')return c.positiveIssue;
  return true;
}
export function ruleConflicts(c: Config): Partial<Record<RuleKey,string>> {
  const warnings:Partial<Record<RuleKey,string>>={};
  if(!validateConfig(c))return warnings;
  const current=configConflict(c);
  if(current){
    // Réduit à un noyau de contraintes incompatible. Les cases sélectionnées
    // restent modifiables ; un autre noyau peut apparaître après correction.
    let core={...c};
    for(const key of RULE_KEYS) if(core[key]){
      const trial=disableRule(core,key);
      if(configConflict(trial))core=trial;
    }
    for(const key of RULE_KEYS) if(core[key])warnings[key]=current;
  } else {
    for(const key of RULE_KEYS) if(!c[key] && enabledParent(c,key)){
      const trial={...c,[key]:true};
      if(key==='minTwoIssues' && trial.issues<2)trial.issues=2;
      const conflict=configConflict(trial);
      if(conflict)warnings[key]=conflict;
    }
  }
  return warnings;
}

export function createGame(config: Config = BASE_CONFIG, random = Math.random): Board {
  const problem=configConflict(config);
  if(problem) throw new Error(problem);
  const c={...config, equalStakeTotals: config.equalStakeTotals || config.equalIssueTotals}, budget=motivationBudget(c), hasPositive=positive(c);
  // Z est une moyenne : on distribue exactement Y*Z issues.
  // Un stake existe avec au moins une issue ; certaines règles exigent deux issues.
  const minIssues=minimumIssues(c);
  if(c.issues<minIssues) throw new Error('Budget global d’issues insuffisant : ces contraintes exigent au moins 2 issues par stake.');
  if(c.zeroIssue && c.issues===1 && budget>0) throw new Error('Aucun stake ne peut recevoir de motivation : toutes les issues devraient être à zéro.');
  const issueCounts=c.equalIssueTotals ? balancedIssueCounts(c,minIssues,random)
    : c.equalIssues ? Array<number>(c.stakes).fill(c.issues)
    : distribute(issueBudget(c)-minIssues*c.stakes,c.stakes,random).map(n=>n+minIssues);
  const active=issueCounts.map(n=>!c.zeroIssue || n>1);
  if(c.equalIssueTotals) {
    const bets=issueBalancedBets(c,issueCounts,random);
    return {config:c,issueCounts,bets,votes:indices(c.players).map(()=>Array<number|null>(c.stakes).fill(null))};
  }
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
  const issueTotals=board.issueCounts.map((n,s)=>indices(n).map(i=>sum(board.bets.map(row=>row[s][i]))));
  return board.bets.every(row=>row.every(values=>
    values.every(v=>Number.isInteger(v) && v>=0)
    && (!c.zeroIssue || values.includes(0))
    && (!positive(c) || values.some(v=>v>0))
    && (!c.singlePositiveIssue || values.filter(v=>v>0).length===1)))
    && sum(rows)===motivationBudget(c)
    && rows.every(v=>v>=capMin(c))
    && (!c.equalPlayerTotals || rows.every(v=>v===rows[0]))
    && (!c.equalStakeTotals || cols.every(v=>v===cols[0]))
    && (!c.equalIssueTotals || issueTotals.every(row=>row.every(v=>v===row[0])))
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



