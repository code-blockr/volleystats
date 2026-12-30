const MARK = '<img src="icons/volleyball.png" alt="">';
PADS.push({ name: 'Serve', need: 3, standard: [['aces', 'Ace', 'good', 'A'], ['servesIn', 'In play', 'even', 'I'], ['serveErrors', 'Error', 'bad', 'E']] });
TOUCH.detail = touchIn('detail');
TOUCH.standard = { ...touchIn('detail'), ...touchIn('standard') };
const KEYS = Object.keys(TOUCH.detail);
const DETAIL = ['continuedMinus', 'blockPlus', 'blockMinus', 'digPlus'];

const SKILLS = {
  Attack: {
    many: 'Attacks', ing: 'Attacking', side: 'your hits', what: 'Hitting the ball over to score.', strong: 0.3, fair: 0.15,
    plus: ['kills', 'blockKills'], minus: ['errors'], all: ['kills', 'continuedPlus', 'continuedMinus', 'errors'],
    parts: [['good', ['kills'], 'Kills', 'we scored'], ['even', ['continuedPlus', 'continuedMinus'], 'In play', 'rally went on'], ['bad', ['errors'], 'Errors', 'they scored']],
    sum: (t, all) => `${t.kills} kills${t.blockKills ? ` + ${t.blockKills} blocks` : ''} - ${t.errors} errors, out of ${all} attacks.`,
    guide: ['You sent the ball over to score.', 'In play: they kept it up. Error: it went out, hit the net or was blocked.'],
    more: ['Good for us: they struggled to return it. Good for them: they got an easy ball.'],
  },
  Block: {
    many: 'Blocks', ing: 'Blocking', side: 'at the net', what: 'Stopping their hit at the net.', strong: 0.6, fair: 0.4,
    plus: ['blockKills', 'blockPlus'], minus: ['blockMinus', 'blockErrors'], all: ['blockKills', 'blockPlus', 'blockMinus', 'blockErrors'],
    parts: [['good', ['blockKills'], 'Blocks', 'we scored'], ['even', ['blockPlus', 'blockMinus'], 'Touches', 'slowed it down'], ['bad', ['blockErrors'], 'Errors', 'they scored']],
    sum: (t, all) => `${t.blockKills} blocks + ${t.blockPlus} touches - ${t.blockMinus + t.blockErrors} errors, out of ${all} tries.`,
    guide: ['You touched their hit at the net.', 'Error: you touched the net, or it went out off your hands.'],
    more: ['Touch: you got a hand on it and the rally went on. Good for us: we got an easy ball. Good for them: they did.'],
  },
  Dig: {
    many: 'Digs', ing: 'Digging', side: 'their hits', what: 'Keeping their hard hits off the floor.', strong: 0.6, fair: 0.4,
    plus: ['digPlus', 'digs'], minus: ['digErrors'], all: ['digPlus', 'digs', 'digErrors'],
    parts: [['good', ['digPlus'], 'Perfect', 'easy to set'], ['even', ['digs'], 'Digs', 'kept it up'], ['bad', ['digErrors'], 'Misses', 'they scored']],
    sum: (t, all) => `${t.digPlus} perfect + ${t.digs} digs - ${t.digErrors} misses, out of ${all} tries.`,
    guide: ['You tried to keep their hit off the floor.', 'Dig: your team could play it. Miss: they scored.'],
    more: ['Perfect: it went right to your setter.'],
  },
  Pass: {
    many: 'Passes', ing: 'Passing', side: 'their serves', what: 'Receiving their serve.', strong: 0.5, fair: 0.35,
    plus: ['pass4', 'pass3'], minus: [], all: ['pass4', 'pass3', 'pass2', 'pass1', 'pass0'],
    parts: [['good', ['pass4'], 'Perfect', 'setter stayed put'], ['even', ['pass3'], 'Good', 'setter moved a bit'], ['even', ['pass2', 'pass1'], 'OK or poor', 'setter had to run'], ['bad', ['pass0'], 'Misses', 'they scored']],
    sum: (t, all) => `${t.pass4} perfect + ${t.pass3} good, out of ${all} passes.`,
    guide: ['You received their serve. How far did your setter have to move?', 'Perfect: not at all. Good: a few steps. OK: only one choice left. Poor: a scramble. Miss: they scored.'],
  },
  Serve: {
    many: 'Serves', ing: 'Serving', side: 'to start play', what: 'Getting your serve over the net and in.', strong: 0.9, fair: 0.8,
    plus: ['aces', 'servesIn'], minus: [], all: ['aces', 'servesIn', 'serveErrors'],
    parts: [['good', ['aces'], 'Aces', 'we scored'], ['even', ['servesIn'], 'In play', 'rally went on'], ['bad', ['serveErrors'], 'Errors', 'they scored']],
    sum: (t, all) => `${t.aces} aces + ${t.servesIn} in play, out of ${all} serves.`,
    guide: ['You served.', 'Ace: they could not return it. In play: they did. Error: it hit the net or went out.'],
  },
};
const NAMES = Object.keys(SKILLS);
const add = (t, keys) => keys.reduce((n, key) => n + (t[key] || 0), 0);
const totals = (sets) => Object.fromEntries(KEYS.map((key) => [key, sets.reduce((n, set) => n + (set[key] || 0), 0)]));
function rate(name, t) {
  const { plus, minus, all, strong, fair } = SKILLS[name];
  const count = add(t, all);
  const value = ratio(add(t, plus) - add(t, minus), count);
  return { name, value, count, strong, word: value === null ? 'Not tracked' : value >= strong ? 'Strong' : value >= fair ? 'OK' : 'Needs work' };
}
const tallyRows = (track, t) => track.map((name) => `<div><dt>${SKILLS[name].ing}</dt><dd>${pct(rate(name, t).value)}</dd></div>`).join('');
const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
const esc = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt()};`);
const fullDay = (iso) => day(iso, { day: 'numeric', month: 'short', year: 'numeric' });
const month = (s) => day(s.date, { month: 'long', year: 'numeric' });

const SPOTS = {
  deep_left: 'Deep left', deep_middle: 'Deep middle', deep_right: 'Deep right',
  mid_left: 'Mid left', mid_middle: 'Centre', mid_right: 'Mid right',
  short_left: 'Short left', short_middle: 'Short middle', short_right: 'Short right',
  out_long: 'Out long', out_left: 'Out left', out_right: 'Out right', net: 'In the net', blocked: 'Blocked',
};
const IN = Object.keys(SPOTS).slice(0, 9);
const MISS = ['net', 'blocked', 'out_left', 'out_right', 'out_long'];
const HITS = SKILLS.Attack.all;
const SEASON_SPOTS = {
  kills: [46, 12, 38, 24, 9, 21, 20, 18, 22],
  continuedPlus: [31, 48, 34, 36, 52, 35, 15, 14, 16],
  errors: [22, 11, 6, 9, 10],
};
const deck = Object.fromEntries(Object.entries(SEASON_SPOTS).map(([key, counts]) => {
  const names = key === 'errors' ? MISS : IN;
  return [key, counts.flatMap((n, i) => Array.from({ length: n }, (_, j) => [(j + 0.5) / n, names[i]])).sort((a, b) => a[0] - b[0]).map(([, spot]) => spot)];
}));
const countSpots = (list) => list.reduce((counts, spot) => ({ ...counts, [spot]: (counts[spot] || 0) + 1 }), {});
const deal = (set) => Object.fromEntries(Object.keys(deck).map((key) => [key, countSpots(deck[key].splice(0, set[key]))]));
const placedIn = (set, key) => add(set.spots?.[key] || {}, Object.keys(SPOTS));

const SERVES = { '2026-04-08': [2, 17, 3], '2026-04-15': [3, 24, 3], '2026-04-22': [1, 15, 2], '2026-04-29': [5, 28, 2] };
const NOTES = { '2026-03-04': 'Good energy, gym was loud. Focused on angle shots.' };
let played = sessions.map((s, id) => {
  const [aces, servesIn, serveErrors] = SERVES[s.date] || [0, 0, 0];
  const t = { ...s.t, aces, servesIn, serveErrors };
  const bySet = Array.from({ length: s.sets }, (_, i) => Object.fromEntries(Object.keys(t).map((key, j) => [key, Math.floor(t[key] / s.sets) + ((i + j) % s.sets < t[key] % s.sets ? 1 : 0)])));
  return { id, name: s.name, date: s.date, notes: NOTES[s.date] || '', track: NAMES.filter((name) => add(t, SKILLS[name].all)), detail: add(t, DETAIL) > 0, bySet: id < 2 ? bySet : bySet.map((set) => ({ ...set, spots: deal(set) })) };
});
const attackScore = (s) => rate('Attack', totals(s.bySet)).value;

const bar = (t) => `<span class="bar">${SKILLS.Attack.parts.map(([tone, keys, word]) => `<i class="${tone}" style="--n:${add(t, keys)}">${add(t, keys)}<span class="spoken"> ${word.toLowerCase()}</span></i>`).join('')}</span>`;
const attackRow = (s, t) => (s.track.includes('Attack') ? `${bar(t)}<span class="score">${pct(rate('Attack', t).value)}</span>` : '<span class="no-bar">Attacks not tracked</span>');
const setRows = (s) => (s.track.includes('Attack') ? `<div class="by-set">${s.bySet.map((t, i) => `<div><span>Set ${i + 1}</span>${attackRow(s, t)}</div>`).join('')}</div>` : '');
const sessionRow = (s, full) => `<details data-id="${s.id}"><summary>
  <span>${esc(s.name)}<small>${fullDay(s.date)} - ${plural(s.bySet.length, 'set')}</small></span>${attackRow(s, totals(s.bySet))}</summary>${full ? setRows(s) : ''}
  <dl class="more">${NAMES.map((name) => rate(name, totals(s.bySet))).map((k) => `<div><dt>${SKILLS[k.name].ing}</dt><dd>${k.value === null ? k.word : `${pct(k.value)} - ${k.word === 'OK' ? 'OK' : k.word.toLowerCase()}`}</dd></div>`).join('')}</dl>${full ? `
  ${s.notes ? `<p class="note"><b>Notes</b>${esc(s.notes)}</p>` : ''}<div class="row-go"><button class="btn" type="button" data-edit>Edit session</button><button class="btn btn-danger" type="button" data-delete>Delete session</button></div>` : ''}</details>`;

function about(k, t) {
  const { what, parts, sum, strong } = SKILLS[k.name];
  const scores = played.toSorted(SORT.new).map((s) => [s.date, rate(k.name, totals(s.bySet)).value]).filter(([, value]) => value !== null).slice(0, 3);
  const short = Math.ceil((strong - k.value) * k.count);
  return `<div class="about"><p>${what}</p>${k.value === null ? '<p>Tick it when you start a session, and your score shows up here.</p>' : `<dl>
    <div><dt>Your season</dt><dd><ul class="legend">${parts.map(([tone, keys, word, means]) => `<li><i class="${tone}"></i><b>${add(t, keys)}</b>${word}<span>${means}</span></li>`).join('')}</ul></dd></div>
    <div><dt>How it adds up</dt><dd>${sum(t, k.count)}</dd><dd>Strong starts at ${strong * 100}%.${k.name === 'Attack' && short > 0 && short <= t.errors ? ` Keeping ${short} of those errors in play would have got you there.` : ''}</dd></div>
    <div><dt>${scores.length === 1 ? 'Last score' : `Last ${['two', 'three'][scores.length - 2]} scores`}</dt>${scores.map(([date, value]) => `<dd class="past"><span>${fullDay(date)}</span><b>${pct(value)}</b></dd>`).join('')}</div></dl>`}</div>`;
}
const SORT = { new: (a, b) => b.date.localeCompare(a.date) || b.id - a.id, old: (a, b) => a.date.localeCompare(b.date) || a.id - b.id, best: (a, b) => (attackScore(b) ?? -9) - (attackScore(a) ?? -9) };
function drawHome() {
  const t = totals(played.flatMap((s) => s.bySet));
  const skills = NAMES.map((name) => rate(name, t));
  const scored = skills.filter((k) => k.value !== null);
  const gap = (k) => k.strong - k.value;
  const closest = scored.filter((k) => gap(k) > 0).sort((a, b) => gap(a) - gap(b))[0];
  $('#report').innerHTML = `<p><strong>${scored.length ? `${scored.length - scored.filter((k) => gap(k) > 0).length} of ${scored.length} are strong` : 'No scores yet'}</strong><span>${closest ? `${SKILLS[closest.name].ing} is ${(gap(closest) * 100).toFixed(1)} points short. ` : ''}${scored.length ? 'The line marks strong.' : 'Record a session to see them here.'}</span></p>`;
  $('#skill-list').innerHTML = skills.map((k) => `<li><details><summary>
    <span class="name">${SKILLS[k.name].ing}</span>
    <span class="scale" style="--goal:${k.strong * 100}%"><span class="meter" style="--at:${Math.max(0, k.value) * 100}%"></span></span>
    <span class="score">${k.value === null ? '-' : pct(k.value)}</span>
    <span class="word${{ Strong: '', 'Needs work': ' is-weak' }[k.word] ?? ' is-ok'}">${k.word}</span></summary>${about(k, t)}</details></li>`).join('');
  drawMap();
  $('#sample-note').hidden = !player.sample;
  $('#net').innerHTML = played.length ? played.toSorted(SORT.new).slice(0, 3).map((s) => sessionRow(s)).join('') : '<p class="lead">No sessions yet. Tap Log to record one.</p>';
}

const placed = (k) => (IN.includes(k) ? ` style="grid-area:${Math.floor(IN.indexOf(k) / 3) + 2}/${(IN.indexOf(k) % 3) + 2}"` : '');
const court = (cell) => Object.keys(SPOTS).map(cell).join('') + '<i class="paint" aria-hidden="true"></i>';
const spotButton = (k, open, n, mark = '') => `<button type="button" data-at="${k}" data-spot="${k}" class="${IN.includes(k) ? 'sq' : ''}"${placed(k)}${open ? '' : ' disabled'}>${n ? `<b>${mark}${n}</b>` : ''}<span>${SPOTS[k]}</span></button>`;
const OUT = { out_long: 'out', out_left: 'out', out_right: 'out', net: 'in the net', blocked: 'blocked' };
function drawMap() {
  const sets = played.flatMap((s) => s.bySet);
  const at = Object.fromEntries(HITS.map((key) => [key, Object.fromEntries(Object.keys(SPOTS).map((k) => [k, sets.reduce((n, set) => n + (set.spots?.[key]?.[k] || 0), 0)]))]));
  const all = add(totals(sets), HITS);
  const known = HITS.reduce((n, key) => n + add(at[key], Object.keys(SPOTS)), 0);
  $('#heat-map').hidden = !known;
  $('#map-from').textContent = `${known ? `Shows ${known} of your ${all} attacks.` : 'No spots yet. Turn on Heat map when you start a session.'}${all > known ? ` ${known ? 'The rest have' : 'Your saved attacks have'} no spot yet. To add them, open a session in History and tap Edit session.` : ''}`;
  if (!known) return;
  const tries = (k) => at.kills[k] + at.continuedPlus[k] + at.continuedMinus[k];
  const top = (list, score) => list.reduce((a, b) => (a === undefined || score(b) > score(a) ? b : a), undefined);
  const prime = top(IN.filter((k) => tries(k) >= 5 && at.kills[k]), (k) => at.kills[k] / tries(k));
  const slip = top(MISS.filter((k) => at.errors[k]), (k) => at.errors[k]);
  const most = Math.max(5, ...Object.values(at.kills));
  const hot = Math.ceil(most * 0.75);
  const warm = Math.ceil(most * 0.4);
  const heat = (n) => (n >= hot ? 'hot' : n >= warm ? 'warm' : 'cool');
  $('#map').innerHTML = ['Deep', 'Mid', 'Short', 'Net'].map((name, row) => `<li class="row" style="grid-row:${row + 3}" aria-hidden="true">${name}</li>`).join('')
    + ['Left', 'Middle', 'Right'].map((name, col) => `<li class="col" style="grid-area:1/${col + 3}" aria-hidden="true">${name}</li>`).join('')
    + IN.map((k, i) => `<li class="${heat(at.kills[k])}" style="grid-area:${Math.floor(i / 3) + 3}/${(i % 3) + 3}">${k === prime ? MARK : ''}<b>${at.kills[k]}</b><span class="spoken"> points, ${SPOTS[k].toLowerCase()}</span></li>`).join('')
    + MISS.map((k) => `<li class="lost ${heat(at.errors[k])}" data-at="${k}"><b>${at.errors[k]}</b> <span>${OUT[k]}</span>${k.startsWith('out') ? `<span class="spoken"> ${k.slice(4)}</span>` : ''}</li>`).join('')
    + '<li class="lines" aria-hidden="true"></li><li class="tape" aria-hidden="true"></li><li class="col team" aria-hidden="true">Your team</li>';
  $('#heat-key').innerHTML = [['hot', 'Hot', `${hot} or more balls`], ['warm', 'Warm', `${warm} to ${hot - 1} balls`], ['cool', 'Cool', `under ${warm} balls`]]
    .map(([tone, name, range]) => `<li><i class="${tone}"></i>${name}<span>${range}</span></li>`).join('');
  $('#aim-box').hidden = !prime;
  $('#slip-box').hidden = !slip;
  if (prime) {
    $('#aim-box h3').className = heat(at.kills[prime]);
    $('#aim').textContent = SPOTS[prime];
    $('#aim-why').textContent = `${at.kills[prime]} of your ${tries(prime)} attacks there scored.`;
  }
  if (slip) {
    $('#slip-box h3').className = heat(at.errors[slip]);
    $('#slip').textContent = SPOTS[slip];
    $('#slip-why').textContent = `${at.errors[slip]} of your ${add(at.errors, MISS)} errors went here.`;
  }
}

let sortBy = 'new';
const matches = (s) => $('#find').value.toLowerCase().split(/\s+/).every((word) => `${s.name} ${fullDay(s.date)} ${month(s)}`.toLowerCase().includes(word));
function drawHistory() {
  const found = played.filter(matches).sort(SORT[sortBy]);
  const groups = sortBy === 'best' ? { 'Best attack score first': found } : Object.groupBy(found, month);
  $('#history').innerHTML = found.length ? Object.entries(groups).map(([name, list]) => `<h3 class="month">${name}</h3><div class="net">${list.map((s) => sessionRow(s, true)).join('')}</div>`).join('') : '';
  $('#history-heads').hidden = !found.length;
  $('#found').textContent = found.length ? plural(found.length, 'session') : played.length ? 'No sessions match. Try a team name, or a month like April.' : 'No sessions yet. Tap Log to record one.';
  $$('#sort button').forEach((b) => (b.dataset.sort === sortBy ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
}
function drawAll() {
  drawHome();
  drawHistory();
}

let fix = null;
let noteTimer;
function showHistory(note = '') {
  $('#history-title').textContent = fix ? 'Edit session' : 'Past sessions';
  $('#history-hint').hidden = Boolean(fix);
  $('#history-list').hidden = Boolean(fix);
  $('#fix').hidden = !fix;
  $('#history-note').textContent = note;
  showWho();
  clearTimeout(noteTimer);
  if (note) noteTimer = setTimeout(() => { $('#history-note').textContent = ''; }, 8000);
}
function leaveFix(note, id) {
  fix = null;
  showHistory(note);
  scrollTo(0, 0);
  const row = $(`#history [data-id="${id}"]`);
  if (row) row.open = true;
  row?.scrollIntoView({ block: 'center' });
  (row ? $('summary', row) : $('#history-title')).focus({ preventScroll: true });
}
$('#find').addEventListener('input', () => { showHistory(); drawHistory(); });
$('#sort').addEventListener('click', (e) => { sortBy = e.target.closest('button')?.dataset.sort || sortBy; showHistory(); drawHistory(); });
$('#history').addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  const s = played.find(({ id }) => id === +button.closest('details').dataset.id);
  if ('edit' in button.dataset) return openFix(s);
  $('#drop').dataset.id = s.id;
  $('#drop-title').textContent = `Delete ${s.name}?`;
  $('#drop-facts').textContent = `${fullDay(s.date)} - ${plural(s.bySet.length, 'set')}. You cannot get it back.`;
  $('#drop').showModal();
});
$('#drop').addEventListener('close', () => {
  const sure = $('#drop').returnValue === 'delete';
  $('#drop').returnValue = '';
  if (!sure) return;
  const [gone] = played.splice(played.findIndex((s) => s.id === +$('#drop').dataset.id), 1);
  drawAll();
  leaveFix(`${gone.name} deleted.`);
});

