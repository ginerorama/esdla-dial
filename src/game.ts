// Estado de la partida y reglas de amenaza, misión y rondas.
import type { Deck } from './ringsdb';

export const MAX_THREAT = 50;

export interface Player {
  id: string;
  name: string;
  threat: number;
  startThreat: number;
  deck?: Deck | string; // mazo de RingsDB (copia guardada); texto en partidas antiguas
  will: number; // voluntad comprometida en la misión en curso
}

export type LogKind = 'round' | 'quest-ok' | 'quest-bad' | 'quest-tie' | 'threat' | 'stage' | 'info';
export interface LogEntry { round: number; kind: LogKind; text: string }

export interface Counter { id: string; name: string; value: number }

export interface Game {
  stages?: Record<number, { progress: number; questPoints: number }>; // valores de las etapas por las que ya se ha pasado
  counters?: Counter[]; // contadores propios; las partidas antiguas no los tienen
  id: string;
  started: number;
  scenario: string;
  players: Player[];
  round: number;
  staging: number;   // amenaza del área de preparación
  progress: number;  // fichas de progreso en la etapa actual
  questPoints: number; // puntos de misión de la etapa (0 = sin indicar)
  stage: number;
  log: LogEntry[];
}

export type Action =
  | { t: 'threat'; player: string; delta: number }
  | { t: 'threatAll'; delta: number }
  | { t: 'will'; player: string; delta: number }
  | { t: 'clearWill' }
  | { t: 'staging'; delta: number }
  | { t: 'progress'; delta: number }
  | { t: 'questPoints'; delta: number }
  | { t: 'resolveQuest' }
  | { t: 'endRound' }
  | { t: 'advanceStage' }
  | { t: 'prevStage' }
  | { t: 'rename'; player: string; name: string }
  | { t: 'addCounter'; name: string }
  | { t: 'counter'; id: string; delta: number }
  | { t: 'renameCounter'; id: string; name: string }
  | { t: 'removeCounter'; id: string };

const uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function newGame(scenario: string, players: { name: string; threat: number; deck?: Deck }[]): Game {
  return {
    id: uid(), started: Date.now(), scenario,
    players: players.map((p) => ({ id: uid(), name: p.name, deck: p.deck, threat: p.threat, startThreat: p.threat, will: 0 })),
    round: 1, staging: 0, progress: 0, questPoints: 0, stage: 1,
    log: [{ round: 1, kind: 'round', text: 'Comienza la partida · Ronda 1' }],
  };
}

export const totalWill = (g: Game) => g.players.filter((p) => !isOut(p)).reduce((a, p) => a + p.will, 0);
export const isOut = (p: Player) => p.threat >= MAX_THREAT;
export const questDiff = (g: Game) => totalWill(g) - g.staging;

function log(g: Game, kind: LogKind, text: string): Game {
  return { ...g, log: [...g.log, { round: g.round, kind, text }] };
}

const mapPlayer = (g: Game, id: string, f: (p: Player) => Player): Game => ({ ...g, players: g.players.map((p) => (p.id === id ? f(p) : p)) });

/** Cambia de etapa guardando los puntos de la que se deja; si ya se había pasado por la otra, recupera los suyos. */
function goToStage(g: Game, stage: number): Game {
  const stages = { ...g.stages, [g.stage]: { progress: g.progress, questPoints: g.questPoints } };
  const { progress, questPoints } = stages[stage] ?? { progress: 0, questPoints: 0 };
  return { ...g, stage, stages, progress, questPoints };
}

