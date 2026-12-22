/**
 * Blend In: the rules, as pure functions over one room's state. The state holds the secrets
 * (who the chameleon is, which word), so it never leaves the server: players only ever get
 * `viewFor(state, theirId)`.
 */
import { BOARD_WORDS, TOPICS, topicById, type Lang } from './topics';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 10;
export const MAX_NAME = 16;
export const MAX_CLUE = 24;

/** clues → vote → (guess, if the chameleon was caught) → reveal → clues … */
export type Phase = 'lobby' | 'clues' | 'vote' | 'guess' | 'reveal';
/** escaped: nobody, or the wrong player, was accused. guessed: caught, but named the word. */
export type Outcome = 'escaped' | 'guessed' | 'caught';
export type Notice = 'chameleon_left' | 'too_few' | null;

export type Player = { id: string; name: string; tokenHash: string; score: number };

export type Round = {
  number: number;
  topic: string;
  secret: number;
  chameleon: string;
  /** Everyone playing this round, in clue order. People who join midway wait for the next one. */
  order: string[];
  turn: number;
  /** null: the host skipped them. */
  clues: Record<string, string | null>;
  votes: Record<string, string>;
  accused: string | null;
  guess: number | null;
  outcome: Outcome | null;
};

export type RoomState = {
  lang: Lang;
  phase: Phase;
  host: string;
  players: Player[];
  round: Round | null;
  usedTopics: string[];
  notice: Notice;
};

export type Action =
  | { type: 'start' }
  | { type: 'clue'; text: string }
  | { type: 'skip'; player: string }
  | { type: 'vote'; player: string }
  | { type: 'close_vote' }
  | { type: 'guess'; word: number }
  | { type: 'remove'; player: string };

export type ErrorCode =
  | 'bad_name' | 'name_taken' | 'room_full' | 'not_in_room' | 'host_only' | 'too_few_players'
  | 'wrong_phase' | 'not_your_turn' | 'bad_clue' | 'clue_on_board' | 'clue_repeated' | 'bad_vote' | 'no_votes'
  | 'bad_request';

export class RuleError extends Error {
  constructor(public code: ErrorCode) {
    super(code);
  }
}

/** Integer in [0, n). Injected so the rules can be tested. */
export type Rand = (n: number) => number;

const clean = (s: string) => s.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim();
/** For comparing words: ignores case, accents, spaces and punctuation. */
const fold = (s: string) => s.normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();

function cleanName(raw: string) {
  const name = clean(raw);
  if (!name || name.length > MAX_NAME) throw new RuleError('bad_name');
  return name;
}

export function createRoom(lang: Lang, host: { id: string; name: string; tokenHash: string }): RoomState {
  return {
    lang,
    phase: 'lobby',
    host: host.id,
    players: [{ ...host, name: cleanName(host.name), score: 0 }],
    round: null,
    usedTopics: [],
    notice: null,
  };
}

export function join(state: RoomState, p: { id: string; name: string; tokenHash: string }): RoomState {
  const name = cleanName(p.name);
  if (state.players.length >= MAX_PLAYERS) throw new RuleError('room_full');
  if (state.players.some((x) => x.name.toLowerCase() === name.toLowerCase())) throw new RuleError('name_taken');
  return { ...state, players: [...state.players, { ...p, name, score: 0 }] };
}