$$('[data-skills]').forEach((set) => set.insertAdjacentHTML('beforeend', NAMES.map((name) => `<label><input type="checkbox" name="track" value="${name}"><span><b>${SKILLS[name].many}</b>${SKILLS[name].side}</span></label>`).join('')));
const ticked = (form) => [...form.elements.track].filter((box) => box.checked).map((box) => box.value);
const needOne = (form) => form.elements.track[0].setCustomValidity(ticked(form).length ? '' : 'Pick at least one skill to track.');

function openFix(s) {
  fix = { ...structuredClone(s), set: 0, hit: 'kills', less: false };
  $('#fix-map').open = false;
  fillFix();
  showHistory();
  scrollTo(0, 0);
  $('#history-title').focus({ preventScroll: true });
}
function fillFix() {
  const { name, date, notes, track } = $('#fix').elements;
  name.value = fix.name;
  date.value = fix.date;
  notes.value = fix.notes;
  track.forEach((box) => { box.checked = fix.track.includes(box.value); });
  needOne($('#fix'));
  drawFix();
}
function drawFix() {
  const words = WORDS[fix.detail ? 'detail' : 'standard'];
  const set = fix.bySet[fix.set];
  $('#fix-sets').innerHTML = setTabs(fix.bySet.length, fix.set + 1);
  $('#fix-counts').innerHTML = padsFor(fix.track, fix.detail).map((g) => `<fieldset><legend>${SKILLS[g.name].many}<small>${SKILLS[g.name].side}</small></legend>${g.pads.map(([key, , tone]) => `<div class="count"><label for="n-${key}"><i class="${tone}"></i><span>${words[key][0]}${words[key][1] && `<small>${words[key][1]}</small>`}</span></label><button type="button" data-step="-1" aria-label="One less: ${words[key][2]}">-</button><input id="n-${key}" type="number" inputmode="numeric" min="0" step="1" value="${set[key] || 0}"><button type="button" data-step="1" aria-label="One more: ${words[key][2]}">+</button></div>`).join('')}${g.name === 'Attack' ? '<p class="held" id="fix-held" role="status"></p>' : ''}</fieldset>`).join('');
  $('#fix-remove').textContent = `Remove set ${fix.set + 1}`;
  $('#fix-remove').hidden = fix.bySet.length === 1;
  drawFixTotal();
  drawFixMap();
}
const HIT_WORDS = { kills: ['kill', 'kills'], continuedPlus: ['attack in play', 'attacks in play'], continuedMinus: ['attack in play', 'attacks in play'], errors: ['error', 'errors'] };
function drawFixMap() {
  $('#fix-map').hidden = !fix.track.includes('Attack');
  if ($('#fix-map').hidden) return;
  const words = WORDS[fix.detail ? 'detail' : 'standard'];
  const set = fix.bySet[fix.set];
  const hits = padsFor(['Attack'], fix.detail)[0].pads.map(([key]) => key);
  if (!hits.includes(fix.hit)) fix.hit = hits[0];
  const spots = set.spots?.[fix.hit] || {};
  const count = set[fix.hit] || 0;
  const done = placedIn(set, fix.hit);
  const left = count - done;
  const miss = fix.hit === 'errors';
  if (!done) fix.less = false;
  const all = add(set, hits);
  $('#fix-placed').textContent = all ? `${hits.reduce((n, key) => n + placedIn(set, key), 0)} of ${plural(all, 'attack')} placed in set ${fix.set + 1}` : `No attacks in set ${fix.set + 1} yet`;
  $('#fix-hits').style.setProperty('--n', hits.length === 3 ? 3 : 2);
  $('#fix-hits').innerHTML = hits.map((key) => `<button type="button" data-hit="${key}"${key === fix.hit ? ' aria-current="true"' : ''}>${words[key][0]}${fix.detail && key.startsWith('continued') ? `, ${words[key][1]}` : ''} <small>${placedIn(set, key)} of ${set[key] || 0}</small></button>`).join('');
  $('#fix-ask').textContent = fix.less ? 'Tap the spot to take one off.'
    : !count ? `No ${HIT_WORDS[fix.hit][1]} in this set. Add them to the numbers above first.`
      : left > 0 ? `${left} left to place. Tap where ${left === 1 ? 'it' : 'each one'} ${miss ? 'went' : 'landed'}. You are at the bottom.`
        : `Every ${HIT_WORDS[fix.hit][0]} has a spot. To add another, raise the number above.`;
  $('#fix-less').disabled = !done;
  $('#fix-less').setAttribute('aria-pressed', fix.less);
  $('#fix-spots').classList.toggle('miss', miss);
  $('#fix-spots').innerHTML = court((k) => spotButton(k, fix.less ? spots[k] > 0 : left > 0 && miss === MISS.includes(k), spots[k]));
}
function setCount(key, wanted) {
  const set = fix.bySet[fix.set];
  const floor = placedIn(set, key);
  set[key] = Math.max(floor, Math.floor(wanted) || 0);
  if (HITS.includes(key)) $('#fix-held').textContent = wanted < floor ? `${plural(floor, ...HIT_WORDS[key])} ${floor === 1 ? 'is' : 'are'} on the heat map. Take one off there first.` : '';
  drawFixTotal();
  drawFixMap();
  return set[key];
}
$('#fix-map').addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  const { hit, spot } = button.dataset;
  if (hit) Object.assign(fix, { hit, less: false });
  else if (!spot) fix.less = !fix.less;
  else {
    const spots = (fix.bySet[fix.set].spots ??= {})[fix.hit] ??= {};
    spots[spot] = (spots[spot] || 0) + (fix.less ? -1 : 1);
    if (!spots[spot]) delete spots[spot];
    fix.less = false;
    $('#fix-held').textContent = '';
    $('#fix-said').textContent = `${WORDS.detail[fix.hit][2]}, ${SPOTS[spot].toLowerCase()}: ${spots[spot] || 0}`;
  }
  drawFixMap();
  const again = hit ? `[data-hit="${hit}"]` : spot ? `[data-spot="${spot}"]:not(:disabled)` : '#fix-less';
  ($(again, $('#fix-map')) || $('#fix-hits [aria-current]')).focus({ preventScroll: true });
});
function drawFixTotal() {
  const t = totals(fix.bySet);
  const lost = NAMES.filter((name) => !fix.track.includes(name) && add(t, SKILLS[name].all)).map((name) => plural(add(t, SKILLS[name].all), `${name.toLowerCase()} touch`, `${name.toLowerCase()} touches`));
  const kept = Object.fromEntries(fix.track.flatMap((name) => SKILLS[name].all.map((key) => [key, t[key]])));
  $('#fix-loss').textContent = lost.length ? `Saving removes ${new Intl.ListFormat('en-CA').format(lost)}. Tick again to keep them.` : '';
  $('#fix-tally').innerHTML = tallyRows(fix.track, kept);
}
$('#fix').addEventListener('change', (e) => {
  if (e.target.name !== 'track') return;
  needOne($('#fix'));
  fix.track = ticked($('#fix'));
  drawFix();
});
$('#fix-counts').addEventListener('input', (e) => {
  setCount(e.target.id.slice(2), +e.target.value);
});
$('#fix-counts').addEventListener('focusout', (e) => {
  if (e.target.matches('input')) e.target.value = fix?.bySet[fix.set][e.target.id.slice(2)] || 0;
});
$('#fix-counts').addEventListener('click', (e) => {
  const step = e.target.closest('[data-step]')?.dataset.step;
  if (!step) return;
  const input = $('input', e.target.closest('.count'));
  const key = input.id.slice(2);
  input.value = setCount(key, (fix.bySet[fix.set][key] || 0) + +step);
  $('#fix-said').textContent = `${WORDS.detail[key][2]}: ${input.value}`;
});
$('#fix-sets').addEventListener('click', (e) => {
  const pick = e.target.closest('button')?.dataset.set;
  if (!pick) return;
  if (pick === 'add') fix.bySet.push({});
  fix.set = pick === 'add' ? fix.bySet.length - 1 : pick - 1;
  drawFix();
  $('#fix-sets [aria-current]').focus();
});
$('#fix-remove').addEventListener('click', () => {
  fix.bySet.splice(fix.set, 1);
  fix.set = Math.min(fix.set, fix.bySet.length - 1);
  drawFix();
  $('#fix-sets [aria-current]').focus();
});
$('#fix-back').addEventListener('click', () => leaveFix('', fix.id));
$('#fix').addEventListener('submit', (e) => {
  e.preventDefault();
  const { name, date, notes } = e.target.elements;
  const keep = fix.track.flatMap((skill) => SKILLS[skill].all);
  const s = Object.assign(played.find(({ id }) => id === fix.id), {
    name: name.value.trim() || 'Practice', date: date.value, notes: notes.value.trim(), track: fix.track,
    bySet: fix.bySet.map((set) => ({ ...Object.fromEntries(keep.map((key) => [key, set[key] || 0])), ...(set.spots && fix.track.includes('Attack') && { spots: set.spots }) })),
  });
  if (!matches(s)) $('#find').value = '';
  drawAll();
  leaveFix(`${s.name} updated.`, s.id);
});

