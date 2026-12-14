<script lang="ts">
  import { createGame, applyAction, RATINGS, IMPROVEMENTS, type GameAction } from './game';
  let state = $state(createGame());
  function dispatch(action: GameAction) {
    state = applyAction(state, action);
  }
</script>

<main>
  {#if state.phase === 'playing'}
    <button type="button" onclick={() => dispatch({ type: 'click' })}>Gagner</button>
  {:else}
    <section class="survey">
      <h1>Vous avez gagné.</h1>
      <h2 id="survey-question">Êtes-vous satisfait de votre expérience ?</h2>
      <div class="stars" role="group" aria-labelledby="survey-question">
        {#each RATINGS as rating}
          <button
            type="button"
            class="star"
            class:filled={state.rating !== null && rating <= state.rating}
            aria-label={rating === 1 ? '1 étoile' : `${rating} étoiles`}
            aria-pressed={state.rating === rating}
            onclick={() => dispatch({ type: 'rate', rating })}
          >★</button>
        {/each}
      </div>
      {#if state.rating !== null}
        <div class="answer">
          {#if state.rating >= 4}
            <p>Ravis que le jeu vous ait plu.</p>
            <button type="button" onclick={() => dispatch({ type: 'replay' })}>Rejouer</button>
          {:else}
            <p>Que pourrions-nous améliorer ?</p>
            <div class="improvements" role="group" aria-label="Améliorations proposées">
              {#each IMPROVEMENTS as option}
                <button type="button" class="choice"
                  aria-pressed={state.improvement === option.id}
                  onclick={() => dispatch({ type: 'choose-improvement', improvement: option.id })}
                >{option.label}</button>
              {/each}
            </div>
            {#if state.improvement !== null}
              <small role="status">Proposition sélectionnée. Cette règle n’est pas encore disponible.</small>
            {/if}
          {/if}
        </div>
      {/if}
    </section>
  {/if}
</main>
