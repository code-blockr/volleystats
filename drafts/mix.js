const MARK = '<img src="icons/ball-16.svg" alt="">';
const attack = allSkills[0];

const TIPS = {
  Attack: ['Attacking', 'Hitting the ball over to score.', `Your score: ${attack.parts[0][1]} kills + ${allSkills[1].parts[0][1]} blocks - ${attack.parts[2][1]} errors, out of ${attack.total} attacks. Coaches call it efficiency.`],
  Block: ['Blocking', 'Stopping their hit at the net.', 'Your score: good blocks minus errors, out of every ball you blocked.'],
  Pass: ['Passing', 'Receiving their serve.', 'Your score: how many passes were good or perfect.'],
  Dig: ['Digging', 'Keeping their hard hits off the floor.', 'Your score: digs minus misses, out of every ball you tried to dig.'],
  logAttack: ['Attack', 'You sent the ball over to score.', 'In play means they kept it up. Error means it went out, hit the net or was blocked.'],
  logBlock: ['Block', 'You touched their hit at the net.', 'Error means you touched the net, or it went out off your hands.'],
  logDig: ['Dig', 'You tried to keep their hit off the floor.', 'Dig means your team could play it.'],
  logPass: ['Pass', 'You received their serve. How far did your setter have to move?', 'Perfect: not at all. Good: a few steps. OK: only one choice left. Poor: a scramble. Miss: they scored.'],
};
const tip = (id, label) => `<button class="tip" type="button" interestfor="tip-${id}" popovertarget="tip-${id}" popovertargetaction="show" aria-expanded="false" aria-label="${label}"></button><span class="tipbox" id="tip-${id}" popover>${`<strong>${TIPS[id][0]}</strong>`}${TIPS[id].slice(1).map((line) => `<span>${line}</span>`).join('')}</span>`;
document.addEventListener('toggle', (e) => {
  if (!e.target.matches?.('.tipbox')) return;
  const open = e.newState === 'open';
  const button = $(`[popovertarget="${e.target.id}"]`);
  button.setAttribute('aria-expanded', open);
  if (open && !CSS.supports('position-area: bottom')) {
    const at = button.getBoundingClientRect();
    const box = e.target.getBoundingClientRect();
    e.target.style.left = `${Math.max(12, Math.min(at.left, innerWidth - box.width - 12))}px`;
    e.target.style.top = `${at.bottom + box.height + 12 < innerHeight ? at.bottom : Math.max(12, at.top - box.height - 12)}px`;
  }
}, true);

const ING = { Attack: 'Attacking', Block: 'Blocking', Pass: 'Passing', Dig: 'Digging' };
const strong = allSkills.filter((s) => s.value >= s.strong);
const closest = allSkills.filter((s) => s.value !== null && s.value < s.strong).sort((a, b) => (a.strong - a.value) - (b.strong - b.value))[0];
const mood = strong.length > 2 ? 'cheer' : strong.length ? 'idle' : 'oops';
$('#report').innerHTML = `<img src="icons/buddy-${mood}.svg" alt=""><p><strong>${strong.length} of ${allSkills.length} are strong</strong><span>${closest ? `${ING[closest.name]} is ${((closest.strong - closest.value) * 100).toFixed(1)} points short. ` : ''}The line marks strong.</span></p>`;
$('#skill-list').innerHTML = allSkills.map((s) => `<li>
  <div><h3>${ING[s.name]} ${tip(s.name, `What does the ${ING[s.name].toLowerCase()} score mean?`)}</h3></div>
  <div class="scale" style="--goal:${s.strong * 100}%"><div class="meter" style="--at:${s.value * 100}%"></div></div>
  <span class="score">${pct(s.value)}</span>
  <span class="word${{ OK: ' is-ok', 'Needs work': ' is-weak' }[s.word] || ''}">${s.word}</span></li>`).join('');

