<script lang="ts">
  import { createGame, applyAction } from './game';
  let state = $state(createGame());
</script>

<main>
  {#if state === 'playing'}
    <button type="button" onclick={() => state = applyAction(state, { type: 'click' })}>Gagner</button>
  {:else}
    <h1 role="status">Vous avez gagné.</h1>
  {/if}
</main>
