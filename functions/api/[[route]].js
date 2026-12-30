// VolleyStats API - Cloudflare Pages Function, catch-all for /api/*.
//
// Every route checks the X-App-Password header against the APP_PASSWORD
// secret first. The password lives in the Worker environment (set via
// `wrangler secret put APP_PASSWORD`) so it's never in the frontend bundle.
//
//   GET    /api/users               - all users
//   POST   /api/users               - create a user
//   PUT    /api/users/:id           - rename a user
//   GET    /api/sessions?userId=X   - all of a user's sessions, sets attached
//   GET    /api/sessions/:id        - one session with its sets
//   POST   /api/sessions            - create a session + its sets
//   PUT    /api/sessions/:id        - update session, replace sets
//   DELETE /api/sessions/:id        - delete a session (sets cascade)

const JSON_HEADERS = { 'Content-Type': 'application/json' };

function ok(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function err(msg, status) {
  return new Response(JSON.stringify({ error: msg }), { status, headers: JSON_HEADERS });
}

function checkAuth(request, env) {
  return request.headers.get('X-App-Password') === env.APP_PASSWORD;
}

// \b\w treats é as a word break, which turned Renée into RenéE.
function titleCase(name) {
  return name.trim().replace(/(?<![\p{L}\p{M}])\p{L}/gu, c => c.toUpperCase());
}

async function handleGetUsers(env) {
  const { results } = await env.DB.prepare('SELECT * FROM users ORDER BY name').all();
  return ok(results);
}

async function handleCreateUser(request, env) {
  const { name } = await request.json();
  if (!name?.trim()) return err('name required', 400);

  const user = await env.DB.prepare('INSERT INTO users (name) VALUES (?) RETURNING *')
    .bind(titleCase(name))
    .first();
  return ok(user, 201);
}

// Rename only - sessions hang off user_id, so the history follows the rename
// without anything else being touched.
async function handleUpdateUser(id, request, env) {
  const { name } = await request.json();
  if (!name?.trim()) return err('name required', 400);

  const user = await env.DB.prepare('UPDATE users SET name = ? WHERE id = ? RETURNING *')
    .bind(titleCase(name), id)
    .first();
  return user ? ok(user) : err('not found', 404);
}

async function handleGetSessions(request, env) {
  const userId = parseInt(new URL(request.url).searchParams.get('userId'));
  if (!userId) return err('userId required', 400);

  const [sessions, sets, spots] = await env.DB.batch([
    env.DB.prepare(
      'SELECT * FROM sessions WHERE user_id = ? ORDER BY event_date DESC, created_at DESC'
    ).bind(userId),
    env.DB.prepare(
      'SELECT sets.* FROM sets JOIN sessions ON sessions.id = session_id WHERE user_id = ? ORDER BY set_number'
    ).bind(userId),
    env.DB.prepare(
      'SELECT spots.* FROM spots JOIN sessions ON sessions.id = session_id WHERE user_id = ?'
    ).bind(userId),
  ]);

  return ok(sessions.results.map(s => ({
    ...s,
    sets: withSpots(sets.results.filter(set => set.session_id === s.id), spots.results),
  })));
}

async function handleGetSession(id, env, status = 200) {
  const session = await env.DB.prepare('SELECT * FROM sessions WHERE id = ?').bind(id).first();
  if (!session) return err('not found', 404);

  const [sets, spots] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM sets WHERE session_id = ? ORDER BY set_number').bind(id),
    env.DB.prepare('SELECT * FROM spots WHERE session_id = ?').bind(id),
  ]);

  return ok({ ...session, sets: withSpots(sets.results, spots.results) }, status);
}

const SET_COLUMNS = [
  'kills', 'errors', 'continued_plus', 'continued_minus',
  'block_kills', 'block_plus', 'block_minus', 'block_errors',
  'dig_plus', 'digs', 'dig_errors',
  'pass_4', 'pass_3', 'pass_2', 'pass_1', 'pass_0',
];

// A new session has no id yet, so null means "the newest session". Safe
// because batch() is one transaction.
const INSERT_SET = `
  INSERT INTO sets (session_id, set_number, ${SET_COLUMNS.join(', ')})
  VALUES (COALESCE(?, (SELECT MAX(id) FROM sessions)), ?${', ?'.repeat(SET_COLUMNS.length)})`;

