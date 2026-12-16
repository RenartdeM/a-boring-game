<script lang="ts">
  import { createGame, setVote, setBet, clearVotes, results, configConflict, ruleConflicts, respectsMotivation, issueBudget, motivationBudget, type Config, type ScoringMode } from './game';
  const ADMIN_DEFAULT: Config = {
    players: 3, stakes: 3, issues: 3, motivation: 5,
    minTwoIssues: true, equalIssues: true,
    minPlayerOne: true, minPlayerY: true, equalPlayerTotals: true,
    equalStakeTotals: true, equalIssueTotals: false, zeroIssue: true, positiveIssue: true,
    equalPlayersPerStake: true, singlePositiveIssue: false
  };
  let board = $state(createGame(ADMIN_DEFAULT));
  let stakes = $state<number | undefined>(ADMIN_DEFAULT.stakes);
  let issues = $state<number | undefined>(ADMIN_DEFAULT.issues);
  let players = $state<number | undefined>(ADMIN_DEFAULT.players);
  let motivation = $state<number | undefined>(ADMIN_DEFAULT.motivation);
  let rules = $state({ ...ADMIN_DEFAULT });
  let error = $state('');
  let errorFor = $state('');
  let proposed: Config = $derived({ ...rules, stakes: stakes ?? NaN, issues: issues ?? NaN, players: players ?? NaN, motivation: motivation ?? NaN });
  let conflict = $derived(configConflict(proposed));
  let warnings = $derived(ruleConflicts(proposed));
  let configKey = $derived(JSON.stringify(proposed));
  let boardPending = $derived(configKey !== JSON.stringify(board.config));
  let editMotivations = $state(false);
  let victoryMethod = $state<'weighted' | 'vote'>('vote');
  let includeUnexpressed = $state(true);
  let scoringMode: ScoringMode = $derived(victoryMethod === 'weighted' ? 'weighted' : includeUnexpressed ? 'absolute' : 'expressed');
  let outcome = $derived(results(board, scoringMode));
  let stakeIndices = $derived(Array.from({ length: board.config.stakes }, (_, i) => i));
  let budgetsMatch = $derived(respectsMotivation(board));
  // Une échelle commune à tout le tableau conserve les comparaisons entre joueurs.
  let dotUnit = $derived(Math.max(1, Math.ceil(Math.max(0, ...board.bets.flat(2)) / 25)));

  function generate() {
    if (conflict) return;
    try { board = createGame(proposed); error = ''; }
    catch (e) { errorFor = configKey; error = e instanceof Error ? e.message : 'Aucun tirage trouvé.'; }
  }
  function changeBet(event: Event, p: number, s: number, i: number) {
    const input = event.currentTarget as HTMLInputElement;
    board = setBet(board, p, s, i, input.valueAsNumber);
    input.value = String(board.bets[p][s][i]);
  }
</script>

