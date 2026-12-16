<script lang="ts">
  import { BASE_CONFIG, createGame, setVote, setBet, clearVotes, results, validateConfig, type Config } from './game';
  let board = $state(createGame());
  let stakes = $state<number | undefined>(BASE_CONFIG.stakes);
  let issues = $state<number | undefined>(BASE_CONFIG.issues);
  let players = $state<number | undefined>(BASE_CONFIG.players);
  let maxMotivation = $state<number | undefined>(BASE_CONFIG.maxMotivation);
  let error = $state('');
  let outcome = $derived(results(board));
  let stakeIndices = $derived(Array.from({ length: board.config.stakes }, (_, i) => i));
  let issueIndices = $derived(Array.from({ length: board.config.issues }, (_, i) => i));

  function generate() {
    const config: Config = { stakes: stakes ?? NaN, issues: issues ?? NaN, players: players ?? NaN, maxMotivation: maxMotivation ?? NaN };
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
    <label>Issues par stake<input type="number" min="1" max="8" required bind:value={issues} /></label>
    <label>Joueurs<input type="number" min="1" max="16" required bind:value={players} /></label>
    <label>Motivation max / joueur / issue<input type="number" min="0" max="1000" required bind:value={maxMotivation} /></label>
    <button type="submit">Générer / Randomize</button>
    <button class="secondary" type="button" onclick={() => board = clearVotes(board)}>Effacer les votes</button>
  </form>
  {#if error}<p role="alert" class="admin-error">{error}</p>{/if}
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
            <th colspan={board.config.issues * 2} scope="colgroup" class="stake-end">Stake {s + 1}</th>
          {/each}
        </tr>
        <tr>
          {#each stakeIndices as s}
            {#each issueIndices as i}
              <th colspan="2" scope="colgroup" class:winner={outcome.winners[s] === i} class:stake-end={i === board.config.issues - 1}>Issue {i + 1}<span class="vote-count">{outcome.counts[s][i]} vote(s){outcome.winners[s] === i ? ' · majorité' : ''}</span></th>
            {/each}
          {/each}
        </tr>
        <tr>
          {#each stakeIndices as s}
            {#each issueIndices as i}
              <th scope="col">Bet</th>
              <th scope="col" class:stake-end={i === board.config.issues - 1}>Vote</th>
            {/each}
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each board.bets as row, p}
          <tr>
            <td class="sticky score-col score">{outcome.scores[p]}</td>
            <th class="sticky player-col" scope="row">Player {p + 1}</th>
            {#each row as values, s}
              {#each values as value, i}
                <td class:winner={outcome.winners[s] === i}>
                  <input class="bet" type="number" min="0" max={board.config.maxMotivation} step="1" value={value}
                    aria-label={`Bet Player ${p + 1}, Stake ${s + 1}, Issue ${i + 1}`}
                    onchange={(e) => changeBet(e, p, s, i)} />
                </td>
                <td class:winner={outcome.winners[s] === i} class:stake-end={i === board.config.issues - 1}>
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