export function reduce(g: Game, a: Action): Game {
  switch (a.t) {
    case 'threat': {
      const p = g.players.find((x) => x.id === a.player);
      if (!p) return g;
      const threat = clamp(p.threat + a.delta, 0, 99);
      if (threat === p.threat) return g;
      let out = mapPlayer(g, a.player, (x) => ({ ...x, threat }));
      if (threat >= MAX_THREAT && p.threat < MAX_THREAT) out = log(out, 'threat', `${p.name} llega a ${MAX_THREAT} de amenaza y queda eliminado`);
      return out;
    }
    case 'threatAll': {
      let out: Game = { ...g, players: g.players.map((p) => (isOut(p) ? p : { ...p, threat: clamp(p.threat + a.delta, 0, 99) })) };
      out = log(out, 'threat', `${a.delta > 0 ? '+' : ''}${a.delta} de amenaza a todos los jugadores`);
      return eliminations(g, out);
    }
    case 'will':
      return mapPlayer(g, a.player, (p) => ({ ...p, will: clamp(p.will + a.delta, 0, 99) }));
    case 'clearWill':
      return { ...g, players: g.players.map((p) => ({ ...p, will: 0 })) };
    case 'staging':
      return { ...g, staging: clamp(g.staging + a.delta, 0, 99) };
    case 'progress':
      return { ...g, progress: clamp(g.progress + a.delta, 0, 99) };
    case 'questPoints':
      return { ...g, questPoints: clamp(g.questPoints + a.delta, 0, 99) };
    case 'resolveQuest': {
      const w = totalWill(g);
      const d = w - g.staging;
      let out: Game;
      if (d > 0) {
        out = log({ ...g, progress: clamp(g.progress + d, 0, 99) }, 'quest-ok', `Misión: ${w} de voluntad contra ${g.staging} de amenaza · éxito, +${d} de progreso`);
      } else if (d < 0) {
        out = { ...g, players: g.players.map((p) => (isOut(p) ? p : { ...p, threat: clamp(p.threat - d, 0, 99) })) };
        out = log(out, 'quest-bad', `Misión: ${w} de voluntad contra ${g.staging} de amenaza · fracaso, +${-d} de amenaza a cada jugador`);
        out = eliminations(g, out);
      } else {
        out = log(g, 'quest-tie', `Misión: ${w} de voluntad contra ${g.staging} de amenaza · empate, no pasa nada`);
      }
      return { ...out, players: out.players.map((p) => ({ ...p, will: 0 })) };
    }
    case 'endRound': {
      // Fin de la fase de recuperación: +1 de amenaza a cada jugador y empieza una ronda nueva
      let out: Game = { ...g, players: g.players.map((p) => (isOut(p) ? p : { ...p, threat: clamp(p.threat + 1, 0, 99), will: 0 })) };
      out = log(out, 'threat', 'Recuperación: +1 de amenaza a cada jugador');
      out = eliminations(g, out);
      out = { ...out, round: g.round + 1 };
      return log(out, 'round', `Ronda ${g.round + 1}`);
    }
    case 'advanceStage':
      return log(goToStage(g, g.stage + 1), 'stage', `Avanzáis a la etapa ${g.stage + 1} de la misión`);
    case 'prevStage':
      return g.stage > 1 ? log(goToStage(g, g.stage - 1), 'stage', `Volvéis a la etapa ${g.stage - 1} de la misión`) : g;
    case 'rename':
      return mapPlayer(g, a.player, (p) => ({ ...p, name: a.name }));
    case 'addCounter':
      return { ...g, counters: [...(g.counters ?? []), { id: uid(), name: a.name, value: 0 }] };
    case 'counter':
      return { ...g, counters: g.counters?.map((c) => (c.id === a.id ? { ...c, value: clamp(c.value + a.delta, 0, 999) } : c)) };
    case 'renameCounter':
      return { ...g, counters: g.counters?.map((c) => (c.id === a.id ? { ...c, name: a.name } : c)) };
    case 'removeCounter':
      return { ...g, counters: g.counters?.filter((c) => c.id !== a.id) };
  }
}

