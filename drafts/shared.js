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
const recent = sessions.slice(-3).map((s) => s.skills[0].value);
const lastFour = sessions.slice(-4).map((s) => s.skills[0].value);
const rising = lastFour.every((v, i) => i === 0 || v > lastFour[i - 1]);
const best = Math.max(...sessions.map((s) => s.skills[0].value)) === recent.at(-1);
const trendLine = rising
  ? `Your efficiency went up in each of your last three sessions: ${recent.map(pct).join(', then ')}.`
  : `Your last three sessions: ${recent.map(pct).join(', then ')}.`;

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
const TRACK = ['Attack only', 'Attack and block', 'Full game'];
const touchIn = (view) => Object.fromEntries(PADS.flatMap((g) => (g[view] || g.standard).map(([key, label, tone, code]) => [key, { group: g.name, label, tone, code }])));
const TOUCH = { detail: touchIn('detail'), standard: { ...touchIn('detail'), ...touchIn('standard') } };
const SAMPLE = { k: 'kills', c: 'continuedPlus', e: 'errors', b: 'blockKills', B: 'blockErrors', d: 'digs', D: 'digErrors', 4: 'pass4', 3: 'pass3', 2: 'pass2', 1: 'pass1', 0: 'pass0', a: 'aces', s: 'servesIn', x: 'serveErrors' };
const sample = (codes, set) => [...codes].map((c) => ({ key: SAMPLE[c], set }));

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const steady = matchMedia('(prefers-reduced-motion: reduce)');

function startLog(draw) {
  const log = {
    name: 'Tuesday League vs. Comets', date: '2026-12-29', set: 2, sets: 2, track: 2, detail: false,
    taps: [...sample('4kdc3keck4cbdk2c4kdcek3cBk4dck1ck4kcdke', 1), ...sample('3kc4kdce4kb2ck3Dkc4k', 2)],
    groups: () => PADS.filter((g) => g.need <= log.track).map((g) => ({ name: g.name, pads: (log.detail && g.detail) || g.standard })),
    inSet: () => log.taps.filter((t) => t.set === log.set),
    count(key, taps = log.inSet()) {
      const merged = key === 'continuedPlus' && !log.detail;
      return taps.filter((t) => t.key === key || (merged && t.key === 'continuedMinus')).length;
    },
    last: () => log.taps.at(-1),
    numbers(taps = log.taps) {
      const n = (key) => taps.filter((t) => t.key === key).length;
      const attempts = n('kills') + n('errors') + n('continuedPlus') + n('continuedMinus');
      return { attempts, kills: n('kills'), errors: n('errors'), efficiency: ratio(n('kills') + n('blockKills') - n('errors'), attempts) };
    },
  };
  const view = $('[data-view=log]');
  const status = $('#status');
  const say = (text) => { status.textContent = text; };
  log.say = say;
  log.refresh = refresh;
  log.touch = (key) => TOUCH[log.detail ? 'detail' : 'standard'][key];
  const describe = ({ key }) => {
    const { group, label } = log.touch(key);
    const vague = ['Error', 'Plus', 'Minus'].includes(label) || (group === 'Block' && label === 'Kill');
    return vague ? `${group} ${label.toLowerCase()}` : label;
  };

  $('[data-setup]').innerHTML = `
    <summary><span data-setup-name></span><span data-setup-kind></span></summary>
    <div class="setup-body">
      <div class="field"><label for="event">Match or practice</label><input id="event" autocomplete="off"></div>
      <div class="field"><label for="date">Date</label><input id="date" type="date"></div>
      <fieldset class="toggles"><legend>What to track</legend>${TRACK.map((t, i) => `<label><input type="radio" name="track" value="${i}"><span>${t}</span></label>`).join('')}</fieldset>
      <fieldset class="toggles"><legend>Detail</legend><label><input type="checkbox" id="detail"><span>Show extra buttons</span></label></fieldset>
    </div>`;
  $('#event').value = log.name;
  $('#date').value = log.date;
  $(`[name=track][value="${log.track}"]`).checked = true;

  function refresh(rebuild) {
    $('[data-setup-name]').textContent = log.name || 'Name this session';
    $('[data-setup-kind]').textContent = `${TRACK[log.track]}. Change details`;
    $$('[data-sets]').forEach((el) => {
      const held = el.contains(document.activeElement);
      el.innerHTML = Array.from({ length: log.sets }, (_, i) => `<button type="button" data-set="${i + 1}"${log.set === i + 1 ? ' aria-current="true"' : ''}>Set ${i + 1}</button>`).join('') + '<button type="button" data-add-set>Add set</button>';
      if (held) $('[aria-current]', el).focus();
    });
    const last = log.last();
    $$('[data-last]').forEach((el) => { el.textContent = last ? `${describe(last)}${last.set === log.set ? '' : `, set ${last.set}`}` : 'Nothing yet'; });
    $$('[data-undo]').forEach((el) => { el.disabled = !last; });
    draw(log, rebuild);
    $$('[data-count]').forEach((el) => { el.textContent = log.count(el.dataset.count); });
    const n = log.numbers();
    $$('[data-eff]').forEach((el) => { el.textContent = pct(n.efficiency); });
    $$('[data-attempts]').forEach((el) => { el.textContent = n.attempts; });
    $$('[data-kills]').forEach((el) => { el.textContent = n.kills; });
    $$('[data-errors]').forEach((el) => { el.textContent = n.errors; });
  }

  view.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tap) {
      log.taps.push({ key: b.dataset.tap, set: log.set });
      refresh();
      say(`${describe(log.last())}. ${log.count(b.dataset.tap)} in set ${log.set}.`);
      if (!steady.matches) b.animate({ translate: ['0 5px', '0 0'] }, { duration: 160, easing: 'steps(2)' });
    } else if ('undo' in b.dataset) {
      const gone = log.taps.pop();
      log.set = gone.set;
      refresh();
      say(`Removed ${describe(gone).toLowerCase()}.`);
    } else if (b.dataset.set) {
      log.set = +b.dataset.set;
      refresh();
    } else if ('addSet' in b.dataset) {
      log.set = ++log.sets;
      refresh();
    } else if ('save' in b.dataset) {
      say(`This is a draft, so nothing was saved. The real one would keep ${log.taps.length} touches over ${log.sets} sets.`);
    }
  });
  view.addEventListener('input', (e) => {
    if (e.target.id === 'event') log.name = e.target.value.trim();
    if (e.target.id === 'date') log.date = e.target.value;
    if (e.target.name === 'track') log.track = +e.target.value;
    if (e.target.id === 'detail') log.detail = e.target.checked;
    refresh(e.target.name === 'track' || e.target.id === 'detail');
  });
  refresh(true);
  return log;
}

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

