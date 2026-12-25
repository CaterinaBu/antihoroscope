// Pure game rules shared by the development preview and future authoritative server.
// All time, date, randomness and content are supplied by the trusted caller.
export const DAY_MS = 86_400_000;
export const WORD_TIME_ZONE = 'Europe/Moscow';
export const START_BALANCE = 10;
export const ERROR_LIMIT = 6;
export const ROUND_LIMIT = 5;
export const PACKAGES = Object.freeze([{ id: 'predictions-10', amount: 10, votes: 2 }, { id: 'predictions-30', amount: 30, votes: 5 }, { id: 'predictions-60', amount: 60, votes: 9 }]);
export const COLLECTIONS = Object.freeze({ memory: 'На память', someday: 'При случае', 'time-will-tell': 'Время покажет' });
export const RANKS = Object.freeze(['6','7','8','9','10','В','Д','К','Т']);
export const SUITS = Object.freeze(['spades','hearts','clubs','diamonds']);
export const DECK = Object.freeze(SUITS.flatMap(suit => RANKS.map(rank => rank + ':' + suit)));
export const ALPHABET = 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
export const normalizeLetter = value => String(value).toUpperCase().replaceAll('Ё', 'Е');
export class RuleError extends Error {
  constructor(code) { super(code); this.name = 'RuleError'; this.code = code; }
}
const requireRule = (condition, code) => { if (!condition) throw new RuleError(code); };
const own = (obj, key) => Object.hasOwn(obj, key);
function choose(items, rng) {
  requireRule(items.length > 0, 'empty-choice');
  const value = rng();
  requireRule(Number.isFinite(value) && value >= 0 && value < 1, 'invalid-random');
  return items[Math.floor(value * items.length)];
}
function without(items, item) { return items.filter(x => x !== item); }
export function newPlayer() {
  return {
    version: 1, balance: START_BALANCE, nextFreeAt: 0, history: {}, lastBySet: {},
    openedCount: 0, completedGames: 0, words: {}, wordDay: null, duel: null, deck: [],
    collections: { memory: {}, someday: {}, 'time-will-tell': {} },
    checkOrder: [], milestones: {}, settings: { music: false, volume: 0.5, notifications: false },
    seen: { home: false, word: false, cards: false }
  };
}
export function listUnused(state, catalog, set) {
  if (!own(catalog.predictions, set)) throw new RuleError('unknown-set');
  const already = new Set(state.history[set] ?? []);
  return catalog.predictions[set].filter(row => !already.has(row.id));
}
export function anyUnused(state, catalog) {
  return Object.keys(catalog.predictions).some(set => listUnused(state, catalog, set).length > 0);
}
export function thresholdReached(state, catalog, set) {
  const total = catalog.predictions[set]?.length ?? 0;
  const used = total - listUnused(state, catalog, set).length;
  return { set, total, used, threshold: Math.ceil(total * 0.8), reached: total > 0 && used >= Math.ceil(total * 0.8) };
}
export function collectionStats(state) {
  const entries = Object.values(state.collections).flatMap(list=>Object.values(list));
  const hit = entries.filter(x => x.mark === 'hit').length;
  const miss = entries.filter(x => x.mark === 'miss').length;
  return { hit, miss, checked: hit + miss, pending: Object.values(state.collections['time-will-tell']).filter(x=>!x.mark).length };
}
export function wordOpened(party) {
  return [...party.word].filter(letter => party.guessed.includes(normalizeLetter(letter))).length;
}
export function publicWord(party) {
  if (!party) return null;
  return {
    day: party.day, status: party.status, errors: party.errors, guessed: [...party.guessed],
    opened: wordOpened(party), total: [...party.word].length,
    cells: [...party.word].map(letter => party.status !== 'playing' || party.guessed.includes(normalizeLetter(letter)) ? letter.toUpperCase() : null),
    reaction: party.reaction
  };
}
export function publicDuel(duel) {
  if (!duel) return null;
  const { target, archibald, ...round } = duel.round;
  return { ...duel, usedReactions: undefined, round: { ...round, ...(round.selected ? { target, archibald } : {}) } };
}
export function playerView(state) {
  // Never expose the secret word, the hidden cards or server-side award receipts.
  const { words, duel, paidLots, notificationOptOutAt, notificationVerifiedAt, ...rest } = state;
  return { ...rest, words: Object.fromEntries(Object.entries(words).map(([k,v]) => [k,publicWord(v)])), duel: publicDuel(duel), stats: collectionStats(state) };
}
function makeRound(rng) {
  let pool = [...DECK], options = [];
  for (let i=0; i<3; i++) { const card = choose(pool, rng); options.push(card); pool = without(pool, card); }
  return { options, target: choose(options, rng), archibald: choose(options, rng), selected: null, reaction: null };
}
function acceptReaction(catalog, key, rng, used = []) {
  const items = catalog.reactions[key] ?? [];
  const available = items.filter(x => !used.includes(x));
  return available.length ? choose(available, rng) : null;
}
function savedRecord(state, id) {
  return Object.values(state.collections).map(list => own(list,id) ? list[id] : null).find(Boolean);
}
function latestRecord(state, id) {
  return savedRecord(state,id) ?? Object.values(state.lastBySet).find(x => x.id === id);
}
// Call only after authenticating a fresh launch, not on screen navigation.
export function beginVisit(previous) {
  const state = structuredClone(previous);
  if (state.duel?.status === 'playing') state.duel = null;
  state.lastBySet = {};
  return state;
}
function dayDate(day) {
  return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10) === day;
}
export function dayKeyAt(now, timeZone = WORD_TIME_ZONE) {
  requireRule(typeof timeZone === 'string' && timeZone.length > 0, 'timezone-not-configured');
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year:'numeric', month:'2-digit', day:'2-digit' }).formatToParts(new Date(now));
  const part = type => parts.find(p=>p.type===type).value;
  return part('year')+'-'+part('month')+'-'+part('day');
}
export function wordForDay(catalog, day) {
  requireRule(dayDate(day), 'invalid-day');
  const index = Math.floor(Date.parse(day) / DAY_MS) % catalog.words.length;
  return catalog.words[(index + catalog.words.length) % catalog.words.length];
}
export function applyCommand(previous, command, ctx) {
  const { catalog, now, day, rng = Math.random } = ctx;
  requireRule(Number.isFinite(now), 'invalid-time');
  requireRule(command && typeof command.type === 'string', 'invalid-command');
  const state = structuredClone(previous);
  let result = null;
  switch (command.type) {
    case 'daily': {
      requireRule(now >= state.nextFreeAt, 'daily-not-ready');
      state.balance++;
      state.nextFreeAt = now + DAY_MS;
      result = { awarded: 1, nextFreeAt: state.nextFreeAt };
      break;
    }
    case 'open': {
      const set = command.set;
      const unused = listUnused(state, catalog, set);
      requireRule(unused.length > 0, 'set-exhausted');
      requireRule(state.balance > 0, 'empty-balance');
      const row = choose(unused, rng);
      const paid = (state.paidLots??[]).reduce((sum,lot)=>sum+lot.remaining,0);
      if (state.balance <= paid) {
        const lot=state.paidLots?.find(lot=>lot.remaining>0);
        if(lot)lot.remaining--;
      }
      state.balance--;
      (state.history[set] ??= []).push(row.id);
      state.lastBySet[set] = { ...row, set, openedAt: now };
      state.openedCount++;
      result = { prediction: state.lastBySet[set], threshold: thresholdReached(state, catalog, set) };
      break;
    }
    case 'save': {
      requireRule(own(COLLECTIONS, command.collection), 'unknown-collection');
      const record = latestRecord(state, command.id);
      requireRule(record, 'prediction-not-available');
      const list = state.collections[command.collection];
      if (own(list, record.id)) { result = { already: true }; break; }
      const previousCollection = Object.keys(state.collections).find(key => own(state.collections[key],record.id));
      if (previousCollection) {
        requireRule(command.move === true, 'confirm-move');
        delete state.collections[previousCollection][record.id];
      }
      list[record.id] = { ...record, savedAt: now, mark: record.mark ?? null };
      result = { reaction: acceptReaction(catalog, 'archibald-collections/save-'+command.collection, rng) };
      break;
    }
    case 'mark': {
      requireRule(['hit','miss'].includes(command.mark), 'invalid-mark');
      const entry = state.collections['time-will-tell'][command.id];
      requireRule(entry && own(state.collections['time-will-tell'], command.id), 'unknown-prediction');
      if (entry.mark === command.mark) { result = { unchanged: true }; break; }
      if (entry.mark) { entry.mark = command.mark; result = { corrected: true }; break; }
      entry.mark = command.mark;
      state.checkOrder.push({id:entry.id, mark:command.mark});
      const stats = collectionStats(state);
      const streak = state.checkOrder.slice(-3).map(item => item.mark);
      const events = [];
      if (stats.checked === 5 && !state.milestones.five) { state.milestones.five = true; events.push('stats-five-checks'); }
      if (command.mark === 'hit' && !state.milestones.firstHit) { state.milestones.firstHit = true; events.push('stats-first-hit'); }
      // A streak triggers on reaching three, not on every subsequent matching check.
      const fourth = state.checkOrder.length >= 4 ? state.checkOrder.at(-4).mark : null;
      if (streak.length === 3 && streak.every(x => x === command.mark) && fourth !== command.mark) events.push(command.mark === 'hit' ? 'stats-three-hits' : 'stats-three-misses');
      const key = events[0] ?? 'check-'+command.mark;
      result = { events, reaction: acceptReaction(catalog, 'archibald-collections/'+key, rng) };
      break;
    }
    case 'start-word': {
      requireRule(dayDate(day), 'invalid-day');
      // An unfinished previous-day game can still be resumed; today is independent.
      const requested = command.day ?? day;
      requireRule(dayDate(requested) && (requested === day || own(state.words, requested)), 'invalid-day');
      if (!own(state.words, requested)) state.words[requested] = { day: requested, word: wordForDay(catalog, requested), guessed: [], errors: 0, status: 'playing', reaction: null };
      state.wordDay = requested; state.seen.word=true;
      result = { party: publicWord(state.words[requested]) };
      break;
    }
    case 'guess-letter': {
      const party = state.words[command.day];
      requireRule(party && party.status === 'playing', 'word-not-playing');
      const letter = normalizeLetter(command.letter);
      requireRule(letter.length === 1 && ALPHABET.includes(letter), 'invalid-letter');
      if (party.guessed.includes(letter)) { result = { repeated: true }; break; }
      party.guessed.push(letter);
      if (!normalizeLetter(party.word).includes(letter)) party.errors++;
      if (wordOpened(party) === [...party.word].length) {
        party.status = 'won'; state.balance++; state.completedGames++;
        party.reaction = acceptReaction(catalog, 'archibald-word-win', rng);
      } else if (party.errors >= ERROR_LIMIT) {
        party.status = 'lost'; state.completedGames++;
        party.reaction = acceptReaction(catalog, 'archibald-word-loss', rng);
      }
      result = { party: publicWord(party), awarded: party.status === 'won' ? 1 : 0 };
      break;
    }
    case 'start-duel': {
      requireRule(!state.duel || state.duel.status === 'finished', 'duel-in-progress');
      state.duel = { id: command.matchId, number: 1, player: 0, archibald: 0, status: 'playing', round: makeRound(rng), usedReactions: [], finalReaction: null, award: null };
      state.seen.cards=true;
      requireRule(typeof command.matchId === 'string' && command.matchId.length > 0, 'invalid-match-id');
      break;
    }
    case 'choose-card': {
      const d = state.duel;
      requireRule(d?.status === 'playing' && d.id === command.matchId && d.number === command.round && !d.round.selected, 'round-not-ready');
      requireRule(d.round.options.includes(command.card), 'unknown-card');
      d.round.selected = command.card;
      const p = command.card === d.round.target;
      const a = d.round.archibald === d.round.target;
      d.player += Number(p); d.archibald += Number(a);
      const key = p && a ? 'both' : p ? 'player-only' : a ? 'archibald-only' : 'neither';
      d.round.reaction = acceptReaction(catalog, 'archibald-cards/round-'+key, rng, d.usedReactions);
      if (d.round.reaction) d.usedReactions.push(d.round.reaction);
      if (d.number === ROUND_LIMIT) {
        d.status = 'finished'; state.completedGames++;
        const outcome = d.player > d.archibald ? 'player-win' : d.player < d.archibald ? 'archibald-win' : 'draw';
        d.finalReaction = acceptReaction(catalog, 'archibald-cards/match-'+outcome, rng, d.usedReactions);
        if (outcome === 'player-win' && state.deck.length < DECK.length) {
          d.award = choose(DECK.filter(card => !state.deck.includes(card)), rng);
          state.deck.push(d.award);
        }
      }
      result = { duel: publicDuel(d) };
      break;
    }
    case 'next-round': {
      const d = state.duel;
      requireRule(d?.status === 'playing' && d.id === command.matchId && d.number === command.round && d.round.selected && d.number < ROUND_LIMIT, 'round-not-finished');
      d.number++; d.round = makeRound(rng); break;
    }
    case 'exchange': {
      requireRule(state.deck.length === DECK.length && new Set(state.deck).size === DECK.length, 'deck-incomplete');
      state.balance += 10; state.deck = []; result = { awarded: 10 }; break;
    }
    case 'settings': {
      if (own(command, 'music')) { requireRule(typeof command.music === 'boolean', 'invalid-setting'); state.settings.music = command.music; }
      if (own(command, 'volume')) { requireRule(Number.isFinite(command.volume) && command.volume >= 0 && command.volume <= 1, 'invalid-setting'); state.settings.volume = command.volume; }
      // Opt-out is always honored. Opt-in is asserted only by signed VK launch or the verified VK permission endpoint.
      if (command.notificationOptOut===true) {state.settings.notifications=false;state.notificationOptOutAt=now;}
      break;
    }
    case 'seen': {
      requireRule(own(state.seen, command.section), 'unknown-section'); state.seen[command.section] = true; break;
    }
    // Payment and ad rewards are intentionally not client-callable commands.
    default: throw new RuleError('unknown-command');
  }
  requireRule(Number.isSafeInteger(state.balance) && state.balance >= 0, 'invalid-balance');
  return { state, result };
}