function eliminations(before: Game, after: Game): Game {
  let out = after;
  for (const p of after.players) {
    const prev = before.players.find((x) => x.id === p.id);
    if (prev && !isOut(prev) && isOut(p)) out = log(out, 'threat', `${p.name} llega a ${MAX_THREAT} de amenaza y queda eliminado`);
  }
  return out;
}

// ---------------------------------------------------------------- Guardado en el móvil
const KEY = 'esdla-amenaza-partida-v1';
const LAST = 'esdla-amenaza-ultima-v1';

export interface Saved { game: Game; undo: Game[] }

export function load(): Saved | null {
  try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch { return null; }
}
/** Guarda la partida; devuelve false si el móvil no deja guardar nada (sin espacio o modo privado). */
export function save(s: Saved | null): boolean {
  try {
    if (!s) { localStorage.removeItem(KEY); return true; }
    try { localStorage.setItem(KEY, JSON.stringify(s)); }
    catch { localStorage.setItem(KEY, JSON.stringify({ game: s.game, undo: [] })); } // sin sitio: al menos la partida
    return true;
  } catch { return false; }
}
/** Recuerda los jugadores de la última partida para rellenar la preparación. */
export function lastSetup(): { scenario: string; players: { name: string; threat: number; deck?: Deck }[] } | null {
  try { const s = localStorage.getItem(LAST); return s ? JSON.parse(s) : null; } catch { return null; }
}
export function saveSetup(v: { scenario: string; players: { name: string; threat: number; deck?: Deck }[] }) {
  try { localStorage.setItem(LAST, JSON.stringify(v)); } catch { /* */ }
}

// ---------------------------------------------------------------- Historial de partidas jugadas
export type Result = 'victoria' | 'derrota' | 'abandonada';
export interface Played {
  id: string;
  scenario: string;
  started: number;
  ended: number;
  result: Result;
  rounds: number; // rondas (turnos) que duró
  stage: number;
  players: { name: string; deck?: Deck | string; startThreat: number; threat: number }[]; // threat = amenaza final
  log: LogEntry[];
}
const HIST = 'esdla-amenaza-historial-v1';

export function loadHistory(): Played[] {
  try { const s = localStorage.getItem(HIST); return s ? JSON.parse(s) : []; } catch { return []; }
}
function saveHistory(h: Played[]) {
  try { localStorage.setItem(HIST, JSON.stringify(h)); } catch { /* sin espacio */ }
}
export function recordGame(g: Game, result: Result): Played {
  const p: Played = {
    id: g.id, scenario: g.scenario, started: g.started, ended: Date.now(), result,
    rounds: g.round, stage: g.stage,
    players: g.players.map((x) => ({ name: x.name, deck: x.deck, startThreat: x.startThreat, threat: x.threat })),
    log: g.log,
  };
  saveHistory([p, ...loadHistory().filter((x) => x.id !== p.id)]);
  return p;
}
export function deletePlayed(id: string) { saveHistory(loadHistory().filter((x) => x.id !== id)); }

/** Copia de seguridad: un archivo JSON con todas las partidas jugadas. */
export function exportHistory() {
  const blob = new Blob([JSON.stringify({ app: 'esdla-dial', version: 1, partidas: loadHistory() }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `esdla-partidas-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
/** Añade las partidas de un archivo exportado (sin duplicar). Devuelve cuántas son nuevas. */
export async function importHistory(file: File): Promise<number> {
  const j = JSON.parse(await file.text());
  const list: Played[] = Array.isArray(j) ? j : j?.partidas;
  if (!Array.isArray(list)) throw new Error('El archivo no es un historial de partidas.');
  const ok = list.filter((p) => p && typeof p.id === 'string' && Array.isArray(p.players) && typeof p.started === 'number');
  const cur = loadHistory();
  const ids = new Set(cur.map((p) => p.id));
  const nuevos = ok.filter((p) => !ids.has(p.id));
  saveHistory([...cur, ...nuevos].sort((a, b) => b.ended - a.ended));
  return nuevos.length;
}