/** Applies a player's action. Throws RuleError when it isn't allowed. Never mutates `prev`. */
export function act(prev: RoomState, actor: string, action: Action, rand: Rand): RoomState {
  const state = structuredClone(prev);
  if (!state.players.some((p) => p.id === actor)) throw new RuleError('not_in_room');
  const hostOnly = () => {
    if (state.host !== actor) throw new RuleError('host_only');
  };
  const inPhase = (phase: Phase): Round => {
    if (state.phase !== phase || !state.round) throw new RuleError('wrong_phase');
    return state.round;
  };

  switch (action.type) {
    case 'start':
      hostOnly();
      if (state.phase !== 'lobby' && state.phase !== 'reveal') throw new RuleError('wrong_phase');
      startRound(state, rand);
      return state;

    case 'clue': {
      const r = inPhase('clues');
      if (r.order[r.turn] !== actor) throw new RuleError('not_your_turn');
      const text = clean(action.text);
      const folded = fold(text);
      if (!folded || text.length > MAX_CLUE) throw new RuleError('bad_clue');
      // Any word on the board is refused, not just the secret one: refusing only the secret
      // would tell the chameleon what it is.
      if (topicById(r.topic)!.words[state.lang].some((w) => fold(w) === folded)) throw new RuleError('clue_on_board');
      if (Object.values(r.clues).some((c) => c && fold(c) === folded)) throw new RuleError('clue_repeated');
      r.clues[actor] = text;
      nextTurn(state, r);
      return state;
    }

    case 'skip': {
      hostOnly();
      const r = inPhase('clues');
      // Names the player so a double tap can't skip two people.
      if (r.order[r.turn] !== action.player) throw new RuleError('wrong_phase');
      r.clues[action.player] = null;
      nextTurn(state, r);
      return state;
    }

    case 'vote': {
      const r = inPhase('vote');
      if (!r.order.includes(actor) || !r.order.includes(action.player) || action.player === actor) {
        throw new RuleError('bad_vote');
      }
      r.votes[actor] = action.player;
      if (r.order.every((id) => r.votes[id])) countVotes(state, r);
      return state;
    }

    case 'close_vote': {
      hostOnly();
      const r = inPhase('vote');
      if (Object.keys(r.votes).length === 0) throw new RuleError('no_votes');
      countVotes(state, r);
      return state;
    }

    case 'guess': {
      const r = inPhase('guess');
      if (r.chameleon !== actor) throw new RuleError('not_your_turn');
      if (!Number.isInteger(action.word) || action.word < 0 || action.word >= BOARD_WORDS) throw new RuleError('bad_request');
      r.guess = action.word;
      finish(state, r, action.word === r.secret ? 'guessed' : 'caught');
      return state;
    }

    case 'remove':
      if (action.player !== actor) hostOnly();
      removePlayer(state, action.player);
      return state;
  }
}

function startRound(state: RoomState, rand: Rand) {
  if (state.players.length < MIN_PLAYERS) throw new RuleError('too_few_players');
  // Every board comes up once before any repeats.
  let fresh = TOPICS.filter((t) => !state.usedTopics.includes(t.id));
  if (fresh.length === 0) {
    state.usedTopics = [];
    fresh = TOPICS;
  }
  const topic = fresh[rand(fresh.length)].id;
  state.usedTopics.push(topic);

  const number = (state.round?.number ?? 0) + 1;
  const ids = state.players.map((p) => p.id);
  const first = (number - 1) % ids.length;
  state.round = {
    number,
    topic,
    secret: rand(BOARD_WORDS),
    chameleon: ids[rand(ids.length)],
    order: [...ids.slice(first), ...ids.slice(0, first)],
    turn: 0,
    clues: {},
    votes: {},
    accused: null,
    guess: null,
    outcome: null,
  };
  state.phase = 'clues';
  state.notice = null;
}

function nextTurn(state: RoomState, r: Round) {
  r.turn += 1;
  if (r.turn >= r.order.length) state.phase = 'vote';
}

function countVotes(state: RoomState, r: Round) {
  const tally = new Map<string, number>();
  for (const id of Object.values(r.votes)) tally.set(id, (tally.get(id) ?? 0) + 1);
  const top = Math.max(...tally.values());
  const leaders = [...tally].filter(([, n]) => n === top).map(([id]) => id);
  // A tie accuses nobody.
  r.accused = leaders.length === 1 ? leaders[0] : null;
  if (r.accused === r.chameleon) state.phase = 'guess';
  else finish(state, r, 'escaped');
}

