// Moteur de jeu indépendant de l'interface et du DOM.
export const VERSION = '0.0.1';

export type GameState = 'playing' | 'won';
export type GameAction = { type: 'click' };

export function createGame(): GameState {
  return 'playing';
}

export function applyAction(state: GameState, action: GameAction): GameState {
  if (state === 'playing' && action.type === 'click') return 'won';
  return state;
}