const WORDS = {
  standard: {
    kills: ['Kill', 'we scored', 'Kill'], continuedPlus: ['In play', 'rally went on', 'Attack in play'], errors: ['Error', 'they scored', 'Attack error'],
    blockKills: ['Block', 'we scored', 'Block'], blockErrors: ['Error', 'they scored', 'Block error'],
    digs: ['Dig', 'kept it up', 'Dig'], digErrors: ['Miss', 'they scored', 'Missed dig'],
    pass4: ['Perfect', '', 'Perfect pass'], pass3: ['Good', '', 'Good pass'], pass2: ['OK', '', 'OK pass'], pass1: ['Poor', '', 'Poor pass'], pass0: ['Miss', '', 'Missed pass'],
    aces: ['Ace', 'we scored', 'Ace'], servesIn: ['In play', 'rally went on', 'Serve in play'], serveErrors: ['Error', 'they scored', 'Serve error'],
  },
  detail: {
    continuedPlus: ['In play', 'good for us', 'Attack in play, good for us'], continuedMinus: ['In play', 'good for them', 'Attack in play, good for them'],
    blockPlus: ['Touch', 'good for us', 'Block touch, good for us'], blockMinus: ['Touch', 'good for them', 'Block touch, good for them'],
    digPlus: ['Perfect', 'easy to set', 'Perfect dig'],
  },
};
WORDS.detail = { ...WORDS.standard, ...WORDS.detail };
WORDS.standard = { ...WORDS.detail, ...WORDS.standard };
Object.keys(TOUCH).forEach((mode) => Object.keys(TOUCH[mode]).forEach((key) => { TOUCH[mode][key].label = WORDS[mode][key][2]; }));
const RESULT = { kills: 'kill', continuedPlus: 'play', continuedMinus: 'play', errors: 'miss' };