<main class="admin">
  <header class="admin-header">
    <div><h1>A Boring Game</h1><p>Mode admin · laboratoire de règles</p></div>
    <a class="back-link" href="./">Méta-jeu</a>
  </header>
  <form class="admin-controls constraints-controls" onsubmit={(e) => { e.preventDefault(); generate(); }}>
    <div class="basic-parameters">
      <label>Joueurs (X)<input type="number" min="1" max="16" required bind:value={players} /></label>
      <label>Stakes (Y)<input type="number" min="1" max="20" required bind:value={stakes} /></label>
      <label>Nombre moyen d’issues par stake (Z)<input type="number" min={rules.minTwoIssues ? 2 : 1} max="8" required bind:value={issues} /></label>
      <label>Motivation moyenne par joueur et par stake (W)<input type="number" min="0" max="1000" required bind:value={motivation} /></label>
    </div>
    <div class="rule-columns">
      <fieldset class="rule-fieldset">
        <legend>Issues</legend>
        <label class="rule-check" class:rule-conflict={!!warnings.minTwoIssues} title={warnings.minTwoIssues}><input type="checkbox" aria-invalid={!!warnings.minTwoIssues} bind:checked={rules.minTwoIssues} onchange={(e)=>{if(e.currentTarget.checked && (issues ?? 0)<2) issues=2; if(!e.currentTarget.checked) rules.equalIssues=false;}} />Au moins 2 issues par stake</label>
        <div class="nested-rules">
          <label class="rule-check" class:rule-conflict={!!warnings.equalIssues} title={warnings.equalIssues}><input type="checkbox" aria-invalid={!!warnings.equalIssues} bind:checked={rules.equalIssues} disabled={!rules.minTwoIssues} />Même nombre d’issues par stake (Z)</label>
        </div>
      </fieldset>
      <fieldset class="rule-fieldset motivation-rules">
        <legend>Motivation</legend>
        <div class="rule-stack">
        <label class="rule-check" class:rule-conflict={!!warnings.minPlayerOne} title={warnings.minPlayerOne}><input type="checkbox" aria-invalid={!!warnings.minPlayerOne} bind:checked={rules.minPlayerOne} onchange={(e)=>{if(!e.currentTarget.checked){rules.minPlayerY=false;rules.equalPlayerTotals=false;}}} />Minimum 1 point au total par joueur</label>
        <div class="nested-rules">
          <label class="rule-check" class:rule-conflict={!!warnings.minPlayerY} title={warnings.minPlayerY}><input type="checkbox" aria-invalid={!!warnings.minPlayerY} bind:checked={rules.minPlayerY} disabled={!rules.minPlayerOne} onchange={(e)=>{if(!e.currentTarget.checked) rules.equalPlayerTotals=false;}} />Minimum Y points au total par joueur</label>
          <div class="nested-rules">
            <label class="rule-check" class:rule-conflict={!!warnings.equalPlayerTotals} title={warnings.equalPlayerTotals}><input type="checkbox" aria-invalid={!!warnings.equalPlayerTotals} bind:checked={rules.equalPlayerTotals} disabled={!rules.minPlayerY} />Même motivation totale pour chaque joueur</label>
          </div>
        </div>
        <label class="rule-check" class:rule-conflict={!!warnings.equalStakeTotals} title={warnings.equalStakeTotals}><input type="checkbox" aria-invalid={!!warnings.equalStakeTotals} bind:checked={rules.equalStakeTotals} onchange={(e)=>{if(!e.currentTarget.checked) rules.equalIssueTotals=false;}} />Même motivation totale (tous joueurs) sur chaque stake</label>
        <div class="nested-rules">
          <label class="rule-check" class:rule-conflict={!!warnings.equalIssueTotals} title={warnings.equalIssueTotals}><input type="checkbox" aria-invalid={!!warnings.equalIssueTotals} bind:checked={rules.equalIssueTotals} disabled={!rules.equalStakeTotals} />Même motivation totale par issue au sein de chaque stake</label>
        </div>
        </div>
        <div class="rule-stack">
        <label class="rule-check" class:rule-conflict={!!warnings.zeroIssue} title={warnings.zeroIssue}><input type="checkbox" aria-invalid={!!warnings.zeroIssue} bind:checked={rules.zeroIssue} />Au moins une issue à zéro par stake et par joueur</label>
        <label class="rule-check" class:rule-conflict={!!warnings.positiveIssue} title={warnings.positiveIssue}><input type="checkbox" aria-invalid={!!warnings.positiveIssue} bind:checked={rules.positiveIssue} onchange={(e)=>{if(!e.currentTarget.checked){rules.equalPlayersPerStake=false;rules.singlePositiveIssue=false;}}} />Au moins une issue positive par stake et par joueur</label>
        <div class="nested-rules">
          <label class="rule-check" class:rule-conflict={!!warnings.equalPlayersPerStake} title={warnings.equalPlayersPerStake}><input type="checkbox" aria-invalid={!!warnings.equalPlayersPerStake} bind:checked={rules.equalPlayersPerStake} disabled={!rules.positiveIssue} />Même motivation par joueur sur un stake donné</label>
          <label class="rule-check" class:rule-conflict={!!warnings.singlePositiveIssue} title={warnings.singlePositiveIssue}><input type="checkbox" aria-invalid={!!warnings.singlePositiveIssue} bind:checked={rules.singlePositiveIssue} disabled={!rules.positiveIssue} />Une seule issue positive par stake et par joueur</label>
        </div>
        </div>
      </fieldset>
    </div>
    <div class="admin-bottom">
    <div class="admin-actions">
      <button type="submit" disabled={conflict !== null}>Générer / Randomize</button>
      <button class="secondary" type="button" onclick={() => board = clearVotes(board)}>Effacer les votes</button>
    </div>
    <p class="budget-summary">Budget : <strong>{(stakes ?? 0) * (issues ?? 0)}</strong> issues (Y × Z) · <strong>{(players ?? 0) * (stakes ?? 0) * (motivation ?? 0)}</strong> points (X × Y × W)</p>
    </div>
    {#if conflict}<p class="config-diagnostic" role="status"><strong>Configuration incompatible :</strong> {conflict} Les options concernées sont en rouge.</p>
    {:else if Object.keys(warnings).length}<p class="config-diagnostic optional-diagnostic" role="status">Les options en rouge seraient incompatibles avec les réglages actuels. Survolez-les pour voir la raison.</p>{/if}
  </form>
  {#if error && errorFor === configKey}<p role="alert" class="admin-error">Dernier tirage : {error}</p>{/if}
  {#if !budgetsMatch}<p role="status" class="admin-error">Les Bets modifiés manuellement ne respectent plus les contraintes du tirage.</p>{/if}
  <div class="board-toolbar">
  <div class="scoring-options" role="group" aria-label="Calcul des points de victoire">
    <label for="victory-method">Calcul des points de victoire</label>
    <select id="victory-method" bind:value={victoryMethod}>
      <option value="weighted">Pondération</option>
      <option value="vote">Vote (majorité des votes exprimés)</option>
    </select>
    {#if victoryMethod === 'vote'}
      <label class="edit-motivations"><input type="checkbox" bind:checked={includeUnexpressed} /> Majorité incluant les votes non exprimés</label>
    {/if}
  </div>
  <label class="edit-motivations"><input type="checkbox" bind:checked={editMotivations} /> Modifier les motivations</label>
  </div>
  <div class="board-heading">
    <h2>Tableau de jeu{#if boardPending}<span class="previous-board"> · réglages non appliqués</span>{/if}</h2>
    <p>Motivation : <span class="motivation-key" aria-hidden="true">●</span> = {dotUnit} {dotUnit === 1 ? 'point' : 'points'}{dotUnit > 1 ? ' (point partiel possible)' : ''} · {scoringMode === 'weighted' ? 'Bet × nombre de votes' : scoringMode === 'absolute' ? `Majorité stricte : ${Math.floor(board.config.players / 2) + 1} / ${board.config.players} votes` : 'Majorité stricte des votes exprimés'}</p>
  </div>
  <div class="board-scroll">
    <table class="game-board">
      <thead>
        <tr>
          <th rowspan="3" class="sticky score-col" scope="col">Points</th>
          <th rowspan="3" class="sticky player-col" scope="col">Joueur</th>
          {#each stakeIndices as s}
            <th colspan={board.issueCounts[s] * 2} scope="colgroup" class="stake-end">Stake {s + 1}{#if scoringMode === 'expressed'}<span class="vote-count">Majorité : {outcome.expressed[s] === 0 ? '—' : `${outcome.thresholds[s]} / ${outcome.expressed[s]}`}</span>{/if}</th>
          {/each}
        </tr>
        <tr>
          {#each stakeIndices as s}
            {#each Array.from({ length: board.issueCounts[s] }, (_, i) => i) as i}
              <th colspan="2" scope="colgroup" class:winner={outcome.winners[s] === i} class:stake-end={i === board.issueCounts[s] - 1}>Issue {i + 1}<span class="vote-count">{outcome.counts[s][i]} vote(s){outcome.winners[s] === i ? ' · majorité' : ''}</span></th>
            {/each}
          {/each}
        </tr>
        <tr>
          {#each stakeIndices as s}
            {#each Array.from({ length: board.issueCounts[s] }, (_, i) => i) as i}
              <th scope="col">Bet</th>
              <th scope="col" class:stake-end={i === board.issueCounts[s] - 1}>Vote</th>
            {/each}
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each board.bets as row, p}
          <tr>
            <td class="sticky score-col score">{outcome.scores[p]}</td>
            <th class="sticky player-col" scope="row">Player {p + 1}<span class="vote-count">Motivation : {row.flat().reduce((a, b) => a + b, 0)}</span></th>
            {#each row as values, s}
              {#each values as value, i}
                <td class:winner={outcome.winners[s] === i}>
                  {#if editMotivations}
                  <input class="bet" type="number" min="0" max={motivationBudget(board.config)} step="1" value={value}
                    aria-label={`Bet Player ${p + 1}, Stake ${s + 1}, Issue ${i + 1}`}
                    onchange={(e) => changeBet(e, p, s, i)} />
                  {/if}
                  <div class="motivation-dots" class:with-editor={editMotivations} role="img" aria-label={`${value} points de motivation`} title={`${value} points de motivation`}>
                    {#each Array.from({length: Math.ceil(value / dotUnit)}, (_, k) => k) as k}
                      <span class="motivation-dot" aria-hidden="true" style:--fill={Math.min(100, (value - k * dotUnit) / dotUnit * 100) + '%'}></span>
                    {/each}
                  </div>
                </td>
                <td class:winner={outcome.winners[s] === i} class:stake-end={i === board.issueCounts[s] - 1}>
                  <input class="vote-radio" type="radio" name={`vote-${p}-${s}`} checked={board.votes[p][s] === i}
                    aria-label={`Vote Player ${p + 1}, Stake ${s + 1}, Issue ${i + 1}`}
                    onchange={() => board = setVote(board, p, s, i)} />
                </td>
              {/each}
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <div class="admin-summary"><p>Issues distribuées : <strong>{board.issueCounts.reduce((a,b)=>a+b,0)} / {issueBudget(board.config)}</strong></p><p>Motivation distribuée : <strong>{board.bets.flat(2).reduce((a,b)=>a+b,0)} / {motivationBudget(board.config)}</strong></p><p>Score global : <strong>{outcome.scores.reduce((a, b) => a + b, 0)}</strong></p>{#if scoringMode === 'weighted'}<p>{outcome.expressed.reduce((a,b)=>a+b,0)} / {board.config.players * board.config.stakes} votes exprimés</p>{:else}<p>{outcome.winners.filter(w => w !== null).length} / {board.config.stakes} stakes résolus</p>{/if}</div>
</main>
