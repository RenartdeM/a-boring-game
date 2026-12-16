<script lang="ts">
  import { BASE_CONFIG, createGame, setVote, setBet, clearVotes, results, validateConfig, respectsMotivation, type Config, type IssuesMode, type MotivationMode } from './game';
  let board = $state(createGame());
  let stakes = $state<number | undefined>(BASE_CONFIG.stakes);
  let issues = $state<number | undefined>(BASE_CONFIG.issues);
  let players = $state<number | undefined>(BASE_CONFIG.players);
  let motivation = $state<number | undefined>(BASE_CONFIG.motivation);
  let issuesMode = $state<IssuesMode>(BASE_CONFIG.issuesMode);
  let motivationMode = $state<MotivationMode>(BASE_CONFIG.motivationMode);
  let error = $state('');
  let outcome = $derived(results(board));
  let stakeIndices = $derived(Array.from({ length: board.config.stakes }, (_, i) => i));
  let budgetsMatch = $derived(respectsMotivation(board));

  function generate() {
    const config: Config = { stakes: stakes ?? NaN, issues: issues ?? NaN, players: players ?? NaN, issuesMode, motivation: motivation ?? NaN, motivationMode };
    if (!validateConfig(config)) { error = 'Vérifiez les quatre paramètres.'; return; }
    board = createGame(config);
    error = '';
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
  <form class="admin-controls" onsubmit={(e) => { e.preventDefault(); generate(); }}>
    <label>Stakes<input type="number" min="1" max="20" required bind:value={stakes} /></label>
    <div class="parameter-group">
      <label>Issues (X)<input type="number" min={issuesMode === 'random-max' ? 2 : 1} max="8" required bind:value={issues} /></label>
      <label class="mode-label">Distribution des issues<select bind:value={issuesMode} onchange={(e) => { if (e.currentTarget.value === 'random-max' && (issues ?? 0) < 2) issues = 2; }}>
        <option value="random-max">Aléatoire par stake (2 à X)</option>
        <option value="fixed">Identique par stake (X)</option>
      </select></label>
    </div>
    <label>Joueurs<input type="number" min="1" max="16" required bind:value={players} /></label>
    <div class="parameter-group">
      <label>Motivation (X)<input type="number" min="0" max="1000" required bind:value={motivation} /></label>
      <label class="mode-label">Distribution des motivations<select bind:value={motivationMode}>
        <option value="random-max">Budget aléatoire par stake (0 à X)</option>
        <option value="player-total">Budget total fixe par joueur (X)</option>
        <option value="stake-fixed">Budget fixe par stake (X)</option>
      </select></label>
    </div>
    <button type="submit">Générer / Randomize</button>
    <button class="secondary" type="button" onclick={() => board = clearVotes(board)}>Effacer les votes</button>
  </form>
  {#if error}<p role="alert" class="admin-error">{error}</p>{/if}
  {#if !budgetsMatch}<p role="status" class="admin-error">Les Bets modifiés manuellement ne respectent plus le budget du tirage.</p>{/if}
  <div class="board-heading">
    <h2>Tableau de jeu</h2>
    <p>Majorité stricte : {Math.floor(board.config.players / 2) + 1} / {board.config.players} votes</p>
  </div>
  <div class="board-scroll">
    <table class="game-board">
      <thead>
        <tr>
          <th rowspan="3" class="sticky score-col" scope="col">Points</th>
          <th rowspan="3" class="sticky player-col" scope="col">Joueur</th>
          {#each stakeIndices as s}
            <th colspan={board.issueCounts[s] * 2} scope="colgroup" class="stake-end">Stake {s + 1}</th>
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
                  <input class="bet" type="number" min="0" max={board.config.motivation} step="1" value={value}
                    aria-label={`Bet Player ${p + 1}, Stake ${s + 1}, Issue ${i + 1}`}
                    onchange={(e) => changeBet(e, p, s, i)} />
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
  <div class="admin-summary"><p>Score global : <strong>{outcome.scores.reduce((a, b) => a + b, 0)}</strong></p><p>{outcome.winners.filter(w => w !== null).length} / {board.config.stakes} stakes résolus</p></div>
</main>
