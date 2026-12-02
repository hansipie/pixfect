/** Image-set state (User Story 3): members, the active member, per-member results, shared palette. */
import type { Palette, ResultImage, SourceImage } from '../../core/types';

export interface SetState {
  members: SourceImage[];
  activeId: string | null;
  results: Map<string, ResultImage>;
  palette: Palette | null;
}

export type SetAction =
  | { type: 'set-loaded'; members: SourceImage[] }
  | { type: 'set-select'; id: string }
  | { type: 'set-results'; results: ResultImage[]; palette?: Palette }
  | { type: 'set-clear' };

export function initialSetState(): SetState {
  return { members: [], activeId: null, results: new Map(), palette: null };
}

export function setReducer(state: SetState, action: SetAction): SetState {
  switch (action.type) {
    case 'set-loaded':
      return {
        members: action.members,
        activeId: action.members[0]?.id ?? null,
        results: new Map(),
        palette: null,
      };
    case 'set-select':
      return state.members.some((m) => m.id === action.id)
        ? { ...state, activeId: action.id }
        : state;
    case 'set-results':
      return {
        ...state,
        results: new Map(action.results.map((r) => [r.sourceId, r])),
        palette: action.palette ?? state.palette,
      };
    case 'set-clear':
      return initialSetState();
  }
}
