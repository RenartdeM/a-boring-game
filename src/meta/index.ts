// Le méta-jeu orchestre le moteur, le questionnaire et les futures règles.
import { createGame as createBoard, setVote, results, type Board } from '../game';
export const VERSION = '0.0.15';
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
  | { phase: 'playing'; board: Board }
  | { phase: 'won'; board: Board; rating: Rating | null; improvement: Improvement | null };

export type GameAction =
  | { type: 'click' }
  | { type: 'rate'; rating: Rating }
  | { type: 'replay' }
  | { type: 'choose-improvement'; improvement: Improvement };

export function createGame(): GameState {
  return { phase: 'playing', board: createBoard() };
}

export function applyAction(state: GameState, action: GameAction): GameState {
  if (state.phase === 'playing') {
    if (action.type !== 'click') return state;
    const board = setVote(state.board, 0, 0, 0);
    return results(board).resolved ? { phase: 'won', board, rating: null, improvement: null } : { phase: 'playing', board };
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
