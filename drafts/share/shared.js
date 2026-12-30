const FIELDS = ['kills', 'errors', 'continuedPlus', 'blockKills', 'blockPlus', 'blockErrors', 'digPlus', 'digs', 'digErrors', 'pass4', 'pass3', 'pass0'];

const SEASON = [
  ['Tuesday League vs. Rebels', '2026-03-04', 3, [27, 7, 38]],
  ['Friday Scrimmage vs. Hammers', '2026-03-11', 2, [14, 5, 22, 1, 3, 1]],
  ['Saturday Invitational', '2026-03-18', 3, [29, 8, 34, 2, 6, 2, 5, 24, 4, 15, 9, 2]],
  ['Tuesday League vs. Spikes', '2026-03-25', 2, [14, 6, 25]],
  ['Club Practice Match', '2026-04-01', 3, [26, 8, 37, 2, 6, 2]],
  ['Regional Qualifier', '2026-04-08', 2, [18, 6, 26, 1, 4, 1, 3, 20, 3, 11, 8, 2]],
  ['Tuesday League vs. Storm', '2026-04-15', 3, [30, 6, 39]],
  ['Friday Scrimmage vs. Aces', '2026-04-22', 2, [18, 5, 23, 2, 5, 1]],
  ['Spring Championship', '2026-04-29', 3, [34, 7, 37, 3, 7, 2, 5, 30, 4, 19, 9, 2]],
];

const day = (iso, opts = { day: 'numeric', month: 'short' }) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-CA', { timeZone: 'UTC', ...opts });

const pct = (v) => (v === null ? 'None yet' : `${(v * 100).toFixed(1)}%`);
const ratio = (top, bottom) => (bottom ? top / bottom : null);

const sessions = SEASON.map(([name, date, sets, numbers]) => {
  const t = Object.fromEntries(FIELDS.map((f, i) => [f, numbers[i] || 0]));
  return { name, date, sets, t, attempts: t.kills + t.errors + t.continuedPlus, skills: skillsFor([t]) };
});

function skillsFor(list) {
  const t = Object.fromEntries(FIELDS.map((f) => [f, list.reduce((sum, row) => sum + row[f], 0)]));
  const attacks = t.kills + t.errors + t.continuedPlus;
  const blocks = t.blockKills + t.blockPlus + t.blockErrors;
  const digs = t.digPlus + t.digs + t.digErrors;
  const passes = t.pass4 + t.pass3 + t.pass0;
  return [
    skill('Attack', 'Efficiency', t.kills + t.blockKills - t.errors, attacks, 0.3, 0.15,
      [['Kills', t.kills, 'good'], ['In play', t.continuedPlus, 'even'], ['Errors', t.errors, 'bad']]),
    skill('Block', 'Efficiency', t.blockKills + t.blockPlus - t.blockErrors, blocks, 0.6, 0.4,
      [['Block kills', t.blockKills, 'good'], ['Slowed down', t.blockPlus, 'even'], ['Errors', t.blockErrors, 'bad']]),
    skill('Pass', 'Good passes', t.pass4 + t.pass3, passes, 0.5, 0.35,
      [['4-pass', t.pass4, 'good'], ['3-pass', t.pass3, 'even'], ['0-pass', t.pass0, 'bad']]),
    skill('Dig', 'Efficiency', t.digPlus + t.digs - t.digErrors, digs, 0.6, 0.4,
      [['Great digs', t.digPlus, 'good'], ['Digs', t.digs, 'even'], ['Errors', t.digErrors, 'bad']]),
  ];
}

function skill(name, measure, top, total, strong, fair, parts) {
  const value = ratio(top, total);
  const word = value === null ? 'No data' : value >= strong ? 'Strong' : value >= fair ? 'OK' : 'Needs work';
  const gap = value === null ? 0 : Math.abs(value - strong) * 100;
  const short = Math.ceil(strong * total - top);
  const advice = value === null
    ? 'Nothing logged for this yet.'
    : value >= strong
      ? `${gap.toFixed(1)} points above the strong line.`
      : name === 'Attack'
        ? `${gap.toFixed(1)} points short of strong. Keeping ${short} of your ${parts[2][1]} errors in play would have got you there.`
        : `${gap.toFixed(1)} points short of strong.`;
  return { name, measure, value, total, strong, word, parts, advice };
}

const allSkills = skillsFor(sessions.map((s) => s.t));
const PADS = [
  { name: 'Block', need: 1,
    standard: [['blockKills', 'Block', 'good', 'B'], ['blockErrors', 'Error', 'bad', 'E']],
    detail: [['blockKills', 'Kill', 'good', 'B'], ['blockPlus', 'Plus', 'plus', '+'], ['blockMinus', 'Minus', 'minus', '-'], ['blockErrors', 'Error', 'bad', 'E']] },
  { name: 'Attack', need: 0,
    standard: [['kills', 'Kill', 'good', 'K'], ['continuedPlus', 'In play', 'even', 'P'], ['errors', 'Error', 'bad', 'E']],
    detail: [['kills', 'Kill', 'good', 'K'], ['continuedPlus', 'In play plus', 'plus', '+'], ['continuedMinus', 'In play minus', 'minus', '-'], ['errors', 'Error', 'bad', 'E']] },
  { name: 'Pass', need: 2,
    standard: [['pass4', '4-pass', 'good', '4'], ['pass3', '3-pass', 'plus', '3'], ['pass2', '2-pass', 'even', '2'], ['pass1', '1-pass', 'minus', '1'], ['pass0', '0-pass', 'bad', '0']] },
  { name: 'Dig', need: 2,
    standard: [['digs', 'Dig', 'even', 'D'], ['digErrors', 'Error', 'bad', 'E']],
    detail: [['digPlus', 'Plus', 'good', '+'], ['digs', 'Dig', 'even', 'D'], ['digErrors', 'Error', 'bad', 'E']] },
];
const touchIn = (view) => Object.fromEntries(PADS.flatMap((g) => (g[view] || g.standard).map(([key, label, tone, code]) => [key, { group: g.name, label, tone, code }])));
const TOUCH = { detail: touchIn('detail'), standard: { ...touchIn('detail'), ...touchIn('standard') } };
const SAMPLE = { k: 'kills', c: 'continuedPlus', e: 'errors', b: 'blockKills', B: 'blockErrors', d: 'digs', D: 'digErrors', 4: 'pass4', 3: 'pass3', 2: 'pass2', 1: 'pass1', 0: 'pass0', a: 'aces', s: 'servesIn', x: 'serveErrors' };
const sample = (codes, set) => [...codes].map((c) => ({ key: SAMPLE[c], set }));

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const steady = matchMedia('(prefers-reduced-motion: reduce)');

function showView(moved) {
  const name = $(`[data-view="${location.hash.slice(1)}"]`)?.dataset.view || 'home';
  $$('[data-view]').forEach((v) => { v.hidden = v.dataset.view !== name; });
  $$('nav a').forEach((a) => (a.hash === `#${name}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (moved === true) {
    scrollTo(0, 0);
    $(`[data-view=${name}] h2`).focus({ preventScroll: true });
  }
}
addEventListener('hashchange', () => showView(true));
