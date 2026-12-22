// Relæ for backgammon-spillet (public/backgammon/). De to spillere sender ikke længere direkte til
// hinanden; hver af dem gemmer stillingen her og venter her på den andens træk. Det virker på alle
// netværk, fordi det kun er almindelige HTTPS-kald til vizory.dk.
//
// Hvert spil ligger i Redis under bg:<kode> som JSON: stillingen, dens løbenummer (seq) og de to
// spilleres hemmelige nøgler (tokens), så kun de to kan skrive. Hvornår hver spiller sidst var forbi,
// ligger under bg:<kode>:seen:<rolle>. Alt udløber efter en uge uden aktivitet.
//
//   POST {op:'create', code, token, s}  vært opretter spillet (koden skal være ledig)
//   POST {op:'join', code, token}       gæst melder sig; svarer med stillingen
//   POST {op:'put', code, token, s}     ny stilling (kun hvis seq er højere end den gemte)
//   GET  ?code&token&since[&now]        venter op til ~20 s på en stilling med seq > since, på at gæsten
//                                       melder sig, eller på at modspilleren kommer/går (now: svar straks)

import { createClient } from 'redis';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const TTL = 7 * 24 * 3600;
const WAIT_MS = 20000;
const STEP_MS = 700;
const MAX_STATE = 8000;
const ONLINE_MS = 30000; // set inden for de sidste 30 s = online

type Game = { s: unknown; seq: number; host: string; guest: string | null };
type Role = 'host' | 'guest';

// Databasen kan være Upstash (via deres REST-adresse) eller en almindelig Redis (REDIS_URL), alt efter
// hvilken der er koblet til projektet i Vercel.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const REDIS_URL = process.env.REDIS_URL || process.env.KV_URL;
const configured = !!((URL_ && TOKEN) || REDIS_URL);

// Én forbindelse genbruges mellem kald, så længe funktionen lever.
let tcp: Promise<ReturnType<typeof createClient>> | null = null;
function tcpClient() {
  if (!tcp) {
    const c = createClient({ url: REDIS_URL });
    c.on('error', () => { tcp = null; });
    tcp = c.connect().then(() => c, (e) => { tcp = null; throw e; });
  }
  return tcp;
}

async function redis<T = unknown>(cmd: (string | number)[]): Promise<T> {
  if (!(URL_ && TOKEN)) {
    const c = await tcpClient();
    return (await c.sendCommand(cmd.map(String))) as T;
  }
  const res = await fetch(URL_ as string, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
    cache: 'no-store',
  });
  const j = (await res.json()) as { result?: T; error?: string };
  if (!res.ok || j.error) throw new Error(j.error || `redis ${res.status}`);
  return j.result as T;
}

const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

const okCode = (c: unknown): c is string => typeof c === 'string' && /^[A-Z0-9]{5}$/.test(c);
const okToken = (t: unknown): t is string => typeof t === 'string' && /^[A-Z0-9]{6,40}$/.test(t);
const seqOf = (s: unknown) => (s && typeof s === 'object' && Number.isInteger((s as { seq?: unknown }).seq) ? (s as { seq: number }).seq : -1);
const key = (code: string) => `bg:${code}`;

function roleOf(g: Game, token: string): Role | null {
  if (g.host === token) return 'host';
  if (g.guest === token) return 'guest';
  return null;
}

async function load(code: string): Promise<Game | null> {
  const raw = await redis<string | null>(['GET', key(code)]);
  return raw ? (JSON.parse(raw) as Game) : null;
}
async function store(code: string, g: Game) {
  await redis(['SET', key(code), JSON.stringify(g), 'EX', TTL]);
}
async function seen(code: string, role: Role) {
  await redis(['SET', `${key(code)}:seen:${role}`, Date.now(), 'EX', TTL]);
}