/** Escaping scores the chameleon 2; caught but right about the word, 1; otherwise everyone else gets 2. */
function finish(state: RoomState, r: Round, outcome: Outcome) {
  r.outcome = outcome;
  state.phase = 'reveal';
  for (const p of state.players) {
    if (!r.order.includes(p.id)) continue;
    const isChameleon = p.id === r.chameleon;
    if (outcome === 'escaped' && isChameleon) p.score += 2;
    if (outcome === 'guessed' && isChameleon) p.score += 1;
    if (outcome === 'caught' && !isChameleon) p.score += 2;
  }
}

function removePlayer(state: RoomState, id: string) {
  if (!state.players.some((p) => p.id === id)) throw new RuleError('bad_request');
  state.players = state.players.filter((p) => p.id !== id);
  if (state.players.length === 0) return; // the store deletes empty rooms
  if (state.host === id) state.host = state.players[0].id;

  const r = state.round;
  // A finished round stays on screen as it was played.
  if (!r || state.phase === 'lobby' || state.phase === 'reveal' || !r.order.includes(id)) return;

  const at = r.order.indexOf(id);
  r.order.splice(at, 1);
  if (id === r.chameleon || r.order.length < MIN_PLAYERS) {
    state.phase = 'lobby';
    state.notice = id === r.chameleon ? 'chameleon_left' : 'too_few';
    return;
  }
  delete r.clues[id];
  delete r.votes[id];
  for (const [voter, target] of Object.entries(r.votes)) if (target === id) delete r.votes[voter];
  if (state.phase === 'clues') {
    if (at < r.turn) r.turn -= 1;
    if (r.turn >= r.order.length) state.phase = 'vote';
  } else if (state.phase === 'vote' && r.order.every((v) => r.votes[v])) {
    countVotes(state, r);
  }
}

// ── What each player may see ────────────────────────────────────────────────────────────────

export type RoomView = {
  code: string;
  version: number;
  lang: Lang;
  phase: Phase;
  host: string;
  notice: Notice;
  players: { id: string; name: string; score: number }[];
  /** null for someone who hasn't joined. */
  you: { id: string; role: 'chameleon' | 'insider' | 'waiting' | null } | null;
  round: null | {
    number: number;
    topic: string;
    order: string[];
    turn: string | null;
    clues: Record<string, string | null>;
    voted: string[];
    yourVote: string | null;
    /** Only for insiders, until the reveal. */
    secret: number | null;
    /** From here on, null until the votes are counted. */
    chameleon: string | null;
    accused: string | null;
    votes: Record<string, string> | null;
    guess: number | null;
    outcome: Outcome | null;
  };
};

export function viewFor(state: RoomState, code: string, version: number, viewer: string | null): RoomView {
  const me = state.players.find((p) => p.id === viewer) ?? null;
  const r = state.phase === 'lobby' ? null : state.round;
  const playing = !!me && !!r && r.order.includes(me.id);
  const isChameleon = playing && r.chameleon === me.id;
  const over = state.phase === 'reveal';
  const counted = over || state.phase === 'guess';
  return {
    code,
    version,
    lang: state.lang,
    phase: state.phase,
    host: state.host,
    notice: state.notice,
    players: state.players.map(({ id, name, score }) => ({ id, name, score })),
    you: me && { id: me.id, role: !r ? null : !playing ? 'waiting' : isChameleon ? 'chameleon' : 'insider' },
    round: r && {
      number: r.number,
      topic: r.topic,
      order: r.order,
      turn: state.phase === 'clues' ? r.order[r.turn] : null,
      clues: r.clues,
      voted: Object.keys(r.votes),
      yourVote: me ? (r.votes[me.id] ?? null) : null,
      secret: over || (playing && !isChameleon) ? r.secret : null,
      chameleon: counted ? r.chameleon : null,
      accused: counted ? r.accused : null,
      votes: counted ? r.votes : null,
      guess: over ? r.guess : null,
      outcome: r.outcome,
    },
  };
}
