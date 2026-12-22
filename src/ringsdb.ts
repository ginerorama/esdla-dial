// Mazos de RingsDB (ringsdb.com): se leen con su API pública y se guarda una copia en la partida
// para poder verlos después sin conexión.

export interface DeckCard {
  code: string;
  name: string;
  type: string;   // hero, ally, attachment, event…
  sphere: string; // leadership, tactics, spirit, lore, neutral, baggins, fellowship
  cost: string;   // coste (o amenaza en los héroes)
  qty: number;
}
export interface Deck {
  url: string;      // enlace a RingsDB
  name: string;
  threat: number;   // amenaza inicial del mazo
  heroes: DeckCard[];
  cards: DeckCard[]; // resto del mazo (sin héroes)
  side: DeckCard[];  // banquillo
}

const API = 'https://ringsdb.com/api/public';
export const cardImage = (code: string) => `https://ringsdb.com/bundles/cards/${code}.png`;

/** Acepta un enlace de RingsDB (lista publicada o mazo compartido) o solo el número. */
export function parseDeckLink(text: string): { kind: 'decklist' | 'deck'; id: string } | null {
  const t = text.trim();
  const m = /ringsdb\.com\/(decklist|deck)\/(?:view|edit)\/(\d+)/i.exec(t) ?? /ringsdb\.com\/(decklist|deck)\/(\d+)/i.exec(t);
  if (m) return { kind: m[1].toLowerCase() as 'decklist' | 'deck', id: m[2] };
  if (/^\d+$/.test(t)) return { kind: 'decklist', id: t };
  return null;
}

interface ApiDeck { id: number; name: string; heroes: Record<string, number>; slots: Record<string, number>; sideslots: Record<string, number> | []; starting_threat?: number }
interface ApiCard { code: string; name: string; type_code: string; sphere_code: string; cost?: string | number | null; threat?: number | null }

const cardCache = new Map<string, Promise<ApiCard>>();
function getCard(code: string): Promise<ApiCard> {
  let p = cardCache.get(code);
  if (!p) {
    p = fetch(`${API}/card/${code}.json`).then((r) => { if (!r.ok) throw new Error(); return r.json(); });
    p.catch(() => cardCache.delete(code));
    cardCache.set(code, p);
  }
  return p;
}

async function getJson(url: string): Promise<ApiDeck | null> {
  // Si el mazo no existe o es privado, RingsDB responde sin permiso CORS y fetch falla: se trata igual
  try { const r = await fetch(url); return r.ok ? await r.json() : null; } catch { return null; }
}

export async function loadDeck(text: string): Promise<Deck> {
  const link = parseDeckLink(text);
  if (!link) throw new Error('Pega el enlace de un mazo de RingsDB (ringsdb.com/decklist/view/… o ringsdb.com/deck/view/…).');
  let kind = link.kind;
  let d = await getJson(`${API}/${kind}/${link.id}.json`);
  if (!d && /^\d+$/.test(text.trim())) { kind = 'deck'; d = await getJson(`${API}/deck/${link.id}.json`); }
  if (!d) throw new Error(link.kind === 'deck'
    ? 'RingsDB no deja leer ese mazo (o no hay conexión). Si es tuyo, actívale «compartir» (Share) en RingsDB o publícalo, y vuelve a intentarlo.'
    : 'No se ha encontrado ese mazo en RingsDB (o no hay conexión).');

  const side = Array.isArray(d.sideslots) ? {} : d.sideslots;
  const codes = [...new Set([...Object.keys(d.slots), ...Object.keys(side)])];
  const info = new Map<string, ApiCard>();
  // De 8 en 8 para no saturar RingsDB
  for (let i = 0; i < codes.length; i += 8) {
    const part = await Promise.all(codes.slice(i, i + 8).map((c) => getCard(c).catch(() => null)));
    part.forEach((c, j) => { if (c) info.set(codes[i + j], c); });
  }
  const toCard = (code: string, qty: number): DeckCard => {
    const c = info.get(code);
    const cost = c?.type_code === 'hero' ? c?.threat : c?.cost;
    return { code, qty, name: c?.name ?? `Carta ${code}`, type: c?.type_code ?? 'otro', sphere: c?.sphere_code ?? 'neutral', cost: cost == null ? '' : String(cost) };
  };
  const all = Object.entries(d.slots).map(([c, q]) => toCard(c, q));
  const heroes = all.filter((c) => c.type === 'hero');
  const cards = all.filter((c) => c.type !== 'hero').sort((a, b) => a.name.localeCompare(b.name));
  return {
    url: `https://ringsdb.com/${kind}/view/${d.id}`,
    name: d.name,
    threat: d.starting_threat ?? heroes.reduce((a, h) => a + (Number(h.cost) || 0), 0),
    heroes,
    cards,
    side: Object.entries(side).map(([c, q]) => toCard(c, q)),
  };
}

export const TYPE_ES: Record<string, string> = {
  hero: 'Héroes', ally: 'Aliados', attachment: 'Accesorios', event: 'Eventos',
  'player-side-quest': 'Misiones secundarias', contract: 'Contratos', treasure: 'Tesoros', 'player-objective': 'Objetivos',
};
export const SPHERE_ES: Record<string, string> = {
  leadership: 'Liderazgo', tactics: 'Táctica', spirit: 'Espíritu', lore: 'Saber', neutral: 'Neutral', baggins: 'Bolsón', fellowship: 'Comunidad',
};
export const deckSize = (d: Deck) => d.cards.reduce((a, c) => a + c.qty, 0);