export async function POST(request: Request) {
  if (!configured) return reply({ error: 'not-configured' }, 503);
  let body: { op?: string; code?: unknown; token?: unknown; s?: unknown };
  try {
    const text = await request.text();
    if (text.length > MAX_STATE + 500) return reply({ error: 'too-big' }, 413);
    body = JSON.parse(text);
  } catch {
    return reply({ error: 'bad-request' }, 400);
  }
  const { op, code, token, s } = body;
  if (!okCode(code) || !okToken(token)) return reply({ error: 'bad-request' }, 400);

  if (op === 'create') {
    if (seqOf(s) < 0) return reply({ error: 'bad-request' }, 400);
    const g: Game = { s, seq: seqOf(s), host: token, guest: null };
    const created = await redis<string | null>(['SET', key(code), JSON.stringify(g), 'EX', TTL, 'NX']);
    if (created !== 'OK') {
      const old = await load(code);
      if (!old || old.host !== token) return reply({ error: 'taken' }, 409);
    }
    await seen(code, 'host');
    return reply({ ok: true });
  }

  const g = await load(code);
  if (!g) return reply({ error: 'not-found' }, 404);

  if (op === 'join') {
    if (g.guest && g.guest !== token && g.host !== token) return reply({ error: 'full' }, 409);
    if (!g.guest && g.host !== token) { g.guest = token; await store(code, g); }
    const role = roleOf(g, token) as Role;
    await seen(code, role);
    const otherSeen = await redis<string | null>(['GET', `${key(code)}:seen:${role === 'host' ? 'guest' : 'host'}`]);
    return reply({ ok: true, role, s: g.s, seq: g.seq, otherAgo: otherSeen ? Date.now() - Number(otherSeen) : null });
  }

  if (op === 'put') {
    const role = roleOf(g, token);
    if (!role) return reply({ error: 'forbidden' }, 403);
    const n = seqOf(s);
    if (n < 0) return reply({ error: 'bad-request' }, 400);
    // Kun den nyeste stilling gemmes; ved samme nummer vinder værten.
    if (n > g.seq || (n === g.seq && role === 'host')) { g.s = s; g.seq = n; await store(code, g); }
    await seen(code, role);
    return reply({ ok: true, seq: g.seq });
  }

  return reply({ error: 'bad-request' }, 400);
}

export async function GET(request: Request) {
  if (!configured) return reply({ error: 'not-configured' }, 503);
  const q = new URL(request.url).searchParams;
  const code = q.get('code'), token = q.get('token');
  const since = Number(q.get('since') ?? -1);
  const now = q.has('now');
  if (!okCode(code) || !okToken(token)) return reply({ error: 'bad-request' }, 400);
  const first = await load(code);
  if (!first) return reply({ error: 'not-found' }, 404);
  const role = roleOf(first, token);
  if (!role) return reply({ error: 'forbidden' }, 403);
  await seen(code, role);
  const other: Role = role === 'host' ? 'guest' : 'host';
  const hadGuest = !!first.guest;
  const start = Date.now();
  let wasOnline: boolean | null = null;
  // Vent på en nyere stilling, på at gæsten melder sig, eller på at modspilleren kommer/går, højst WAIT_MS.
  for (;;) {
    const [raw, otherSeen] = await redis<[string | null, string | null]>(['MGET', key(code), `${key(code)}:seen:${other}`]);
    const g = raw ? (JSON.parse(raw) as Game) : null;
    if (!g) return reply({ error: 'not-found' }, 404);
    const ago = otherSeen ? Date.now() - Number(otherSeen) : null;
    const isOnline = ago !== null && ago < ONLINE_MS;
    if (wasOnline === null) wasOnline = isOnline;
    if (now || g.seq > since || !!g.guest !== hadGuest || isOnline !== wasOnline || Date.now() - start > WAIT_MS || request.signal.aborted) {
      return reply({ ok: true, s: g.seq > since ? g.s : null, seq: g.seq, guest: !!g.guest, otherAgo: ago });
    }
    await new Promise((r) => setTimeout(r, STEP_MS));
  }
}