const toCamel = column => column.replace(/_(\w)/g, (_, c) => c.toUpperCase());
const toColumn = key => key.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`);

function insertSets(env, sessionId, sets = []) {
  return sets.map((set, i) => env.DB.prepare(INSERT_SET).bind(
    sessionId, i + 1, ...SET_COLUMNS.map(column => set[toCamel(column)] || 0)
  ));
}

// Spots are named from your own side of the net. Errors can only land in the last list.
const LANDED_IN = [
  'deep_left', 'deep_middle', 'deep_right',
  'mid_left', 'mid_middle', 'mid_right',
  'short_left', 'short_middle', 'short_right',
];
const SPOTS = {
  kills: LANDED_IN,
  continuedPlus: LANDED_IN,
  continuedMinus: LANDED_IN,
  errors: ['out_long', 'out_left', 'out_right', 'net', 'blocked'],
};

function withSpots(sets, rows) {
  return sets.map(set => {
    const spots = {};
    rows
      .filter(row => row.session_id === set.session_id && row.set_number === set.set_number)
      .forEach(row => { (spots[toCamel(row.result)] ??= {})[row.spot] = row.count; });
    return { ...set, spots };
  });
}

function spotRows(sets = []) {
  return sets.flatMap((set, i) => Object.entries(set.spots || {}).flatMap(([result, counts]) =>
    Object.entries(counts || {})
      .filter(([, count]) => count !== 0)
      .map(([spot, count]) => ({ setNumber: i + 1, result, spot, count }))
  ));
}

const badSpot = ({ result, spot, count }) =>
  !Object.hasOwn(SPOTS, result) || !SPOTS[result].includes(spot) || !Number.isInteger(count) || count < 0;

function insertSpots(env, sessionId, rows) {
  return rows.map(({ setNumber, result, spot, count }) => env.DB.prepare(
    'INSERT INTO spots (session_id, set_number, result, spot, count) VALUES (COALESCE(?, (SELECT MAX(id) FROM sessions)), ?, ?, ?, ?)'
  ).bind(sessionId, setNumber, toColumn(result), spot, count));
}

async function handleCreateSession(request, env) {
  const { userId, eventName, eventDate, notes, mode, sets } = await request.json();
  if (!userId || !eventName || !eventDate || !mode) return err('missing required fields', 400);
  const spots = spotRows(sets);
  if (spots.some(badSpot)) return err('unknown landing spot', 400);

  // D1's batch() runs statements atomically - if one fails, none commit.
  const [created] = await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO sessions (user_id, event_name, event_date, notes, mode, created_at) VALUES (?, ?, ?, ?, ?, ?) RETURNING id'
    ).bind(userId, eventName.trim(), eventDate, notes || '', mode, new Date().toISOString()),
    ...insertSets(env, null, sets),
    ...insertSpots(env, null, spots),
  ]);

  return handleGetSession(created.results[0].id, env, 201);
}

async function handleUpdateSession(id, request, env) {
  const { eventName, eventDate, notes, mode, sets } = await request.json();
  const spots = spotRows(sets);
  if (spots.some(badSpot)) return err('unknown landing spot', 400);

  const existing = await env.DB.prepare('SELECT * FROM sessions WHERE id = ?').bind(id).first();
  if (!existing) return err('not found', 404);

  const statements = [
    env.DB.prepare(
      'UPDATE sessions SET event_name=?, event_date=?, notes=?, mode=? WHERE id=?'
    ).bind(
      eventName?.trim() ?? existing.event_name,
      eventDate ?? existing.event_date,
      notes ?? existing.notes,
      mode ?? existing.mode,
      id
    ),
  ];

  // Replace-the-lot approach for sets - easier than diffing which ones
  // changed, and we're never dealing with more than a handful per session.
  if (sets) {
    statements.push(
      env.DB.prepare('DELETE FROM sets WHERE session_id = ?').bind(id),
      ...insertSets(env, id, sets),
      // The current app doesn't send spots, so only clear them when they were sent or the set is gone.
      env.DB.prepare('DELETE FROM spots WHERE session_id = ? AND set_number > ?')
        .bind(id, sets.some(set => set.spots) ? 0 : sets.length),
      ...insertSpots(env, id, spots)
    );
  }

  await env.DB.batch(statements);
  return handleGetSession(id, env);
}

async function handleDeleteSession(id, env) {
  // ON DELETE CASCADE on the FK clears the sets automatically.
  const deleted = await env.DB.prepare('DELETE FROM sessions WHERE id = ? RETURNING id').bind(id).first();
  return deleted ? new Response(null, { status: 204 }) : err('not found', 404);
}

export async function onRequest({ request, env, params }) {
  if (!checkAuth(request, env)) return err('Unauthorized', 401);

  const [resource, rawId] = params.route || [];
  const id = parseInt(rawId);
  if (rawId && isNaN(id)) return err('invalid id', 400);

  try {
    switch (`${request.method} ${resource}${rawId ? '/:id' : ''}`) {
      case 'GET users':           return await handleGetUsers(env);
      case 'POST users':          return await handleCreateUser(request, env);
      case 'PUT users/:id':       return await handleUpdateUser(id, request, env);
      case 'GET sessions':        return await handleGetSessions(request, env);
      case 'POST sessions':       return await handleCreateSession(request, env);
      case 'GET sessions/:id':    return await handleGetSession(id, env);
      case 'PUT sessions/:id':    return await handleUpdateSession(id, request, env);
      case 'DELETE sessions/:id': return await handleDeleteSession(id, env);
      default:                    return err('not found', 404);
    }
  } catch (e) {
    if (e.message?.includes('UNIQUE')) return err('a user with that name already exists', 409);
    console.error(e);
    return err('internal error', 500);
  }
}
