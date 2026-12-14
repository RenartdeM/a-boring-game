// Moteur de jeu indépendant de l'interface et du DOM.
export const VERSION = '0.0.2';
export const RATINGS = [1, 2, 3, 4, 5] as const;
export type Rating = typeof RATINGS[number];

export const IMPROVEMENTS = [
  { id: 'players', label: 'Ajouter un joueur' },
  { id: 'difficulty', label: 'Rendre le clic plus difficile' },
  { id: 'issues', label: 'Ajouter des choix (issues)' },
  { id: 'stakes', label: 'Ajouter des boutons (stakes)' },
] as const;
export type Improvement = typeof IMPROVEMENTS[number]['id'];

export type GameState =
  | { phase: 'playing' }
  | { phase: 'won'; rating: Rating | null; improvement: Improvement | null };

export type GameAction =
  | { type: 'click' }
  | { type: 'rate'; rating: Rating }
  | { type: 'replay' }
  | { type: 'choose-improvement'; improvement: Improvement };

export function createGame(): GameState {
  return { phase: 'playing' };
}

export function applyAction(state: GameState, action: GameAction): GameState {
  if (state.phase === 'playing') {
    return action.type === 'click'
      ? { phase: 'won', rating: null, improvement: null }
      : state;
  }
  switch (action.type) {
    case 'rate':
      return { ...state, rating: action.rating, improvement: null };
    case 'replay':
      return state.rating !== null && state.rating >= 4 ? createGame() : state;
    case 'choose-improvement':
      return state.rating !== null && state.rating <= 3
        ? { ...state, improvement: action.improvement }
        : state;
    default:
      return state;
  }
}