let all = false;
function drawSessions() {
  $('#net').innerHTML = [...sessions].reverse().slice(0, all ? sessions.length : 3).map((s) => `<details><summary>
    <span>${s.name}<small>${day(s.date)}, ${s.sets} sets</small></span>
    <span class="bar">${[['good', s.t.kills, 'kills'], ['even', s.t.continuedPlus, 'in play'], ['bad', s.t.errors, 'errors']].map(([tone, n, word]) => `<i class="${tone}" style="--n:${n}">${n}<span class="spoken"> ${word}</span></i>`).join('')}</span>
    <span class="score">${pct(s.skills[0].value)}</span></summary>
    <dl class="more">${s.skills.map((k) => `<div><dt>${ING[k.name]}</dt><dd>${k.value === null ? 'Not tracked' : `${pct(k.value)}, ${k.word === 'OK' ? 'OK' : k.word.toLowerCase()}`}</dd></div>`).join('')}</dl></details>`).join('');
  $('#more').textContent = all ? 'Show the latest three' : 'Show all nine';
}
$('#more').addEventListener('click', () => { all = !all; drawSessions(); });
drawSessions();

const SPOTS = { 0: 'Deep left', 1: 'Deep middle', 2: 'Deep right', 3: 'Mid left', 4: 'Centre', 5: 'Mid right', 6: 'Short left', 7: 'Short middle', 8: 'Short right', long: 'Out long', left: 'Out left', right: 'Out right', net: 'In the net', block: 'Blocked' };
const IN = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const MISS = ['net', 'block', 'left', 'right', 'long'];
const LANDED = {
  kills: { 0: 46, 1: 12, 2: 38, 3: 24, 4: 9, 5: 21, 6: 20, 7: 18, 8: 22 },
  tries: { 0: 77, 1: 60, 2: 72, 3: 60, 4: 61, 5: 56, 6: 35, 7: 32, 8: 38 },
  errors: { net: 22, block: 11, left: 6, right: 9, long: 10 },
};
const placed = (key) => (key < 9 ? ` style="grid-area:${Math.floor(key / 3) + 2}/${(key % 3) + 2}"` : '');
const court = (cell) => Object.keys(SPOTS).map(cell).join('') + '<i class="paint" aria-hidden="true"></i>';
const rate = (k) => LANDED.kills[k] / LANDED.tries[k];
const prime = IN.reduce((a, b) => (rate(b) > rate(a) ? b : a));
const slip = MISS.reduce((a, b) => (LANDED.errors[b] > LANDED.errors[a] ? b : a));
const most = Math.max(...Object.values(LANDED.kills));
const HOT = Math.ceil(most * 0.75);
const WARM = Math.ceil(most * 0.4);
const heat = (n) => (n >= HOT ? 'hot' : n >= WARM ? 'warm' : 'cool');
$('#map').innerHTML = `<caption class="spoken">Points you scored in each part of the court</caption>
  <thead><tr><td></td>${['Left', 'Middle', 'Right'].map((side) => `<th scope="col">${side}</th>`).join('')}</tr></thead>
  <tbody>${['Deep', 'Mid', 'Short'].map((depth, row) => `<tr><th scope="row">${depth}</th>${[0, 1, 2].map((side) => {
    const k = row * 3 + side;
    return `<td class="${heat(LANDED.kills[k])}">${k === prime ? MARK : ''}${LANDED.kills[k]}</td>`;
  }).join('')}</tr>`).join('')}</tbody>`;
$('#heat-key').innerHTML = [['hot', 'Hot', `${HOT} or more points`], ['warm', 'Warm', `${WARM} to ${HOT - 1} points`], ['cool', 'Cool', `under ${WARM} points`]]
  .map(([tone, name, range]) => `<li><i class="${tone}"></i>${name}<span>${range}</span></li>`).join('');
$('#aim').textContent = SPOTS[prime];
$('#aim-why').textContent = `${LANDED.kills[prime]} of your ${LANDED.tries[prime]} attacks there scored.`;
$('#slip').textContent = SPOTS[slip];
$('#slip-why').textContent = `${LANDED.errors[slip]} of your ${attack.parts[2][1]} errors went here.`;
$('#misses').innerHTML = [...MISS].sort((a, b) => LANDED.errors[b] - LANDED.errors[a])
  .map((k) => `<li>${SPOTS[k]}<i style="--at:${(LANDED.errors[k] / LANDED.errors[slip]) * 100}%"></i><b>${LANDED.errors[k]}</b></li>`).join('');