const BALL = {
  idle: '....................|....................|........OOOO........|......OOYYYYOO......|.....OYYYYYYYYO.....|....OYYYYYYYYNNO....|...ONNYYYYYYNNNNO...|...ONNNNNNNNNNNNO...|..ONNNNNNNNNNYYYSO..|..ONYYNNNNNNYYYYSO..|..OYYYNNNYYYYYYYSO..|.OOYYNNNYEYYYEYYSOO.|O.OYNNNYYEYYYEYYSO.O|...ONNNYCYEYEYCSO...|....ONNYYYYEYYSO....|.....ONNYYYYYSO.....|......OOYYSSOO......|........OOOO........',
  cheer: '....................|.K................K.|KKK.....OOOO.....KKK|.K....OOYYYYOO....K.|.....OYYYYYYYYO.....|....OYYYYYYYYNNO....|O..ONNYYYYYYNNNNO..O|O..ONNNNNNNNNNNNO..O|.OONNNNNNNNNNYYYSOO.|.OONYYNNNNNNYYYYSOO.|..OYYYNNNYYYYYYYSO..|..OYYNNNYEYYYEYYSO..|..OYNNNYEYEYEYEYSO..|...ONNNYCYEEEYCSO...|....ONNYYYYTYYSO....|.....ONNYYYYYSO.....|......OOYYSSOO......|........OOOO........',
  oops: '....................|....................|........OOOO........|......OOYYYYOO.....D|.....OYYYYYYYYO...DD|....OYYYYYYYYNNO..DD|...ONNYYYYYYNNNNO...|...ONNNNNNNNNNNNO...|..ONNNNNNNNNNYYYSO..|..ONYYNNNNNNYYYYSO..|..OYYYNNNYYYYYYYSO..|.OOYYNNNYEYYYEYYSOO.|O.OYNNNYYEYYYEYYSO.O|...ONNNYYYYEYYYSO...|....ONNYYYEYEYSO....|.....ONNYYYYYSO.....|......OOYYSSOO......|........OOOO........',
};
const moodOf = (tone) => ({ good: 'cheer', plus: 'cheer', bad: 'oops' })[tone] || 'idle';

function ball(mood, colours) {
  const paths = {};
  BALL[mood].split('|').forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const c = row[x];
      let n = 1;
      while (row[x + n] === c) n++;
      if (c !== '.' && colours[c]) (paths[c] ||= []).push(`M${x} ${y}h${n}v1h-${n}z`);
      x += n;
    }
  });
  return `<svg class="ball" viewBox="0 0 20 18" shape-rendering="crispEdges" aria-hidden="true">${Object.entries(paths).map(([c, d]) => `<path fill="${colours[c]}" d="${d.join('')}"/>`).join('')}</svg>`;
}