let log = {
  name: 'Tuesday League vs. Comets', date: '2026-12-29', set: 2, sets: 2, track: [...NAMES], detail: false, heat: false,
  taps: [...sample('s4kdc3kaeck4cbdsk2c4kdxcek3cBk4sdck1ck4kscdke', 1), ...sample('s3kc4kadce4kb2csk3Dksc4k', 2)],
};
let setup = null;

const players = [{ name: 'Sample Player', sample: true, played, log }];
let player = players[0];
let renaming = null;
let whoTimer;
const capital = (name) => name.trim().replace(/\s+/g, ' ').replace(/(?<![\p{L}\p{M}'’])\p{L}/gu, (c) => c.toUpperCase());
function showWho() {
  const view = $('[data-view]:not([hidden])').dataset.view;
  $('#who').hidden = players.length < 2 || (view === 'log' && setup !== 'new');
  $('#who-name').textContent = player.name;
  $('#who-open').setAttribute('aria-label', `Players. Now showing ${player.name}.`);
  if (view === 'log' && setup !== 'new') $('#note').textContent = '';
}
addEventListener('hashchange', showWho);
function tell(text) {
  $('#note').textContent = text;
  clearTimeout(whoTimer);
  whoTimer = setTimeout(() => { $('#note').textContent = ''; }, 8000);
}
function playAs(next) {
  if (fix) {
    const { name, date, notes } = $('#fix').elements;
    Object.assign(fix, { name: name.value, date: date.value, notes: notes.value });
  }
  Object.assign(player, { log, fix });
  player = next;
  ({ played, log } = player);
  fix = player.fix || null;
  if (fix) fillFix();
  $('#find').value = '';
  drawAll();
  drawPads();
  drawLog();
  showSetup('new');
  showHistory();
}
function drawPeople(rename = null) {
  renaming = rename;
  $('#people-list').innerHTML = players.map((p, i) => `<li><button type="button" data-pick="${i}"${p === player ? ' aria-current="true"' : ''}><b>${esc(p.name)}</b><small>${p.played.length ? plural(p.played.length, 'session') : 'No sessions yet'}</small></button><button class="btn" type="button" data-rename="${i}" aria-label="Rename ${esc(p.name)}">Rename</button></li>`).join('');
  $('#person-label').textContent = rename ? `New name for ${rename.name}` : 'New player';
  $('#person-ok').textContent = rename ? 'Save name' : 'Add player';
  $('#person-back').textContent = rename ? 'Cancel' : 'Close';
  $('#person-name').value = rename ? rename.name : '';
  $('#person-name').setCustomValidity('');
}
$('#who-open').addEventListener('click', () => { drawPeople(); $('#people').showModal(); });
$('#people-list').addEventListener('click', (e) => {
  const { pick, rename } = e.target.closest('button')?.dataset || {};
  if (rename) {
    drawPeople(players[rename]);
    $('#person-name').select();
  } else if (pick) {
    $('#people').close();
    if (players[pick] === player) return;
    playAs(players[pick]);
    tell(`Now showing ${player.name}.`);
  }
});
$('#person-name').addEventListener('input', (e) => {
  const name = capital(e.target.value);
  const taken = players.some((p) => p !== renaming && p.name.toLowerCase() === name.toLowerCase());
  e.target.setCustomValidity(!name && e.target.value ? 'Type a name.' : taken ? `You already have a player called ${name}.` : '');
});
$('#person-back').addEventListener('click', () => {
  if (!renaming) return $('#people').close();
  const i = players.indexOf(renaming);
  drawPeople();
  $(`[data-rename="${i}"]`).focus();
});
$('#person').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = capital($('#person-name').value);
  if (renaming) {
    renaming.name = name;
    showWho();
    drawPeople();
    $('#people').close();
    return tell(`Renamed to ${name}.`);
  }
  players.push({ name, played: [], log: { name: '', date: '', set: 1, sets: 1, track: [...NAMES], detail: false, heat: false, taps: [], saved: true } });
  $('#people').close();
  playAs(players.at(-1));
  location.hash = '#log';
  goTo('new', `${name} added. Set up the first session below.`);
});

const wording = () => (log.detail ? 'detail' : 'standard');
const label = (key) => TOUCH[wording()][key].label;
const say = (text) => { $('#status').textContent = text; };
const total = (key, taps = log.taps) => taps.filter((t) => t.key === key || (key === 'continuedPlus' && !log.detail && t.key === 'continuedMinus')).length;
const inSet = () => log.taps.filter((t) => t.set === log.set);
const size = () => `${plural(log.taps.filter(shown).length, 'touch', 'touches')} over ${plural(log.sets, 'set')}`;

const padsFor = (track, detail) => track.map((name) => PADS.find((g) => g.name === name)).map((g) => ({ name: g.name, pads: (detail && g.detail) || g.standard }));
const setTabs = (count, current) => Array.from({ length: count }, (_, i) => `<button type="button" data-set="${i + 1}"${current === i + 1 ? ' aria-current="true"' : ''}>Set ${i + 1}</button>`).join('') + '<button type="button" data-set="add">Add set</button>';
const countUp = (taps) => Object.fromEntries(KEYS.map((key) => [key, taps.filter((t) => t.key === key).length]));
const shown = (t) => log.track.includes(TOUCH.detail[t.key].group);
const tracked = () => (log.track.length === NAMES.length ? 'All skills' : log.track.map((name) => SKILLS[name].many).join(', '));

function drawPads() {
  const words = WORDS[wording()];
  const groups = padsFor(log.track, log.detail);
  const small = groups.filter((g) => g.pads.length < 3);
  $('#pads').innerHTML = groups.map((g) => `<fieldset style="--n:${g.pads.length}"${small.length === 2 && small.includes(g) ? ' class="half"' : ''}><legend>${SKILLS[g.name].many}<small>${SKILLS[g.name].side}</small></legend>${g.pads.map(([key, , tone]) => `<button type="button" class="key ${tone}" data-tap="${key}"><span>${words[key][0]}</span>${words[key][1] && `<small>${words[key][1]}</small>`}<b data-count="${key}"></b></button>`).join('')}</fieldset>`).join('');
  $('#guide').innerHTML = groups.map((g) => `<div><dt>${SKILLS[g.name].many}</dt>${[...SKILLS[g.name].guide, ...((log.detail && SKILLS[g.name].more) || [])].map((line) => `<dd>${line}</dd>`).join('')}</div>`).join('');
}

let padsAt = 0;
const phone = matchMedia('(max-width:64rem)');
function drawLog() {
  const last = log.taps.findLast(shown);
  const kind = last && RESULT[last.key];
  const asking = Boolean(log.heat && kind && last.spot === undefined && !last.skip);
  $('#sets').innerHTML = setTabs(log.sets, log.set);
  $('#last').textContent = last ? `${label(last.key)}${last.set === log.set ? '' : `, set ${last.set}`}` : 'Nothing yet';
  $('#undo').disabled = !last;
  $('#save').disabled = !last;
  $$('[data-count]').forEach((el) => { el.textContent = total(el.dataset.count, inSet()); });
  $('#tally').innerHTML = tallyRows(log.track, countUp(log.taps.filter(shown)));
  const opened = asking && !$('.keypad').classList.contains('asking');
  const closed = !asking && $('.keypad').classList.contains('asking');
  if (opened) padsAt = scrollY;
  $('.keypad').classList.toggle('asking', asking);
  $('#where').hidden = !log.heat;
  $('#skip').hidden = !asking;
  $('#ask-title').textContent = !asking ? 'Where your attacks landed' : kind === 'miss' ? 'Where did it go?' : 'Where did it land?';
  $('#ask-hint').textContent = asking ? 'You are at the bottom.' : '';
  $('#spots').classList.toggle('miss', kind === 'miss');
  $('#spots').innerHTML = court((k) => {
    const n = log.taps.filter((t) => shown(t) && t.spot === k).length;
    const open = asking && (kind === 'miss') === MISS.includes(k);
    return spotButton(k, open, asking ? 0 : n, last?.spot === k ? MARK : '');
  });
  if (opened && phone.matches) scrollTo(0, 0);
  if (opened) $('#where').scrollIntoView({ block: 'nearest', behavior: phone.matches || steady.matches ? 'instant' : 'smooth' });
  if (closed && phone.matches) scrollTo(0, padsAt);
}

function showSetup(kind, saved) {
  setup = kind;
  const form = $('#setup');
  const unfinished = kind === 'new' && !log.saved && log.taps.some(shown);
  $('#now-title').textContent = kind === 'new' ? 'New session' : kind === 'edit' ? 'Edit game' : log.name;
  $('#now-facts').textContent = kind === 'new' ? unfinished ? 'Finish your last game, or start a new one.' : 'Set it up, then start tapping.' : kind === 'edit' ? log.name
    : `${player.name} - ${fullDay(log.date)} - ${tracked()} - ${log.detail ? 'Detailed' : 'Simple'}${log.heat ? ' - Heat map on' : ''}`;
  $('#edit').hidden = Boolean(kind);
  form.hidden = !kind;
  $('#logging').hidden = Boolean(kind);
  $('#unfinished').hidden = !unfinished;
  $('#unfinished-name').textContent = log.name;
  $('#unfinished-facts').textContent = `Unfinished - ${size()}. Starting a new session saves it first.`;
  $('#setup-note').textContent = saved || '';
  showWho();
  if (!kind) return;
  form.elements.name.value = kind === 'edit' ? log.name : '';
  form.elements.date.value = kind === 'edit' ? log.date : new Date().toLocaleDateString('en-CA');
  form.elements.track.forEach((box) => { box.checked = log.track.includes(box.value); });
  form.elements.detail.value = +log.detail;
  form.elements.heat.checked = log.heat;
  checkSkills();
  $('#setup-ok').textContent = kind === 'new' ? 'Start session' : 'Save changes';
  $('#setup-back').hidden = kind === 'new';
}
function checkSkills() {
  const { track, heat } = $('#setup').elements;
  needOne($('#setup'));
  heat.disabled = !track[0].checked;
  $('#heat-about').textContent = heat.disabled ? 'Turn on Attacks to use this.' : 'Mark where each attack went. Adds one tap per attack.';
}
$('#setup').addEventListener('change', checkSkills);
function goTo(kind, saved) {
  showSetup(kind, saved);
  scrollTo(0, 0);
  $('#now-title').focus({ preventScroll: true });
}

$('nav a[href="#log"]').addEventListener('click', () => goTo('new'));
$('#continue').addEventListener('click', () => goTo(null));
$('#edit').addEventListener('click', () => goTo('edit'));
$('#setup-back').addEventListener('click', () => goTo(null));
$('#setup').addEventListener('submit', (e) => {
  e.preventDefault();
  const { name, date, detail, heat } = e.target.elements;
  const picked = { name: name.value.trim() || 'Practice', date: date.value, track: ticked(e.target), detail: detail.value === '1', heat: heat.checked && !heat.disabled };
  const started = setup === 'new';
  const kept = started && saveLog();
  log = started ? { ...picked, set: 1, sets: 1, taps: [] } : { ...log, ...picked };
  if (log.heat) log.taps.filter((t) => t.spot === undefined).forEach((t) => { t.skip = true; });
  drawPads();
  drawLog();
  goTo(null);
  say(started ? `${log.name} started.${kept ? ` ${kept.name} saved to History.` : ''}` : 'Game changed.');
});
function saveLog() {
  const taps = log.taps.filter(shown);
  if (log.saved || !taps.length) return null;
  log.saved = true;
  const s = {
    id: Math.max(-1, ...played.map(({ id }) => id)) + 1, name: log.name, date: log.date, notes: '', track: log.track, detail: log.detail || taps.some((t) => DETAIL.includes(t.key)),
    bySet: Array.from({ length: log.sets }, (_, i) => {
      const mine = taps.filter((t) => t.set === i + 1);
      return { ...countUp(mine), spots: Object.fromEntries(HITS.map((key) => [key, countSpots(mine.filter((t) => t.key === key && t.spot).map((t) => t.spot))])) };
    }),
  };
  played.push(s);
  drawAll();
  return s;
}
$('#save').addEventListener('click', () => goTo('new', `${saveLog().name} saved to History, with ${size()}.`));
$('#sets').addEventListener('click', (e) => {
  const pick = e.target.closest('button')?.dataset.set;
  if (!pick) return;
  log.set = pick === 'add' ? ++log.sets : +pick;
  drawLog();
  $('#sets [aria-current]').focus();
});

function settle(next) {
  if (!document.activeElement || document.activeElement === document.body || !document.activeElement.getClientRects().length) $(next)?.focus({ preventScroll: true });
}
$('#pads').addEventListener('click', (e) => {
  const button = e.target.closest('[data-tap]');
  if (!button) return;
  const key = button.dataset.tap;
  log.taps.push({ key, set: log.set });
  drawLog();
  say(`${label(key)}. ${total(key, inSet())} in set ${log.set}.`);
  if (!steady.matches) button.animate({ translate: ['0 5px', '0 0'] }, { duration: 160, easing: 'steps(2)' });
  setTimeout(() => settle('#spots button:not(:disabled)'));
});
$('#undo').addEventListener('click', () => {
  const [gone] = log.taps.splice(log.taps.findLastIndex(shown), 1);
  log.set = gone.set;
  drawLog();
  say(`Removed ${label(gone.key).toLowerCase()}.`);
});
function answer(change) {
  const last = Object.assign(log.taps.findLast(shown), change);
  drawLog();
  say(change.skip ? `${label(last.key)} saved without a spot.` : `${label(last.key)}, ${SPOTS[last.spot].toLowerCase()}.`);
  settle(`[data-tap=${last.key}]`);
}
$('#spots').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) answer({ spot: b.dataset.spot }); });
$('#skip').addEventListener('click', () => answer({ skip: true }));
drawPads();
drawLog();
showSetup('new');
drawAll();

const scheme = $('meta[name=color-scheme]');
const system = matchMedia('(prefers-color-scheme: dark)');
const systemTheme = () => (system.matches ? 'dark' : 'light');
const theme = () => (scheme.content === 'light dark' ? systemTheme() : scheme.content);
const showTheme = () => $$('[data-theme]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.theme === theme()));
$('.theme').addEventListener('click', (e) => {
  const pick = e.target.closest('button')?.dataset.theme;
  if (!pick || pick === theme()) return;
  const follow = pick === systemTheme();
  scheme.content = follow ? 'light dark' : pick;
  try { follow ? localStorage.removeItem('vs_color_scheme') : localStorage.setItem('vs_color_scheme', pick); } catch {}
  showTheme();
});
system.addEventListener('change', showTheme);
addEventListener('storage', (e) => {
  if (e.key !== 'vs_color_scheme') return;
  scheme.content = e.newValue || 'light dark';
  showTheme();
});
showTheme();
showView();