const WORDS = {
  standard: {
    kills: ['Kill', 'we scored', 'Kill'], continuedPlus: ['In play', 'rally went on', 'Attack in play'], errors: ['Error', 'they scored', 'Attack error'],
    blockKills: ['Block', 'we scored', 'Block'], blockErrors: ['Error', 'they scored', 'Block error'],
    digs: ['Dig', 'kept it up', 'Dig'], digErrors: ['Miss', 'they scored', 'Missed dig'],
    pass4: ['Perfect', '', 'Perfect pass'], pass3: ['Good', '', 'Good pass'], pass2: ['OK', '', 'OK pass'], pass1: ['Poor', '', 'Poor pass'], pass0: ['Miss', '', 'Missed pass'],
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
const SIDE = { Attack: 'your hits', Block: 'at net', Dig: 'their hits', Pass: 'their serves' };
const RESULT = { kills: 'kill', continuedPlus: 'play', continuedMinus: 'play', errors: 'miss' };

let ready = false;
const log = startLog((log, rebuild) => {
  if (!ready) {
    log.taps.forEach((t, i) => { if (RESULT[t.key]) t.spot = RESULT[t.key] === 'miss' ? MISS[i % 5] : [0, 2, 4, 0, 8, 1, 5][i % 7]; });
    const extras = $('fieldset:has(#detail)');
    $('legend', extras).textContent = 'Extras';
    extras.insertAdjacentHTML('beforeend', '<small class="note">Splits "In play" into good for us or good for them.</small><label><input type="checkbox" id="ask"><span>Ask where attacks land</span></label><small class="note">One more tap after each attack.</small>');
    $('#ask').addEventListener('change', () => { log.taps.filter((t) => t.spot === undefined).forEach((t) => { t.skip = true; }); log.refresh(); });
  }
  ready = true;
  const words = WORDS[log.detail ? 'detail' : 'standard'];
  if (rebuild) {
    const groups = ['Attack', 'Block', 'Dig', 'Pass'].map((name) => log.groups().find((g) => g.name === name)).filter(Boolean);
    $('#pads').innerHTML = groups.map((g) => `<fieldset${g.pads.length < 3 && groups.length > 2 ? ' class="half"' : ''}><legend>${g.name}<small>${SIDE[g.name]}</small>${tip(`log${g.name}`, `What counts as ${g.name === 'Attack' ? 'an' : 'a'} ${g.name.toLowerCase()}?`)}</legend>${g.pads.map(([key, , tone]) => `<button type="button" class="key ${tone}" data-tap="${key}"><span>${words[key][0]}</span>${words[key][1] && `<small>${words[key][1]}</small>`}<b data-count="${key}"></b></button>`).join('')}</fieldset>`).join('');
  }
  const last = log.last();
  const kind = last && RESULT[last.key];
  const on = $('#ask').checked;
  const asking = Boolean(on && kind && last.spot === undefined && !last.skip);
  $('.keypad').classList.toggle('asking', asking);
  $('#keys').classList.toggle('with-court', on);
  $('#where').hidden = !on;
  $('#skip').hidden = !asking;
  $('#ask-title').textContent = !asking ? 'Where your attacks landed' : kind === 'miss' ? 'Where did it go?' : 'Where did it land?';
  $('#ask-hint').textContent = asking ? 'Tap a lit spot. You are at the bottom.' : '';
  $('#spots').classList.toggle('miss', kind === 'miss');
  $('#spots').innerHTML = court((k) => {
    const n = log.taps.filter((t) => String(t.spot) === k).length;
    const open = asking && (kind === 'miss') === MISS.includes(k);
    return `<button type="button" data-at="${k}" data-spot="${k}" class="${k < 9 ? 'sq' : ''}"${placed(k)}${open ? '' : ' disabled'}>${n && !asking ? `<b>${last && String(last.spot) === k ? MARK : ''}${n}</b>` : ''}<span>${SPOTS[k]}</span></button>`;
  });
});

function settle(next) {
  if (!document.activeElement || document.activeElement === document.body || !document.activeElement.getClientRects().length) $(next)?.focus({ preventScroll: true });
}
function answer(change) {
  const last = log.last();
  Object.assign(last, change);
  log.refresh();
  log.say(change.skip ? `${log.touch(last.key).label} saved without a spot.` : `${log.touch(last.key).label}, ${SPOTS[last.spot].toLowerCase()}.`);
  settle(`[data-tap=${last.key}]`);
}
$('#spots').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) answer({ spot: b.dataset.spot }); });
$('#skip').addEventListener('click', () => answer({ skip: true }));
$('#pads').addEventListener('click', (e) => { if (e.target.closest('[data-tap]')) setTimeout(() => settle('#spots button:not(:disabled)')); });
showView();
