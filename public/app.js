// Whole app in one file. No frameworks, no build step - just DOM manipulation,
// event listeners, and fetch calls (those live in data.js). State is a plain
// object that render() reads to redraw the current page. The entry form is the
// only place we do targeted updates instead of a full redraw - otherwise Film
// Review taps would blow away whatever's mid-typing in the text inputs.

import * as api from './data.js';
import { mascot, categoryIcon, pip, sparkle } from './sprites.js';

const MODES = [
  { id: 'offence',           label: 'Offence' },
  { id: 'offence_blocking',  label: 'Offence + Blocking' },
  { id: 'full_game',         label: 'Full Game' },
];

// Stat definitions per mode. The UI iterates these to build the grids and
// Film Review buttons, so adding a stat means adding it here (plus an entry
// in emptySet, the schema, and SET_COLUMNS in the API).
// Each entry: { key, label, tapKey?, getCount?, setCount? }
// tapKey:   field to increment on Film Review tap (default = key)
// getCount: fn(currentSet) => number (default = currentSet[key] || 0)
// setCount: fn(currentSet, n) => void - writes an absolute value back
//           (default = currentSet[key] = n). Only virtual stats need this;
//           they have no DB column of their own to write to.

// Detail mode - full breakdown
const OFFENCE_STATS_DETAIL = [
  { key: 'kills',          label: 'Kill'          },
  { key: 'continuedPlus',  label: 'Continue Plus' },
  { key: 'continuedMinus', label: 'Continue Minus'},
  { key: 'errors',         label: 'Error'         },
];
const BLOCKING_STATS_DETAIL = [
  { key: 'blockKills',  label: 'Block Kill'  },
  { key: 'blockPlus',   label: 'Block Plus'  },
  { key: 'blockMinus',  label: 'Block Minus' },
  { key: 'blockErrors', label: 'Block Error' },
];
const DEFENCE_STATS_DETAIL = [
  { key: 'digPlus',   label: 'Dig Plus'  },
  { key: 'digs',      label: 'Dig'       },
  { key: 'digErrors', label: 'Dig Error' },
];

// Standard mode - condensed; _continue is virtual (displays C++C-, taps continuedPlus)
const OFFENCE_STATS_STANDARD = [
  { key: 'kills',      label: 'Kill'  },
  { key: '_continue',  label: 'Continue',
    tapKey: 'continuedPlus',
    getCount: s => (s.continuedPlus || 0) + (s.continuedMinus || 0),
    // Manual entry types a combined total into one box, so we have to split it
    // back across two columns. The delta goes into continuedPlus and only
    // spills into continuedMinus if the new total drops below it - that way a
    // +/- split entered in Detail mode survives a trip through Standard.
    setCount: (s, n) => {
      const minus = s.continuedMinus || 0;
      if (n >= minus) { s.continuedPlus = n - minus; }
      else            { s.continuedPlus = 0; s.continuedMinus = n; }
    } },
  { key: 'errors',     label: 'Error' },
];
const BLOCKING_STATS_STANDARD = [
  { key: 'blockKills',  label: 'Block'       },
  { key: 'blockErrors', label: 'Block Error' },
];
const DEFENCE_STATS_STANDARD = [
  { key: 'digs',      label: 'Dig'       },
  { key: 'digErrors', label: 'Dig Error' },
];

// Passing - same in both modes, only colours differ
const PASSING_STATS = [
  { key: 'pass4', label: '4-Pass' },
  { key: 'pass3', label: '3-Pass' },
  { key: 'pass2', label: '2-Pass' },
  { key: 'pass1', label: '1-Pass' },
  { key: 'pass0', label: 'Pass 0' },
];

// Returns the stat sections for a given mode + detail level.
// detailMode=true (default) → full breakdown; false → condensed Standard buttons.
// Manual entry always passes true; Film Review passes es.detailMode.
function getStatGroups(mode, detailMode = true) {
  const offenceStats  = detailMode ? OFFENCE_STATS_DETAIL  : OFFENCE_STATS_STANDARD;
  const blockingStats = detailMode ? BLOCKING_STATS_DETAIL : BLOCKING_STATS_STANDARD;
  const defenceStats  = detailMode ? DEFENCE_STATS_DETAIL  : DEFENCE_STATS_STANDARD;

  const groups = [{ label: 'Attack', stats: offenceStats }];
  if (mode === 'offence_blocking' || mode === 'full_game')
    groups.push({ label: 'Blocking', stats: blockingStats });
  if (mode === 'full_game') {
    groups.push({ label: 'Defence', stats: defenceStats });
    groups.push({ label: 'Passing', stats: PASSING_STATS });
  }
  return groups;
}

// Read/write a stat through its definition, so callers don't have to care
// whether it's a real column or a virtual one like _continue.
function readStat(set, def) {
  return def.getCount ? def.getCount(set) : (set[def.key] || 0);
}

function writeStat(set, def, n) {
  const val = Math.max(0, n);
  if (def.setCount) def.setCount(set, val);
  else              set[def.key] = val;
}

// Fields Standard mode can't reach. Standard's Continue card still covers
// continuedMinus (it's in the total, and setCount can spill into it), so these
// are the only ones you genuinely can't touch without switching to Detail.
const DETAIL_ONLY_STATS = [
  { key: 'blockPlus',  label: 'Block+', modes: ['offence_blocking', 'full_game'] },
  { key: 'blockMinus', label: 'Block−', modes: ['offence_blocking', 'full_game'] },
  { key: 'digPlus',    label: 'Dig+',   modes: ['full_game'] },
];

// Just a lookup of id → label, derived from MODES so I don't have to keep
// two things in sync.
const MODE_LABELS = Object.fromEntries(MODES.map(m => [m.id, m.label]));

//                                ██
//                               ██
// ██████╗ ███████╗███╗   ██╗███████╗███████╗
// ██╔══██╗██╔════╝████╗  ██║██╔════╝██╔════╝
// ██████╔╝█████╗  ██╔██╗ ██║█████╗  █████╗
// ██╔══██╗██╔══╝  ██║╚██╗██║██╔══╝  ██╔══╝
// ██║  ██║███████╗██║ ╚████║███████╗███████╗
// ╚═╝  ╚═╝╚══════╝╚═╝  ╚═══╝╚══════╝╚══════╝
//
// ██╗  ██╗███████╗██╗      ███╗   ███╗███████╗██████╗
// ██║  ██║██╔════╝██║      ████╗ ████║██╔════╝██╔══██╗
// ███████║█████╗  ██║      ██╔████╔██║█████╗  ██████╔╝
// ██╔══██║██╔══╝  ██║      ██║╚██╔╝██║██╔══╝  ██╔══██╗
// ██║  ██║███████╗███████╗ ██║ ╚═╝ ██║███████╗██║  ██║
// ╚═╝  ╚═╝╚══════╝╚══════╝ ╚═╝     ╚═╝╚══════╝╚═╝  ╚═╝
//
// The efficiency formulas below (and the pass rating scale) are lifted
// directly from Renée Helmer's Excel workbook; she did the actual stat
// methodology, I just ported it to JavaScript.
// THIS IS HER EXPLICIT CREDIT.

function attackStats(t) {
  const attempts = t.kills + t.errors + t.continuedPlus + t.continuedMinus;
  return {
    attempts,
    // block kills bump efficiency but they aren't attack attempts, so they
    // only show up in the numerator
    efficiency: attempts ? (t.kills + t.blockKills - t.errors) / attempts : null,
  };
}

// Good pass % = (4-passes + 3-passes) / total. Both grades give the setter
// real options, so lumping them together as "good passes" is more useful than
// tracking 4s alone. 50%+ is a reasonable benchmark.
function calcPassPct(t) {
  const total = t.pass4 + t.pass3 + t.pass2 + t.pass1 + t.pass0;
  return total ? (t.pass4 + t.pass3) / total : null;
}

function bandColor(value, green, amber) {
  if (value === null) return 'var(--text-sec)';
  if (value >= green) return 'var(--success)';
  if (value >= amber) return 'var(--warning)';
  return 'var(--danger)';
}

// CSS colour token for ATTACK efficiency - green ≥30%, yellow ≥15%, red below.
// These are hitting-percentage benchmarks: .300 is strong, .150 is the floor of
// functional. Only use this for attack. See touchEffColor for the others.
const effColor = eff => bandColor(eff, 0.300, 0.150);

// Block and dig efficiency need their own scale. They used to share effColor,
// which quietly measured them against a hitting-percentage benchmark they have
// no relationship to - almost any competent blocking cleared 30%, so the colour
// was close to decorative.
//
// Both grade every touch as either positive or negative, so positives +
// negatives = touches, and the formula collapses to exactly:
//
//     efficiency = 1 − 2 × (negative-touch rate)
//
// That gives a benchmark worth having, because the bands can be set on the
// error rate and then read straight off:
//
//     ≤20% of touches negative  →  ≥60% efficiency  →  green
//     ≤30% of touches negative  →  ≥40% efficiency  →  amber
//     >30% of touches negative  →  <40% efficiency  →  red
//
// Attack has no such identity - continued balls are attempts that score nothing
// and block kills score without being attempts - which is exactly why it can't
// share a scale with these two.
const touchEffColor = eff => bandColor(eff, 0.600, 0.400);

// effColor's tokens work anywhere the browser does the painting, but Chart.js
// draws to a canvas and can't resolve var(--x) - it silently falls back to
// black, which is why the efficiency dots were all black regardless of value.
// Resolve to a literal colour before handing anything to a chart.
function resolveColor(token) {
  const m = String(token).trim().match(/^var\((--[\w-]+)\)$/);
  if (!m) return token;
  return getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() || token;
}

function pct(share) {
  return share === null ? '-' : (share * 100).toFixed(1) + '%';
}

function pctStr(val, total) {
  return pct(total ? val / total : null);
}

// Good pass % - 50%+ is the benchmark, same scale the README describes.
const passPctColor = share => bandColor(share, 0.50, 0.35);

// Passer rating sits on a 0-4 scale, so it needs its own thresholds rather
// than the 0-1 ones effColor uses.
const ratingColor = rating => bandColor(rating, 2.5, 2.2);

//  ██╗  ██╗███████╗██╗     ██████╗
//  ██║  ██║██╔════╝██║     ██╔══██╗
//  ███████║█████╗  ██║     ██████╔╝
//  ██╔══██║██╔══╝  ██║     ██╔═══╝
//  ██║  ██║███████╗███████╗██║
//  ╚═╝  ╚═╝╚══════╝╚══════╝╚═╝
//
// Plain-English explanations for every derived number, keyed so the same text
// can hang off a dashboard card, an accordion row, or anywhere else it shows
// up. Written for someone who doesn't already know volleyball stats - no
// jargon that isn't immediately unpacked.

const STAT_HELP = {
  killPct: {
    title: 'Kill %',
    body: 'Of every ball you attacked, how often it ended the rally in your favour. A kill is an attack the other team can\'t bring back. Kills ÷ total attacks.',
    formula: 'Kills ÷ attempts',
    weights: [
      ['Kill', '+1'],
      ['Error', '0'],
      ['Continue +', '0'],
      ['Continue −', '0'],
    ],
    denominator: 'Kills + errors + continues',
  },
  errorPct: {
    title: 'Error %',
    body: 'How often your attack ended the rally in their favour - hit out, into the net, or stuffed straight back down. Errors ÷ total attacks.',
    formula: 'Errors ÷ attempts',
    weights: [
      ['Error', '+1'],
      ['Kill', '0'],
      ['Continue +', '0'],
      ['Continue −', '0'],
    ],
    denominator: 'Kills + errors + continues',
  },
  efficiency: {
    title: 'Efficiency %',
    body: 'Kills minus errors, as a share of your attacks. It rewards putting balls away and punishes giving points back, so it says more than kill % on its own. Block kills count as a plus because they win the rally, but they aren\'t attacks so they stay out of the total. It goes negative if you make more errors than kills. 30%+ is strong, under 15% needs work.',
    formula: '(Kills + block kills − errors) ÷ attempts',
    weights: [
      ['Kill', '+1'],
      ['Block kill', '+1'],
      ['Error', '−1'],
      ['Continue +', '0'],
      ['Continue −', '0'],
    ],
    denominator: 'Kills + errors + continues — block kills stay out of the bottom',
  },
  attempts: {
    title: 'Attempts',
    body: 'Every ball you attacked - the kills, the errors, and the ones that stayed in play for someone else to deal with.',
    formula: 'A straight count',
    weights: [
      ['Kill', '+1'],
      ['Error', '+1'],
      ['Continue +', '+1'],
      ['Continue −', '+1'],
    ],
    denominator: 'Not a ratio — this is the total',
  },
  blockEff: {
    title: 'Block Efficiency',
    body: 'Your blocking with the damage subtracted. Blocks that scored and blocks that slowed the ball into a diggable one, minus blocks that handed them an easy ball or gave away the point outright - divided by every block you touched. Goes negative if you\'re doing more harm than good at the net. Every touch counts either for or against, so this is just your bad-touch rate doubled and flipped: 60%+ means one touch in five hurt you, under 40% means more than three in ten did.',
    formula: '(Block kills + plus − minus − errors) ÷ touches',
    weights: [
      ['Block kill', '+1'],
      ['Block +', '+1'],
      ['Block −', '−1'],
      ['Block error', '−1'],
    ],
    denominator: 'Every block you touched',
  },
  blockKillPct: {
    title: 'Block Kill %',
    body: 'How often a block ended the rally on the spot - the ball came straight back down on their side of the net.',
    formula: 'Block kills ÷ touches',
    weights: [
      ['Block kill', '+1'],
      ['Block +', '0'],
      ['Block −', '0'],
      ['Block error', '0'],
    ],
    denominator: 'Every block you touched',
  },
  blockErrPct: {
    title: 'Block Error %',
    body: 'How often a block cost you the point directly - into the net, out of bounds, or a touch called against you.',
    formula: 'Block errors ÷ touches',
    weights: [
      ['Block error', '+1'],
      ['Block kill', '0'],
      ['Block +', '0'],
      ['Block −', '0'],
    ],
    denominator: 'Every block you touched',
  },
  blockTouches: {
    title: 'Block Touches',
    body: 'Every block you got a hand on, good or bad. Blocks you never reached aren\'t counted - this only measures what you actually touched.',
    formula: 'A straight count',
    weights: [
      ['Block kill', '+1'],
      ['Block +', '+1'],
      ['Block −', '+1'],
      ['Block error', '+1'],
    ],
    denominator: 'Not a ratio — this is the total',
  },
  digEff: {
    title: 'Dig Efficiency',
    body: 'Your defence with the damage subtracted. Clean digs and playable digs, minus the ones you shanked, over every dig you went for. A clean dig is one the setter could actually run an offence from. Since every attempt counts either for or against, this is your shank rate doubled and flipped: 60%+ means you shanked one in five, under 40% means more than three in ten.',
    formula: '(Dig plus + digs − dig errors) ÷ attempts',
    weights: [
      ['Dig +', '+1'],
      ['Dig', '+1'],
      ['Dig error', '−1'],
    ],
    denominator: 'Every dig you went for',
  },
  digPerfectPct: {
    title: 'Perfect Dig %',
    body: 'How often your dig came up clean enough that the setter had real options - not just kept alive, but genuinely playable.',
    formula: 'Dig plus ÷ attempts',
    weights: [
      ['Dig +', '+1'],
      ['Dig', '0'],
      ['Dig error', '0'],
    ],
    denominator: 'Every dig you went for',
  },
  digErrPct: {
    title: 'Dig Error %',
    body: 'How often a dig attempt didn\'t come up at all - shanked away, straight down, or missed.',
    formula: 'Dig errors ÷ attempts',
    weights: [
      ['Dig error', '+1'],
      ['Dig +', '0'],
      ['Dig', '0'],
    ],
    denominator: 'Every dig you went for',
  },
  digAttempts: {
    title: 'Dig Attempts',
    body: 'Every ball you went for on defence, whether or not you came up with it.',
    formula: 'A straight count',
    weights: [
      ['Dig +', '+1'],
      ['Dig', '+1'],
      ['Dig error', '+1'],
    ],
    denominator: 'Not a ratio — this is the total',
  },
  goodPassPct: {
    title: 'Good Pass %',
    body: 'The share of your passes graded a 3 or a 4 - the ones that left the setter with real options rather than scrambling. Both grades get lumped together because either one gives you a functioning offence. 50%+ is a reasonable benchmark.',
    formula: '(4-Pass + 3-Pass) ÷ passes',
    weights: [
      ['4-Pass', '+1'],
      ['3-Pass', '+1'],
      ['2-Pass', '0'],
      ['1-Pass', '0'],
      ['0-Pass', '0'],
    ],
    denominator: 'Every serve you took',
  },
  passerRating: {
    title: 'Passer Rating',
    body: 'Your passes averaged out on the 0-4 scale: a 4 is perfect, a 0 is an ace against you. It\'s the number coaches usually quote, and unlike good pass % it gives partial credit for a 2. Around 2.3 is serviceable, 2.5 and up is good.',
    formula: '(4×4s + 3×3s + 2×2s + 1×1s) ÷ passes',
    weights: [
      ['4-Pass', '×4'],
      ['3-Pass', '×3'],
      ['2-Pass', '×2'],
      ['1-Pass', '×1'],
      ['0-Pass', '×0'],
    ],
    denominator: 'Every serve you took',
  },
  passAces: {
    title: '0-Pass %',
    body: 'How often a serve beat you outright for an ace, or your pass was unplayable. Straight loss of the rally.',
    formula: '0-Passes ÷ passes',
    weights: [
      ['0-Pass', '+1'],
      ['4-Pass', '0'],
      ['3-Pass', '0'],
      ['2-Pass', '0'],
      ['1-Pass', '0'],
    ],
    denominator: 'Every serve you took',
  },
  passAttempts: {
    title: 'Passes',
    body: 'Every serve you took, whatever grade it ended up being.',
    formula: 'A straight count',
    weights: [
      ['4-Pass', '+1'],
      ['3-Pass', '+1'],
      ['2-Pass', '+1'],
      ['1-Pass', '+1'],
      ['0-Pass', '+1'],
    ],
    denominator: 'Not a ratio — this is the total',
  },
};

// Tracks the popover that's currently open so a second tap anywhere closes it.
let openHelpPopover = null;

function closeHelpPopover() {
  if (!openHelpPopover) return;
  openHelpPopover.wrap.classList.remove('help-open');
  openHelpPopover.btn.setAttribute('aria-expanded', 'false');
  openHelpPopover = null;
}

document.addEventListener('click', closeHelpPopover);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeHelpPopover(); });

// Place the open bubble in viewport coordinates. It's position:fixed because
// accordions, cards and table wrappers all clip with overflow:hidden, which
// used to lop the bottom off any tooltip opened near the end of a section.
// Fixed escapes every clipping context; the cost is that we own the maths.
function positionOpenPopover() {
  if (!openHelpPopover) return;
  const { btn, pop } = openHelpPopover;

  const MARGIN = 8;
  pop.style.left = '0px';
  pop.style.top  = '0px';

  const btnRect = btn.getBoundingClientRect();
  const popRect = pop.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;

  let x = btnRect.left - MARGIN;                  // preferred: under the ⓘ
  x = Math.min(x, vw - MARGIN - popRect.width);   // don't run off the right
  x = Math.max(x, MARGIN);                        // ...or off the left

  let y = btnRect.bottom + MARGIN;                // preferred: below
  if (y + popRect.height > vh - MARGIN) {
    const above = btnRect.top - MARGIN - popRect.height;
    // Flip above if there's room, else pin to the bottom and let the bubble
    // scroll inside itself (max-height covers the rest).
    y = above >= MARGIN ? above : Math.max(MARGIN, vh - MARGIN - popRect.height);
  }

  pop.style.left = x + 'px';
  pop.style.top  = y + 'px';
}

// Follow the ⓘ rather than dismissing. Closing on scroll sounds tidy but the
// address bar sliding away on a phone counts as a scroll, which would snap the
// bubble shut the instant you opened one near the bottom of the screen.
window.addEventListener('scroll', positionOpenPopover, true);
window.addEventListener('resize', positionOpenPopover);

// An ⓘ button that opens a small popover explaining the stat. `title` on its
// own is no good here - it never fires on a touchscreen, and this is a phone
// app first.
function helpTip(key) {
  const help = STAT_HELP[key];
  if (!help) return document.createTextNode('');

  const wrap = document.createElement('span');
  wrap.className = 'help-wrap';

  const btn = document.createElement('button');
  btn.className = 'help-btn';
  btn.type = 'button';
  btn.textContent = 'ⓘ';
  btn.setAttribute('aria-label', `What is ${help.title}?`);
  btn.setAttribute('aria-expanded', 'false');

  const pop = document.createElement('span');
  pop.className = 'help-pop';
  pop.setAttribute('role', 'tooltip');

  const t = document.createElement('span');
  t.className = 'help-pop-title';
  t.textContent = help.title;

  const b = document.createElement('span');
  b.className = 'help-pop-body';
  b.textContent = help.body;

  pop.appendChild(t);
  pop.appendChild(b);

  // Weights table - what each event is worth in the numerator, and what the
  // whole thing gets divided by. Spelling this out beats prose for anyone
  // trying to reconcile a number against their own count.
  if (help.weights) {
    const f = document.createElement('span');
    f.className = 'help-pop-formula';
    f.textContent = help.formula;
    pop.appendChild(f);

    const table = document.createElement('span');
    table.className = 'help-weights';

    help.weights.forEach(([label, weight]) => {
      const row = document.createElement('span');
      row.className = 'help-weight-row' + (weight === '0' || weight === '×0' ? ' help-weight-zero' : '');

      const l = document.createElement('span');
      l.textContent = label;

      const w = document.createElement('span');
      w.className = 'help-weight-val';
      w.textContent = weight;

      row.appendChild(l);
      row.appendChild(w);
      table.appendChild(row);
    });

    pop.appendChild(table);

    const den = document.createElement('span');
    den.className = 'help-pop-den';
    den.textContent = 'Divided by: ' + help.denominator;
    pop.appendChild(den);
  }

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const wasOpen = openHelpPopover && openHelpPopover.wrap === wrap;
    closeHelpPopover();
    if (wasOpen) return;

    wrap.classList.add('help-open');
    btn.setAttribute('aria-expanded', 'true');
    openHelpPopover = { wrap, btn, pop };
    positionOpenPopover();
  });

  // Taps inside the bubble shouldn't dismiss it - you might be selecting text.
  pop.addEventListener('click', e => e.stopPropagation());

  wrap.appendChild(btn);
  wrap.appendChild(pop);
  return wrap;
}

function fmtDate(dateStr, opts = {}) {
  // Dates come back as plain YYYY-MM-DD. Parse at noon UTC so a -5 or +12
  // timezone doesn't shift the day backward when we render.
  const d = new Date(dateStr + 'T12:00:00Z');
  return d.toLocaleDateString('en-US', opts);
}

function initials(name) {
  return (name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}

// Per-device UI preferences, stored in localStorage. Not on the user record
// because Kobe's phone is allowed to look different from mine.
const SETTINGS_KEY = 'vs_settings';

const SETTINGS_DEFAULTS = {
  accentColor: '#FF6B35',
  // Entry-form toggles live here too, so the form opens the way you last left
  // it instead of resetting to Film + Standard every single time.
  entryMode:   'film',
  detailMode:  false,
  // Which of the blocking/passing/digging accordions you left open.
  openSections: {},
};

// Preset accent swatches. There's still a colour picker for anyone who wants
// something off-list.
const ACCENT_PRESETS = [
  '#FF6B35', '#60A5FA', '#34D399', '#FBBF24',
  '#F87171', '#A78BFA', '#F472B6',
];

let settings = loadSettings();

function loadSettings() {
  try {
    return { ...SETTINGS_DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
  } catch {
    return { ...SETTINGS_DEFAULTS };
  }
}

function saveSetting(key, value) {
  settings[key] = value;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  applyAccentColor();
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

function applyAccentColor() {
  document.documentElement.style.setProperty('--accent', settings.accentColor);
  // accent-muted is just the same colour at 12% - re-derive it whenever
  // accent changes so the two stay in sync.
  const { r, g, b } = hexToRgb(settings.accentColor);
  document.documentElement.style.setProperty('--accent-muted', `rgba(${r},${g},${b},0.12)`);
}

// One object holding all app state. render() reads from it; everything else
// mutates it in place.
const state = {
  page:        'dashboard',
  sessionId:   null,
  users:       [],
  currentUser: null,
  sessions:    [],      // sessions for the current user, cached after load
  entryState:  null,    // populated when on the entry/edit page
};

// Hold all active Chart.js instances so we can destroy them on navigate and
// avoid leaking canvas contexts when leaving the dashboard.
let chartInstances = [];

function setHasData(set) {
  return Object.values(set || {}).some(v => typeof v === 'number' && v > 0);
}

function emptySet() {
  return {
    kills: 0, errors: 0, continuedPlus: 0, continuedMinus: 0,
    blockKills: 0, blockPlus: 0, blockMinus: 0, blockErrors: 0,
    digPlus: 0, digs: 0, digErrors: 0,
    pass4: 0, pass3: 0, pass2: 0, pass1: 0, pass0: 0,
  };
}

function sumSets(sets) {
  const total = emptySet();
  sets.forEach(s => Object.keys(total).forEach(k => { total[k] += s[k] || 0; }));
  return total;
}

function modeSets({ mode, sets }) {
  const keys = getStatGroups(mode).flatMap(group => group.stats.map(stat => stat.key));
  return sets.map(set => ({ ...emptySet(), ...Object.fromEntries(keys.map(key => [key, set[key]])) }));
}

const sessionTotals = session => sumSets(modeSets(session));

function sessionEff(session) {
  return attackStats(sessionTotals(session)).efficiency;
}

function today() {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function entryContent({ eventName, eventDate, notes, mode, sets }) {
  return JSON.stringify([eventName, eventDate, notes, mode, sets]);
}

// Fresh entry-form state. Pass an existing session to pre-populate for editing.
function freshEntryState(editing = null) {
  const es = {
    eventName:  editing?.event_name  || '',
    eventDate:  editing?.event_date  || today(),
    notes:      editing?.notes       || '',
    mode:       editing?.mode        || 'offence',
    sets:       editing?.sets?.length
      ? editing.sets.map(s => sumSets([s]))
      : [emptySet()],
    activeTab:  0,               // 0 = Game Total, 1+ = Set N
    entryMode:  settings.entryMode,
    detailMode: settings.detailMode,  // false = Standard (condensed), true = Detail (full breakdown)
    tapHistory: [],              // for undo in Film Review
  };
  return { ...es, clean: entryContent(es) };
}

async function loadEntryState() {
  const session = state.page === 'edit' ? await api.getSession(state.sessionId) : null;
  const draftKey = `vs_draft_${state.currentUser.id}_${session?.id ?? 'new'}`;
  const fresh = { ...freshEntryState(session), draftKey };
  const draft = JSON.parse(localStorage.getItem(draftKey));

  // An edit draft only restores if the saved session hasn't changed since.
  if (!draft || (session && draft.clean !== fresh.clean)) return fresh;
  return { ...fresh, ...draft, restored: true };
}

function saveDraft(es) {
  if (entryContent(es) === es.clean) localStorage.removeItem(es.draftKey);
  else localStorage.setItem(es.draftKey, JSON.stringify(es));
}

//  ── Derived metrics for the three secondary disciplines ──────────────────────
//  Each returns { headline, headlineColor, rows[] } so the accordion header can
//  show one number and the body can list the breakdown. Shapes match on purpose
//  so one renderer handles all three.
//
//  Block and dig efficiency mirror attack efficiency: the good stuff minus the
//  damage, over everything you touched. They can go negative the same way.

// Composition ramp for the breakdown doughnuts. These categories are ORDERED
// (best outcome → worst), not just different from each other, so the colour job
// is diverging - two poles either side of a neutral - rather than a set of
// arbitrary categorical hues.
//
// Checked with the palette validator against the dark surface rather than by
// eye: worst adjacent pair is ΔE 15.2 for normal vision and 13.7 under deutan,
// both clear of the floors. The app's own --success/--danger tokens FAILED that
// check - #34D399 next to #6EE7B7 is ΔE 7.6, which almost nobody can separate
// as neighbouring slices - so the ramp below is re-stepped for this job.
const COMP_RAMP = {
  best:    '#0E9F6E',
  good:    '#34D399',
  neutral: '#8B90A8',
  poor:    '#F59E0B',
  worst:   '#DC2626',
};

// Doughnut showing what a discipline's touches were actually made of. Legal
// use of the form: part-to-whole, read at a glance, never more than 5 segments.
// Values live in the legend rather than on the slices - a number on every
// segment is noise, and thin slices have nowhere to put one.
function renderCompositionCard(title, { segments, total }) {
  const card = document.createElement('div');
  card.className = 'card comp-card';

  const heading = document.createElement('div');
  heading.className = 'chart-title';
  heading.textContent = title;
  card.appendChild(heading);

  const layout = document.createElement('div');
  layout.className = 'comp-layout';

  const wrap = document.createElement('div');
  wrap.className = 'comp-canvas-wrap';
  const canvas = document.createElement('canvas');
  wrap.appendChild(canvas);
  layout.appendChild(wrap);

  // Legend is always present - identity must never be carried by colour alone.
  const legend = document.createElement('div');
  legend.className = 'comp-legend';
  segments.forEach(s => {
    const row = document.createElement('div');
    row.className = 'comp-legend-row';

    const dot = document.createElement('span');
    dot.className = 'comp-dot';
    dot.style.background = s.color;

    const lbl = document.createElement('span');
    lbl.className = 'comp-legend-label';
    lbl.textContent = s.label;

    const val = document.createElement('span');
    val.className = 'comp-legend-val';
    val.textContent = `${s.value} · ${(s.value / total * 100).toFixed(0)}%`;

    row.append(dot, lbl, val);
    legend.appendChild(row);
  });
  layout.appendChild(legend);
  card.appendChild(layout);

  deferChartBuild(() => {
    chartInstances.push(new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: segments.map(s => s.label),
        datasets: [{
          data: segments.map(s => s.value),
          backgroundColor: segments.map(s => s.color),
          // 2px of surface between segments - the spacer that keeps adjacent
          // fills from reading as one blob.
          borderColor: '#1A1D27',
          borderWidth: 2,
          hoverOffset: 4,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        cutout: '58%',
        plugins: {
          legend: { display: false },   // we render our own, with values
          tooltip: {
            backgroundColor: '#1A1D27',
            borderColor: '#2E3350',
            borderWidth: 1,
            titleColor: '#F0F2FF',
            bodyColor: '#8B90A8',
            padding: 10,
            displayColors: false,
            callbacks: {
              label: c => `${c.raw} · ${(c.raw / total * 100).toFixed(1)}%`,
            },
          },
        },
      },
    }));
  });

  return card;
}

function attackMetrics(t) {
  const { attempts, efficiency } = attackStats(t);
  return {
    total: attempts,
    headline: pct(efficiency),
    headlineColor: effColor(efficiency),
    rows: [
      { label: 'Efficiency %', value: pct(efficiency), color: effColor(efficiency), help: 'efficiency' },
      { label: 'Kill %',       value: pctStr(t.kills, attempts), help: 'killPct' },
      { label: 'Error %',      value: pctStr(t.errors, attempts), color: 'var(--danger)', help: 'errorPct' },
      { label: 'Continue %',   value: pctStr(t.continuedPlus + t.continuedMinus, attempts), help: 'attempts' },
      { label: 'Attempts',     value: attempts, help: 'attempts' },
    ],
    segments: [
      { label: 'Kill',       value: t.kills,          color: COMP_RAMP.best },
      { label: 'Continue +', value: t.continuedPlus,  color: COMP_RAMP.good },
      { label: 'Continue −', value: t.continuedMinus, color: COMP_RAMP.poor },
      { label: 'Error',      value: t.errors,         color: COMP_RAMP.worst },
    ],
  };
}

function blockingMetrics(t) {
  const total = t.blockKills + t.blockPlus + t.blockMinus + t.blockErrors;
  const eff = total ? (t.blockKills + t.blockPlus - t.blockMinus - t.blockErrors) / total : null;
  return {
    total,
    headline: pct(eff),
    headlineColor: touchEffColor(eff),
    rows: [
      { label: 'Block efficiency', value: pct(eff), color: touchEffColor(eff), help: 'blockEff' },
      { label: 'Block kill %',     value: pctStr(t.blockKills, total), help: 'blockKillPct' },
      { label: 'Block error %',    value: pctStr(t.blockErrors, total), color: 'var(--danger)', help: 'blockErrPct' },
      { label: 'Touches',          value: total, help: 'blockTouches' },
    ],
    segments: [
      { label: 'Block kill',  value: t.blockKills,  color: COMP_RAMP.best },
      { label: 'Block +',     value: t.blockPlus,   color: COMP_RAMP.good },
      { label: 'Block −',     value: t.blockMinus,  color: COMP_RAMP.poor },
      { label: 'Block error', value: t.blockErrors, color: COMP_RAMP.worst },
    ],
  };
}

function diggingMetrics(t) {
  const total = t.digPlus + t.digs + t.digErrors;
  const eff = total ? (t.digPlus + t.digs - t.digErrors) / total : null;
  return {
    total,
    headline: pct(eff),
    headlineColor: touchEffColor(eff),
    rows: [
      { label: 'Dig efficiency', value: pct(eff), color: touchEffColor(eff), help: 'digEff' },
      { label: 'Perfect dig %',  value: pctStr(t.digPlus, total), help: 'digPerfectPct' },
      { label: 'Dig error %',    value: pctStr(t.digErrors, total), color: 'var(--danger)', help: 'digErrPct' },
      { label: 'Attempts',       value: total, help: 'digAttempts' },
    ],
    segments: [
      { label: 'Dig +',     value: t.digPlus,   color: COMP_RAMP.good },
      { label: 'Dig',       value: t.digs,      color: COMP_RAMP.neutral },
      { label: 'Dig error', value: t.digErrors, color: COMP_RAMP.worst },
    ],
  };
}

function passingMetrics(t) {
  const total = t.pass4 + t.pass3 + t.pass2 + t.pass1 + t.pass0;
  const good = calcPassPct(t);
  // Standard 0-4 serve-receive rating. 0-passes contribute nothing but still
  // count in the denominator, which is what drags the average down.
  const rating = total ? (4 * t.pass4 + 3 * t.pass3 + 2 * t.pass2 + t.pass1) / total : null;
  const ratingText = rating === null ? '-' : rating.toFixed(2);
  return {
    total,
    headline: ratingText,
    headlineColor: ratingColor(rating),
    rows: [
      { label: 'Good pass %',   value: pct(good), color: passPctColor(good), help: 'goodPassPct' },
      { label: 'Passer rating', value: ratingText, color: ratingColor(rating), help: 'passerRating' },
      { label: '0-pass %',      value: pctStr(t.pass0, total), color: 'var(--danger)', help: 'passAces' },
      { label: 'Passes',        value: total, help: 'passAttempts' },
    ],
    segments: [
      { label: '4-Pass', value: t.pass4, color: COMP_RAMP.best },
      { label: '3-Pass', value: t.pass3, color: COMP_RAMP.good },
      { label: '2-Pass', value: t.pass2, color: COMP_RAMP.neutral },
      { label: '1-Pass', value: t.pass1, color: COMP_RAMP.poor },
      { label: '0-Pass', value: t.pass0, color: COMP_RAMP.worst },
    ],
  };
}

const WIDE_DASH = { borderDash: [5, 4] };
const THIN_DASH = { borderDash: [4, 3], pointRadius: 3, pointHoverRadius: 5 };

const DISCIPLINES = [
  {
    key: 'attack', label: 'Attack', metrics: attackMetrics,
    chartTitle: 'Attack Over Time', totalLabel: 'Attempts',
    lines: [
      { label: 'Efficiency',   count: t => t.kills + t.blockKills - t.errors, fill: 0.1, pointColor: effColor, style: { pointRadius: 5, pointHoverRadius: 7 } },
      { label: 'Kill %',       count: t => t.kills,          color: '#60A5FA', style: WIDE_DASH },
      { label: 'Error %',      count: t => t.errors,         color: '#F87171', style: WIDE_DASH },
      { label: 'Cont Plus %',  count: t => t.continuedPlus,  color: '#6EE7B7', style: WIDE_DASH },
      { label: 'Cont Minus %', count: t => t.continuedMinus, color: '#FBBF24', style: WIDE_DASH },
    ],
  },
  {
    key: 'blocking', label: 'Blocking', metrics: blockingMetrics,
    chartTitle: 'Blocking Over Time',
    lines: [
      { label: 'Block Kill %',  count: t => t.blockKills,  color: '#34D399', fill: 0.08 },
      { label: 'Block Plus %',  count: t => t.blockPlus,   color: '#6EE7B7', style: THIN_DASH },
      { label: 'Block Error %', count: t => t.blockErrors, color: '#F87171', style: THIN_DASH },
    ],
  },
  {
    key: 'passing', label: 'Passing', metrics: passingMetrics,
    chartTitle: 'Passing Over Time',
    lines: [
      { label: '4-Pass %', count: t => t.pass4, color: '#34D399', fill: 0.08 },
      { label: '3-Pass %', count: t => t.pass3, color: '#6EE7B7' },
      { label: '2-Pass %', count: t => t.pass2, color: '#8B90A8' },
      { label: '1-Pass %', count: t => t.pass1, color: '#FBBF24' },
      { label: '0-Pass %', count: t => t.pass0, color: '#F87171' },
    ],
  },
  {
    key: 'digging', label: 'Digging', metrics: diggingMetrics,
    chartTitle: 'Defence Over Time',
    lines: [
      { label: 'Dig Plus %',  count: t => t.digPlus,   color: '#34D399', fill: 0.08 },
      { label: 'Dig %',       count: t => t.digs,      color: '#8B90A8', style: THIN_DASH },
      { label: 'Dig Error %', count: t => t.digErrors, color: '#F87171', style: THIN_DASH },
    ],
  },
];

function renderDisciplines(totals, { keyPrefix = '', sessions = [] } = {}) {
  return DISCIPLINES
    .map(discipline => ({ discipline, m: discipline.metrics(totals) }))
    .filter(({ m }) => m.total)
    .map(({ discipline, m }) => renderAccordion({
      key: keyPrefix + discipline.key,
      label: discipline.label,
      summary: m.headline,
      summaryColor: m.headlineColor,
      build: () => {
        const body = document.createElement('div');
        body.append(
          renderMetricRows(m.rows),
          renderCompositionCard(`${discipline.label} Breakdown`, m)
        );
        const chart = renderTrendChart(discipline, sessions);
        if (chart) body.append(chart);
        return body;
      },
    }));
}

// Renders the { rows } from the metric builders above as a labelled list, each
// with its own ⓘ explainer.
function renderMetricRows(rows) {
  const list = document.createElement('div');
  list.className = 'metric-list';

  rows.forEach(({ label, value, color, help }) => {
    const row = document.createElement('div');
    row.className = 'metric-row';

    const lbl = document.createElement('span');
    lbl.className = 'metric-label';
    lbl.textContent = label;
    if (help) lbl.appendChild(helpTip(help));

    const val = document.createElement('span');
    val.className = 'metric-value';
    val.textContent = value;
    if (color) val.style.color = color;

    row.appendChild(lbl);
    row.appendChild(val);
    list.appendChild(row);
  });

  return list;
}

// Collapsible section. The body is built lazily on first open - the dashboard
// puts charts in here, and Chart.js sizes itself to a hidden canvas as 0x0 if
// you build it while the section is still collapsed.
function renderAccordion({ key, label, summary, summaryColor, build }) {
  const wrap = document.createElement('div');
  wrap.className = 'accordion';

  const head = document.createElement('button');
  head.className = 'accordion-head';
  head.type = 'button';

  const caret = document.createElement('span');
  caret.className = 'accordion-caret';
  caret.textContent = '▸';

  const lbl = document.createElement('span');
  lbl.className = 'accordion-label';
  lbl.textContent = label;

  const sum = document.createElement('span');
  sum.className = 'accordion-summary';
  sum.textContent = summary;
  if (summaryColor) sum.style.color = summaryColor;

  head.appendChild(caret);
  const icon = document.createElement('span');
  icon.className = 'accordion-icon';
  icon.innerHTML = categoryIcon(label);
  head.appendChild(icon);
  head.appendChild(lbl);
  head.appendChild(sum);

  const body = document.createElement('div');
  body.className = 'accordion-body';

  let built = false;
  const openSections = settings.openSections || {};
  let open = !!openSections[key];

  function apply() {
    if (open && !built) { body.appendChild(build()); built = true; }
    wrap.classList.toggle('accordion-open', open);
    head.setAttribute('aria-expanded', String(open));
  }

  head.addEventListener('click', () => {
    open = !open;
    apply();
    // Remember it per device - if you always want blocking visible, it stays.
    saveSetting('openSections', { ...(settings.openSections || {}), [key]: open });
  });

  apply();
  wrap.appendChild(head);
  wrap.appendChild(body);
  return wrap;
}

async function navigate(page, opts = {}) {
  // Destroy all chart instances before navigating away.
  chartInstances.forEach(c => c.destroy());
  chartInstances = [];

  state.page = page;
  if (opts.sessionId !== undefined) state.sessionId = opts.sessionId;
  state.entryState = null;

  window.scrollTo({ top: 0, behavior: 'smooth' });
  await render();
}

// If you switch pages while one is loading, only the newest gets drawn.
let latestRender = 0;

async function render() {
  const thisRender = ++latestRender;
  renderNav();

  const main = document.getElementById('main');
  main.innerHTML = '';

  let el;
  try {
    if (!state.currentUser) {
      el = emptyStateEl(mascot('sleepy', 5), 'Welcome to VolleyStats', 'Add a user from the top-right to get started.');
    } else if (state.page === 'entry' || state.page === 'edit') {
      const es = state.entryState ?? await loadEntryState();
      if (thisRender !== latestRender) return;
      state.entryState = es;
      el = renderEntry();
    } else if (state.page === 'history') {
      el = await renderHistory();
    } else if (state.page === 'session') {
      el = await renderSession();
    } else {
      el = await renderDashboard();
    }
  } catch (e) {
    if (e.message === 'UNAUTHORIZED') {
      showPasswordGate();
      return;
    }
    el = emptyStateEl(mascot('oops', 5), 'Something went wrong', e.message || 'Unknown error');
  }

  if (thisRender === latestRender) main.appendChild(el);
}

function setGateMascot(mood) {
  const el = document.getElementById('gate-mascot');
  if (el) el.innerHTML = mascot(mood, 4);
}

function showPasswordGate() {
  setGateMascot('idle');
  document.getElementById('gate').hidden   = false;
  document.getElementById('app').hidden    = true;
  document.getElementById('gate-input').value = '';
  document.getElementById('gate-error').hidden = true;
}

function hidePasswordGate() {
  document.getElementById('gate').hidden = true;
  document.getElementById('app').hidden  = false;
}

function renderNav() {
  const nav = document.getElementById('nav');
  nav.innerHTML = '';

  const inner = document.createElement('div');
  inner.className = 'nav-inner';

  // Hamburger. Hidden on desktop by CSS - below 560px the links collapse into
  // a dropdown panel and this is what opens it.
  const menuBtn = document.createElement('button');
  menuBtn.className = 'nav-menu-btn';
  menuBtn.setAttribute('aria-label', 'Menu');
  menuBtn.setAttribute('aria-expanded', 'false');
  menuBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
    <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
  </svg>`;
  inner.appendChild(menuBtn);

  // Logo
  const logo = document.createElement('button');
  logo.className = 'nav-logo';
  logo.innerHTML = `${pip(true, 2)}<span>VolleyStats</span>`;
  logo.addEventListener('click', () => navigate('dashboard'));
  inner.appendChild(logo);

  // Page links
  const links = document.createElement('div');
  links.className = 'nav-links';

  [
    { page: 'dashboard', label: 'Dashboard' },
    { page: 'history',   label: 'History' },
    { page: 'entry',     label: 'Log Session' },
  ].forEach(({ page, label }) => {
    const btn = document.createElement('button');
    btn.className = 'nav-link' + (state.page === page ? ' active' : '');
    btn.textContent = label;
    // navigate() redraws the nav from scratch, so the panel closes itself.
    btn.addEventListener('click', () => navigate(page));
    links.appendChild(btn);
  });

  inner.appendChild(links);

  let menuOpen = false;

  function setMenu(open) {
    menuOpen = open;
    links.classList.toggle('nav-links-open', open);
    menuBtn.classList.toggle('active', open);
    menuBtn.setAttribute('aria-expanded', String(open));
  }

  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setMenu(!menuOpen);
    // Only listen while it's actually open, and once - otherwise every nav
    // redraw would stack another permanent listener on document.
    if (menuOpen) {
      document.addEventListener('click', () => setMenu(false), { once: true });
    }
  });

  // Right side: settings gear + user pill
  const actions = document.createElement('div');
  actions.className = 'nav-actions';

  const gearBtn = document.createElement('button');
  gearBtn.className = 'btn-icon';
  gearBtn.title = 'Settings';
  gearBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
  </svg>`;
  gearBtn.addEventListener('click', openSettingsModal);
  actions.appendChild(gearBtn);

  // User pill + dropdown
  const userWrap = document.createElement('div');
  userWrap.style.position = 'relative';

  const pill = document.createElement('button');
  pill.className = 'user-pill';

  const ini = document.createElement('span');
  ini.className = 'user-initials';
  ini.textContent = state.currentUser ? initials(state.currentUser.name) : '?';

  const uname = document.createElement('span');
  uname.className = 'user-name';
  uname.textContent = state.currentUser?.name || 'No user';

  const caret = document.createElement('span');
  caret.className = 'user-caret';
  caret.innerHTML = `<svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2 4l4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  pill.appendChild(ini);
  pill.appendChild(uname);
  pill.appendChild(caret);

  let dropOpen = false;
  let addingUser = false;
  let editingUserId = null;   // id of the user whose row is in rename mode

  pill.addEventListener('click', (e) => {
    e.stopPropagation();
    dropOpen = !dropOpen;
    renderDropdown();
    if (dropOpen) document.addEventListener('click', closeDropdown, { once: true });
  });

  function closeDropdown() {
    dropOpen = false;
    addingUser = false;
    editingUserId = null;
    renderDropdown();
  }

  function renderDropdown() {
    const existing = userWrap.querySelector('.user-dropdown');
    if (existing) existing.remove();
    if (!dropOpen) return;

    const drop = document.createElement('div');
    drop.className = 'user-dropdown';

    state.users.forEach(u => {
      if (editingUserId === u.id) {
        drop.appendChild(renameRow(u));
        return;
      }

      const isCurrent = u.id === state.currentUser?.id;

      const row = document.createElement('div');
      row.className = 'dropdown-row' + (isCurrent ? ' active' : '');

      const item = document.createElement('button');
      item.className = 'dropdown-item' + (isCurrent ? ' active' : '');

      // Name in its own span so a long one can ellipsis instead of shoving
      // the tick and the pencil off the edge.
      const label = document.createElement('span');
      label.className = 'dropdown-user-name';
      label.textContent = u.name;
      item.appendChild(label);

      if (isCurrent) {
        const check = document.createElement('span');
        check.style.cssText = 'margin-left:auto;font-size:0.7rem;opacity:0.7';
        check.textContent = '✓';
        item.appendChild(check);
      }
      item.addEventListener('click', () => {
        state.currentUser = u;
        localStorage.setItem('vs_user', u.id);
        navigate('dashboard');
      });

      const editBtn = document.createElement('button');
      editBtn.className = 'dropdown-edit';
      editBtn.title = `Rename ${u.name}`;
      editBtn.setAttribute('aria-label', `Rename ${u.name}`);
      editBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/>
      </svg>`;
      editBtn.addEventListener('click', e => {
        e.stopPropagation();
        editingUserId = u.id;
        addingUser = false;
        renderDropdown();
      });

      row.appendChild(item);
      row.appendChild(editBtn);
      drop.appendChild(row);
    });

    const divider = document.createElement('hr');
    divider.className = 'dropdown-divider';
    drop.appendChild(divider);

    if (addingUser) {
      const row = document.createElement('div');
      row.className = 'dropdown-add-row';

      const input = document.createElement('input');
      input.className = 'dropdown-add-input';
      input.placeholder = 'Name…';
      input.addEventListener('keydown', e => { if (e.key === 'Enter') doAdd(); });

      const addBtn = document.createElement('button');
      addBtn.className = 'btn-primary';
      addBtn.style.cssText = 'font-size:0.8rem;padding:6px 12px';
      addBtn.textContent = 'Add';
      addBtn.addEventListener('click', doAdd);

      async function doAdd() {
        const name = input.value.trim();
        if (!name) return;
        const user = await api.createUser(name).catch(() => null);
        if (!user) return;
        state.users = await api.getUsers().catch(() => state.users);
        state.currentUser = user;
        localStorage.setItem('vs_user', user.id);
        navigate('dashboard');
      }

      // Without this, clicking into the field bubbles to the document
      // handler below and shuts the dropdown before you can type.
      row.addEventListener('click', e => e.stopPropagation());

      row.appendChild(input);
      row.appendChild(addBtn);
      drop.appendChild(row);
      setTimeout(() => input.focus(), 0);
    } else {
      const newUserBtn = document.createElement('button');
      newUserBtn.className = 'dropdown-item';
      newUserBtn.style.color = 'var(--accent)';
      newUserBtn.textContent = '+ New User';
      newUserBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        addingUser = true;
        editingUserId = null;
        renderDropdown();
      });
      drop.appendChild(newUserBtn);
    }

    userWrap.appendChild(drop);
  }

  // The inline rename row that replaces a user's row when its pencil is
  // tapped. Renaming only touches the users table - sessions hang off
  // user_id, so every scored session follows the new name automatically.
  function renameRow(u) {
    const wrap = document.createElement('div');

    const row = document.createElement('div');
    row.className = 'dropdown-add-row';

    const input = document.createElement('input');
    input.className = 'dropdown-add-input';
    input.value = u.name;
    input.setAttribute('aria-label', `Rename ${u.name}`);

    const saveBtn = document.createElement('button');
    saveBtn.className = 'btn-primary';
    saveBtn.style.cssText = 'font-size:0.8rem;padding:6px 12px';
    saveBtn.textContent = 'Save';

    const errEl = document.createElement('div');
    errEl.className = 'dropdown-error';

    function cancel() {
      editingUserId = null;
      renderDropdown();
    }

    async function doRename() {
      const name = input.value.trim();
      // Nothing to send if it's blank or unchanged - just close the row.
      if (!name || name === u.name) return cancel();

      saveBtn.disabled = true;
      errEl.textContent = '';
      try {
        const updated = await api.updateUser(u.id, name);
        state.users = await api.getUsers().catch(() => state.users);
        // The pill and the dashboard header both read off currentUser, so it
        // needs the new record too - not just the users list.
        if (state.currentUser?.id === updated.id) state.currentUser = updated;
        editingUserId = null;
        dropOpen = false;
        await render();
      } catch (e) {
        if (e.message === 'UNAUTHORIZED') return showPasswordGate();
        // Duplicate names come back as a 409 - show it rather than failing
        // silently the way the add path does.
        saveBtn.disabled = false;
        errEl.textContent = e.message;
      }
    }

    input.addEventListener('keydown', e => {
      if (e.key === 'Enter')  doRename();
      if (e.key === 'Escape') cancel();
    });
    saveBtn.addEventListener('click', doRename);
    wrap.addEventListener('click', e => e.stopPropagation());

    row.appendChild(input);
    row.appendChild(saveBtn);
    wrap.appendChild(row);
    wrap.appendChild(errEl);

    setTimeout(() => { input.focus(); input.select(); }, 0);
    return wrap;
  }

  userWrap.appendChild(pill);
  actions.appendChild(userWrap);
  inner.appendChild(actions);
  nav.appendChild(inner);
}

function openSettingsModal() {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.addEventListener('click', e => e.stopPropagation());

  function rebuild() {
    modal.innerHTML = '';

    // Header
    const header = document.createElement('div');
    header.className = 'modal-header';
    const title = document.createElement('span');
    title.className = 'modal-title';
    title.textContent = 'Settings';
    const closeBtn = document.createElement('button');
    closeBtn.className = 'modal-close';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => backdrop.remove());
    header.appendChild(title);
    header.appendChild(closeBtn);
    modal.appendChild(header);

    // ── Accent colour
    const colourSection = document.createElement('div');
    colourSection.className = 'settings-section';
    const colourTitle = document.createElement('div');
    colourTitle.className = 'settings-section-title';
    colourTitle.textContent = 'Accent Color';
    colourSection.appendChild(colourTitle);

    const swatches = document.createElement('div');
    swatches.className = 'color-swatches';

    ACCENT_PRESETS.forEach(hex => {
      const swatch = document.createElement('button');
      swatch.className = 'color-swatch' + (settings.accentColor === hex ? ' selected' : '');
      swatch.style.background = hex;
      swatch.title = hex;
      swatch.addEventListener('click', () => {
        saveSetting('accentColor', hex);
        rebuild();
        renderNav();
      });
      swatches.appendChild(swatch);
    });

    // Custom colour picker for anyone who wants something off the preset list.
    const customRow = document.createElement('div');
    customRow.className = 'color-custom-row';
    const customInput = document.createElement('input');
    customInput.type = 'color';
    customInput.className = 'color-custom-input';
    customInput.value = settings.accentColor;
    customInput.title = 'Custom colour';
    customInput.addEventListener('input', e => {
      saveSetting('accentColor', e.target.value);
      renderNav();
    });
    const customLabel = document.createElement('span');
    customLabel.style.cssText = 'font-size:0.75rem;color:var(--text-sec)';
    customLabel.textContent = 'Custom';
    customRow.appendChild(customInput);
    customRow.appendChild(customLabel);
    swatches.appendChild(customRow);
    colourSection.appendChild(swatches);
    modal.appendChild(colourSection);

  }

  rebuild();
  backdrop.appendChild(modal);
  backdrop.addEventListener('click', () => backdrop.remove());
  document.body.appendChild(backdrop);
}

async function renderDashboard() {
  const page = document.createElement('div');
  page.className = 'page';

  // Refetch on every visit so edits + deletes elsewhere are reflected here.
  state.sessions = await api.getSessions(state.currentUser.id);

  // Chart wants oldest-first; the recent list wants newest-first.
  const chronological = [...state.sessions].reverse();
  const totals = sumSets(state.sessions.flatMap(modeSets));

  const header = document.createElement('div');
  header.className = 'page-header';
  const heading = document.createElement('h1');
  heading.className = 'page-heading';
  heading.textContent = 'Dashboard';
  const userName = document.createElement('span');
  userName.style.cssText = 'font-size:0.875rem;color:var(--text-sec)';
  userName.textContent = state.currentUser.name;
  header.appendChild(heading);
  header.appendChild(userName);
  page.appendChild(header);

  // ── Summary cards
  const trend = renderTrendCard(chronological);
  if (trend) page.appendChild(trend);

  page.appendChild(renderSummaryCards(totals, state.sessions.length));

  // ── All four disciplines fold away behind accordions, attack included, so
  //    they read as one set rather than one special case plus three others.
  //    Each header carries its headline number, so the figure is there without
  //    opening anything, and the charts inside build lazily on first open.
  page.append(...renderDisciplines(totals, { sessions: chronological }));

  // ── Recent sessions
  if (state.sessions.length > 0) {
    page.appendChild(renderRecentList(state.sessions));
  }

  return page;
}

function renderTrendCard(chronological) {
  const effs = chronological.map(sessionEff).filter(v => v !== null).slice(-3);
  if (effs.length < 2) return null;

  const rising = effs.every((v, i) => i === 0 || v > effs[i - 1]);

  const card = document.createElement('div');
  card.className = 'card trend-card';
  card.innerHTML = `${mascot(rising ? 'cheer' : 'idle', 4)}<span class="trend-tail" aria-hidden="true"></span>`;

  const bubble = document.createElement('div');
  bubble.className = 'trend-bubble';

  const title = document.createElement('div');
  title.className = 'trend-title';
  title.textContent = rising
    ? `Efficiency is up over your last ${effs.length} sessions.`
    : `Efficiency over your last ${effs.length} sessions.`;

  const sub = document.createElement('div');
  sub.className = 'trend-sub';
  sub.textContent = effs.map(pct).join(' → ');

  bubble.appendChild(title);
  bubble.appendChild(sub);
  card.appendChild(bubble);
  return card;
}

function renderSummaryCards(totals, sessionCount) {
  const row = document.createElement('div');
  row.className = 'cards-row';

  const { attempts, efficiency } = attackStats(totals);

  const cards = [
    { label: 'Kill %',       value: pctStr(totals.kills, attempts),  sub: 'all time', help: 'killPct' },
    { label: 'Error %',      value: pctStr(totals.errors, attempts), sub: 'all time', help: 'errorPct' },
    { label: 'Efficiency %', value: pct(efficiency), sub: 'all time', color: attempts ? effColor(efficiency) : null, help: 'efficiency' },
    { label: 'Attempts',     value: attempts ? attempts.toLocaleString() : '-', sub: `${sessionCount} session${sessionCount !== 1 ? 's' : ''}`, help: 'attempts' },
  ];

  cards.forEach(({ label, value, sub, color, help }) => {
    const card = document.createElement('div');
    card.className = 'card';

    const lbl = document.createElement('div');
    lbl.className = 'summary-card-label';
    lbl.textContent = label;
    lbl.appendChild(helpTip(help));

    const val = document.createElement('div');
    val.className = 'summary-card-value';
    val.textContent = value;
    if (color) val.style.color = color;

    const s = document.createElement('div');
    s.className = 'summary-card-sub';
    s.textContent = sub;

    card.appendChild(lbl);
    card.appendChild(val);
    card.appendChild(s);
    row.appendChild(card);
  });

  return row;
}

// Hex → rgba() for Chart.js background fills.
function hexToRgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

function drawChartTip({ chart, tooltip }, points, getRows) {
  const wrap = chart.canvas.parentNode;
  let el = wrap.querySelector('.chart-tip');
  if (!el) {
    el = document.createElement('div');
    el.className = 'chart-tip';
    wrap.appendChild(el);
  }

  if (tooltip.opacity === 0) { el.style.opacity = '0'; return; }

  const point = points[tooltip.dataPoints[0].dataIndex];
  el.innerHTML = '<div class="chart-tip-title"></div><div class="chart-tip-date"></div><table class="chart-tip-table"></table>';
  const [title, date, table] = el.children;
  title.textContent = point.session.event_name;
  date.textContent = fmtDate(point.session.event_date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  getRows(point).forEach(([label, value]) => {
    const tr = table.insertRow();
    tr.innerHTML = '<td class="chart-tip-lbl"></td><td class="chart-tip-val"></td>';
    tr.cells[0].textContent = label;
    tr.cells[1].textContent = value;
  });

  el.style.opacity = '1';

  // Flip left when caret is past 55% of chart width so it doesn't clip.
  const flipLeft  = tooltip.caretX > chart.width * 0.55;
  el.style.left   = flipLeft ? 'auto' : (tooltip.caretX + 14) + 'px';
  el.style.right  = flipLeft ? (chart.width - tooltip.caretX + 14) + 'px' : 'auto';
  el.style.top    = Math.max(0, tooltip.caretY - 20) + 'px';
}

// Charts can't be built the moment their card is created - the canvas isn't in
// the document yet, so Chart.js would size it against nothing. rAF is the right
// wait in the normal case (it fires after the page is attached and laid out),
// but it only fires while frames are being produced: not in a background tab,
// and not in a headless run once virtual time has moved on. Since accordions
// build their chart on open, that gap is reachable. Whichever timer arrives
// first wins, and the flag keeps it to one build.
function deferChartBuild(fn) {
  let done = false;
  const run = () => { if (done) return; done = true; fn(); };
  requestAnimationFrame(run);
  setTimeout(run, 50);
}

function renderTrendChart({ metrics, chartTitle, totalLabel, lines }, sessions) {
  const points = sessions
    .map(session => {
      const totals = sessionTotals(session);
      return { session, totals, total: metrics(totals).total };
    })
    .filter(point => point.total);
  if (points.length < 2) return null;

  const datasets = lines.map(({ label, count, fill, pointColor, color = settings.accentColor, style }) => {
    const data = points.map(p => +(count(p.totals) / p.total * 100).toFixed(1));
    const dots = pointColor ? data.map(v => resolveColor(pointColor(v / 100))) : color;
    return {
      label, data,
      borderColor: color, borderWidth: 2, tension: 0.3,
      fill: !!fill, backgroundColor: fill ? hexToRgba(color, fill) : 'transparent',
      pointBackgroundColor: dots, pointBorderColor: dots,
      pointRadius: 4, pointHoverRadius: 6,
      ...style,
    };
  });

  // Efficiency is the only line on this axis that can go negative - it's
  // (kills + block kills - errors) / attempts, so any session where errors
  // outnumber kills sits below zero. The axis used to be pinned at min:0,
  // which clipped those points clean out of the plot area: the line just
  // started at the 0% floor and a net-negative night read as break-even.
  // Drop the floor to the next 10% below the worst visible point instead.
  // Every other line here (kill/error/continued %) is 0-100 by construction,
  // so the floor only moves when the efficiency line is on and actually dips.
  const axisFloor = visible => Math.floor(Math.min(0, ...visible.flatMap(d => d.data)) / 10) * 10;

  const card = document.createElement('div');
  card.className = 'card';

  const header = document.createElement('div');
  header.className = 'chart-header';
  const title = document.createElement('div');
  title.className = 'chart-title';
  title.textContent = chartTitle;
  const controls = document.createElement('div');
  controls.className = 'chart-controls';
  header.append(title, controls);

  const wrap = document.createElement('div');
  wrap.className = 'chart-wrap';
  const canvas = document.createElement('canvas');
  wrap.appendChild(canvas);
  card.append(header, wrap);

  let chart = null;

  datasets.forEach(({ label }, i) => {
    const btn = document.createElement('button');
    btn.className = 'chart-toggle on-accent';
    btn.textContent = label;
    btn.addEventListener('click', () => {
      const show = !chart.isDatasetVisible(i);
      btn.classList.toggle('on-accent', show);
      chart.setDatasetVisibility(i, show);
      chart.options.scales.y.min = axisFloor(datasets.filter((_, j) => chart.isDatasetVisible(j)));
      chart.update();
    });
    controls.appendChild(btn);
  });

  const tipRows = point => [
    ...lines.map(({ label, count }) => [label, pctStr(count(point.totals), point.total)]),
    ...(totalLabel ? [[totalLabel, point.total]] : []),
  ];
  const isZeroLine = ctx => ctx.tick.value === 0 && ctx.chart.scales.y.min < 0;
  const axis = {
    grid: { color: '#2E3350' },
    ticks: { color: '#8B90A8', font: { size: 11 } },
    border: { color: '#2E3350' },
  };

  deferChartBuild(() => {
    chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: points.map(p => fmtDate(p.session.event_date, { month: 'short', day: 'numeric' })),
        datasets,
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: { enabled: false, external: ctx => drawChartTip(ctx, points, tipRows) },
        },
        scales: {
          x: axis,
          y: {
            ...axis,
            min: axisFloor(datasets), max: 100,
            grid: {
              color: ctx => (isZeroLine(ctx) ? '#4A4E66' : '#2E3350'),
              lineWidth: ctx => (isZeroLine(ctx) ? 2 : 1),
            },
            ticks: { ...axis.ticks, callback: v => v + '%' },
          },
        },
      },
    });
    chartInstances.push(chart);
  });

  return card;
}

function renderRecentList(sessions) {
  const wrap = document.createElement('div');
  wrap.className = 'card';
  wrap.style.padding = '0';
  wrap.style.overflow = 'hidden';

  const header = document.createElement('div');
  header.className = 'recent-header';

  const title = document.createElement('span');
  title.className = 'recent-title';
  title.textContent = 'Recent Sessions';

  const viewAll = document.createElement('button');
  viewAll.className = 'btn-ghost-link';
  viewAll.textContent = 'View all →';
  viewAll.addEventListener('click', () => navigate('history'));

  header.appendChild(title);
  header.appendChild(viewAll);
  wrap.appendChild(header);

  // Five most recent.
  sessions.slice(0, 5).forEach(s => {
    const eff = sessionEff(s);

    const row = document.createElement('div');
    row.className = 'recent-row';
    row.addEventListener('click', () => navigate('session', { sessionId: s.id }));

    const left = document.createElement('div');
    const eventName = document.createElement('div');
    eventName.className = 'recent-event';
    eventName.textContent = s.event_name;
    const date = document.createElement('div');
    date.className = 'recent-date';
    const setCount = Math.min(s.sets.length, 5);
    date.innerHTML = `<span class="recent-pips">${pip(true, 2).repeat(setCount)}</span>`;
    date.append(fmtDate(s.event_date, { month: 'short', day: 'numeric', year: 'numeric' }));
    left.appendChild(eventName);
    left.appendChild(date);

    const right = document.createElement('div');
    right.className = 'recent-right';

    const badge = document.createElement('span');
    badge.className = `mode-badge mode-${s.mode}`;
    badge.textContent = MODE_LABELS[s.mode] || s.mode;

    const effEl = document.createElement('div');
    effEl.className = 'recent-eff';
    effEl.style.color = eff !== null ? effColor(eff) : 'var(--text-dis)';
    effEl.textContent = pct(eff);

    right.appendChild(badge);
    right.appendChild(effEl);
    row.appendChild(left);
    row.appendChild(right);
    wrap.appendChild(row);
  });

  return wrap;
}

// The entry form is the one page that doesn't get a full redraw on every
// state change - that would steal focus out of the text inputs while you're
// mid-type. Instead, the text fields are rendered once, and Film Review taps
// / +- buttons swap out just the stats card and live preview underneath them.
function renderEntry() {
  const es = state.entryState;
  const isEdit = state.page === 'edit';

  const page = document.createElement('div');
  page.className = 'page-narrow';

  page.addEventListener('input', () => saveDraft(es));
  page.addEventListener('click', () => saveDraft(es));

  if (es.restored) {
    const note = document.createElement('div');
    note.className = 'draft-note';
    note.textContent = 'Restored your unsaved entry.';
    const discardBtn = document.createElement('button');
    discardBtn.className = 'btn-ghost';
    discardBtn.textContent = 'Discard';
    discardBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!confirm('Discard this unsaved entry?')) return;
      localStorage.removeItem(es.draftKey);
      navigate(state.page);
    });
    note.appendChild(discardBtn);
    page.appendChild(note);
  }

  // Session info - name, date, notes
  const infoCard = document.createElement('div');
  infoCard.className = 'card-sm';

  const infoLabel = document.createElement('div');
  infoLabel.className = 'section-label';
  infoLabel.textContent = 'Session Info';
  infoCard.appendChild(infoLabel);

  const stack = document.createElement('div');
  stack.className = 'field-stack';

  const submitBtn = document.createElement('button');
  submitBtn.className = 'submit-btn';
  submitBtn.textContent = isEdit ? 'Update Session' : 'Save Session';
  const syncSubmit = () => { submitBtn.disabled = !es.eventName.trim() || !es.eventDate; };
  syncSubmit();

  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.className = 'input';
  nameInput.placeholder = 'e.g. Tuesday League vs. Rebels';
  nameInput.value = es.eventName;
  nameInput.addEventListener('input', () => { es.eventName = nameInput.value; syncSubmit(); });

  const dateInput = document.createElement('input');
  dateInput.type = 'date';
  dateInput.className = 'input';
  dateInput.value = es.eventDate;
  dateInput.addEventListener('input', () => { es.eventDate = dateInput.value; syncSubmit(); });

  const notesInput = document.createElement('textarea');
  notesInput.className = 'input';
  notesInput.placeholder = 'Optional notes, context, conditions…';
  notesInput.rows = 3;
  notesInput.style.resize = 'vertical';
  notesInput.value = es.notes;
  notesInput.addEventListener('input', e => { es.notes = e.target.value; });

  stack.append(nameInput, dateInput, notesInput);
  infoCard.appendChild(stack);
  page.appendChild(infoCard);

  // Stat mode pills (Offence / Offence+Blocking / Full Game)
  const modeCard = document.createElement('div');
  modeCard.className = 'card-sm';
  const modeLabel = document.createElement('div');
  modeLabel.className = 'section-label';
  modeLabel.textContent = 'Stat Mode';
  modeCard.appendChild(modeLabel);

  const modeRow = document.createElement('div');
  modeRow.className = 'mode-row';
  MODES.forEach(m => {
    const btn = document.createElement('button');
    btn.className = 'mode-pill' + (es.mode === m.id ? ' active' : '');
    btn.textContent = m.label;
    btn.addEventListener('click', () => {
      es.mode = m.id;
      // Re-render the full entry page so the stat grid updates.
      page.replaceWith(renderEntry());
    });
    modeRow.appendChild(btn);
  });
  modeCard.appendChild(modeRow);
  page.appendChild(modeCard);

  // Tabs + the stat grid / Film Review buttons
  const statsCard = document.createElement('div');
  statsCard.className = 'card-sm';
  statsCard.id = 'stats-card';

  fillStatsCard(statsCard, es);

  page.appendChild(statsCard);

  // Live-updating preview bar (Kill% / Err% / Eff% / Att)
  page.appendChild(renderLivePreview(es));

  submitBtn.addEventListener('click', async () => {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving…';

    const payload = {
      userId:    state.currentUser.id,
      eventName: es.eventName,
      eventDate: es.eventDate,
      notes:     es.notes,
      mode:      es.mode,
      sets:      es.sets,
    };

    try {
      const saved = isEdit
        ? await api.updateSession(state.sessionId, payload)
        : await api.createSession(payload);
      localStorage.removeItem(es.draftKey);
      navigate('session', { sessionId: saved.id });
    } catch (err) {
      submitBtn.disabled = false;
      submitBtn.textContent = isEdit ? 'Update Session' : 'Save Session';
      alert('Save failed: ' + err.message);
    }
  });

  page.appendChild(submitBtn);
  return page;
}

function fillStatsCard(card, es) {
  card.innerHTML = '';
  renderTabBar(card, es);
  if (es.entryMode === 'film') renderFilmReview(card, es);
  else                         renderManualStats(card, es);
}

function refreshPreview(es) {
  document.getElementById('live-preview').replaceWith(renderLivePreview(es));
}

// Swap out just the stats card + preview without touching the text inputs
// above. Used by Film Review taps and +/− steppers so nothing steals focus.
function updateEntryStats(es) {
  fillStatsCard(document.getElementById('stats-card'), es);
  refreshPreview(es);
}

function renderTabBar(container, es) {
  const row = document.createElement('div');
  row.className = 'tab-bar-row';

  const tabs = document.createElement('div');
  tabs.className = 'tab-bar';

  // The Game Total tab is read-only - it shows aggregate totals across all sets.
  const totalTab = document.createElement('button');
  totalTab.className = 'tab' + (es.activeTab === 0 ? ' active' : '');
  totalTab.textContent = 'Game Total';
  totalTab.addEventListener('click', () => { es.activeTab = 0; updateEntryStats(es); });
  tabs.appendChild(totalTab);

  es.sets.forEach((_, i) => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;display:flex;align-items:center';

    const setTab = document.createElement('button');
    setTab.className = 'tab' + (es.activeTab === i + 1 ? ' active' : '');
    setTab.style.paddingRight = es.sets.length > 1 ? '24px' : '';
    setTab.innerHTML = `${pip(setHasData(es.sets[i]), 2)}<span>Set ${i + 1}</span>`;
    setTab.addEventListener('click', () => { es.activeTab = i + 1; updateEntryStats(es); });
    wrap.appendChild(setTab);

    if (es.sets.length > 1) {
      const rem = document.createElement('button');
      rem.className = 'tab-remove';
      rem.textContent = '×';
      rem.title = 'Remove set';
      rem.addEventListener('click', () => {
        if (setHasData(es.sets[i]) && !confirm(`Remove Set ${i + 1} and its stats?`)) return;
        es.sets.splice(i, 1);
        if (es.activeTab > i + 1 || es.activeTab > es.sets.length) es.activeTab--;
        es.tapHistory = es.tapHistory
          .filter(tap => tap.setIdx !== i)
          .map(tap => ({ ...tap, setIdx: tap.setIdx - (tap.setIdx > i ? 1 : 0) }));
        updateEntryStats(es);
      });
      wrap.appendChild(rem);
    }

    tabs.appendChild(wrap);
  });

  const addSet = document.createElement('button');
  addSet.className = 'btn-add-set';
  addSet.textContent = '+ Set';
  addSet.addEventListener('click', () => {
    es.sets.push(emptySet());
    es.activeTab = es.sets.length;
    updateEntryStats(es);
  });
  tabs.appendChild(addSet);

  row.appendChild(tabs);

  // ── Entry mode toggle (Film Review / Manual)
  const toggle = document.createElement('div');
  toggle.className = 'entry-toggle';

  [
    { id: 'film',   label: '🎬 Film Review' },
    { id: 'manual', label: '✎ Manual' },
  ].forEach(({ id, label }) => {
    const btn = document.createElement('button');
    btn.className = 'entry-toggle-btn' + (es.entryMode === id ? ' active' : '');
    btn.textContent = label;
    btn.addEventListener('click', () => {
      es.entryMode = id;
      saveSetting('entryMode', id);
      updateEntryStats(es);
    });
    toggle.appendChild(btn);
  });

  row.appendChild(toggle);
  container.appendChild(row);

  // Standard / Detail toggle - applies to both entry modes. In Film Review it
  // controls which tap buttons exist; in Manual it controls which number
  // inputs the grid renders.
  const detailRow = document.createElement('div');
  detailRow.className = 'detail-toggle-row';

  const detailLabel = document.createElement('span');
  detailLabel.className = 'detail-toggle-label';
  detailLabel.textContent = 'Stat depth';

  const detailControl = document.createElement('div');
  detailControl.className = 'segment-control';

  [
    { id: false, label: 'Standard' },
    { id: true,  label: 'Detail'   },
  ].forEach(({ id, label }) => {
    const btn = document.createElement('button');
    btn.className = 'segment-btn' + (es.detailMode === id ? ' active' : '');
    btn.textContent = label;
    btn.addEventListener('click', () => {
      es.detailMode = id;
      saveSetting('detailMode', id);
      updateEntryStats(es);
    });
    detailControl.appendChild(btn);
  });

  detailRow.appendChild(detailLabel);
  detailRow.appendChild(detailControl);
  container.appendChild(detailRow);
}

function renderManualStats(container, es) {
  const isReadOnly = es.activeTab === 0;
  const displayStats = isReadOnly ? sumSets(es.sets) : es.sets[es.activeTab - 1];

  if (isReadOnly) {
    const note = document.createElement('div');
    note.className = 'game-total-note';
    note.textContent = `Totals across all ${es.sets.length} set${es.sets.length > 1 ? 's' : ''}. Select a set tab to edit.`;
    container.appendChild(note);
  }

  getStatGroups(es.mode, es.detailMode).forEach(({ stats }, gi) => {
    if (gi > 0) {
      const sep = document.createElement('hr');
      sep.className = 'stat-section-sep';
      container.appendChild(sep);
    }

    const grid = document.createElement('div');
    grid.className = 'stat-grid';

    stats.forEach(def => {
      const { label } = def;

      if (isReadOnly) {
        const card = document.createElement('div');
        card.className = 'stat-card-readonly';
        card.innerHTML = `<div class="stat-label">${label}</div><div class="stat-divider"></div><div class="stat-value-display">${readStat(displayStats, def)}</div>`;
        grid.appendChild(card);
      } else {
        const set = displayStats;
        const card = document.createElement('div');
        card.className = 'stat-card';

        const lbl = document.createElement('div');
        lbl.className = 'stat-label';
        lbl.textContent = label;

        const div = document.createElement('div');
        div.className = 'stat-divider';

        const input = document.createElement('input');
        input.type = 'number';
        input.min = '0';
        input.className = 'stat-input';
        input.value = readStat(set, def);

        // Every write goes through writeStat, then refreshes the preview only -
        // redrawing the whole grid would yank the input out from under whoever
        // is mid-type.
        const commit = (n, syncInput) => {
          writeStat(set, def, n);
          if (syncInput) input.value = readStat(set, def);
          refreshPreview(es);
        };

        input.addEventListener('input', e => commit(parseInt(e.target.value) || 0, false));

        const btns = document.createElement('div');
        btns.className = 'stat-btns';

        const minusBtn = document.createElement('button');
        minusBtn.className = 'step-btn';
        minusBtn.textContent = '−';
        minusBtn.addEventListener('click', () => commit(readStat(set, def) - 1, true));

        const plusBtn = document.createElement('button');
        plusBtn.className = 'step-btn';
        plusBtn.textContent = '+';
        plusBtn.addEventListener('click', () => commit(readStat(set, def) + 1, true));

        btns.appendChild(minusBtn);
        btns.appendChild(plusBtn);
        card.appendChild(lbl);
        card.appendChild(div);
        card.appendChild(input);
        card.appendChild(btns);
        grid.appendChild(card);
      }
    });

    container.appendChild(grid);
  });

  // Standard hides a few fields outright. If the active set already has values
  // in them - typed in Detail, or carried in from an edited session - say so,
  // because they still count and they'll reappear in the session table after
  // saving. Nothing is cleared; this is just so it isn't a surprise.
  if (!es.detailMode && !isReadOnly) {
    const stranded = DETAIL_ONLY_STATS
      .filter(({ key, modes }) => modes.includes(es.mode) && (displayStats[key] || 0) > 0)
      .map(({ key, label }) => `${label} ${displayStats[key]}`);

    if (stranded.length) {
      const note = document.createElement('div');
      note.className = 'game-total-note';
      note.textContent = `ⓘ Set ${es.activeTab} also has ${stranded.join(', ')} — switch to Detail to edit these.`;
      container.appendChild(note);
    }
  }
}

function renderFilmReview(container, es) {
  // Game Total tab is read-only, so if it's the active tab default the taps
  // into Set 1 rather than throwing.
  const setIdx = es.activeTab === 0 ? 0 : es.activeTab - 1;

  if (es.sets.length > 1 && es.activeTab === 0) {
    const note = document.createElement('div');
    note.className = 'live-set-note';
    note.innerHTML = `Logging to <strong>Set 1</strong>. Switch to a set tab to log a different set.`;
    container.appendChild(note);
  }

  renderFilmLarge(container, es, setIdx);

  // Undo button + a small "Last: X" label
  const controls = document.createElement('div');
  controls.className = 'film-controls';

  const undoBtn = document.createElement('button');
  undoBtn.className = 'film-undo-btn';
  undoBtn.textContent = '↩ Undo';
  undoBtn.disabled = es.tapHistory.length === 0;
  undoBtn.addEventListener('click', () => {
    const last = es.tapHistory.pop();
    es.sets[last.setIdx][last.key] = Math.max(0, es.sets[last.setIdx][last.key] - 1);
    updateEntryStats(es);
  });

  const historyLabel = document.createElement('div');
  historyLabel.className = 'film-last';
  const lastTap = es.tapHistory[es.tapHistory.length - 1];
  if (lastTap) {
    const text = document.createElement('span');
    text.textContent = `Last: ${lastTap.label}`;
    historyLabel.appendChild(text);
    historyLabel.insertAdjacentHTML('beforeend', mascot(tapMood(lastTap.displayKey), 2));
  }

  controls.appendChild(undoBtn);
  controls.appendChild(historyLabel);
  container.appendChild(controls);
}

const CELEBRATE_KEYS = new Set(['kills', 'blockKills', 'digPlus', 'pass4']);
const CHEER_KEYS = new Set(['kills', 'blockKills', 'digPlus', 'pass4', 'continuedPlus', 'blockPlus', 'pass3']);
const OOPS_KEYS = new Set(['errors', 'blockErrors', 'digErrors', 'pass0']);

function tapMood(key) {
  if (CHEER_KEYS.has(key)) return 'cheer';
  if (OOPS_KEYS.has(key)) return 'oops';
  return 'idle';
}

function addTapBurst(btn) {
  btn.insertAdjacentHTML('beforeend',
    '<span class="film-burst-plus" aria-hidden="true">+1</span>' +
    `<span class="film-burst-spark" style="top:12px;left:14px">${sparkle('#FBBF24', 3)}</span>` +
    `<span class="film-burst-spark" style="top:34px;left:22px">${sparkle('var(--accent)', 2)}</span>` +
    `<span class="film-burst-spark" style="top:30px;right:18px">${sparkle('#FBBF24', 2)}</span>`);
}

function tapStat(es, setIdx, { key, label, tapKey = key }) {
  es.sets[setIdx][tapKey]++;
  es.tapHistory.push({ setIdx, key: tapKey, displayKey: key, label });
  updateEntryStats(es);

  // Animate the button that was just tapped.
  const btn = document.querySelector(`[data-stat-key="${key}"]`);
  btn.classList.add('tapped');
  if (CELEBRATE_KEYS.has(key)) addTapBurst(btn);
}

// 5-tier colour scale for Film Review tap-button counts. The tiers map to
// outcome quality: full green = point scored (kill, stuff block, dig plus,
// perfect pass), light green = play continues in our favour, grey = neutral
// play (regular dig, mid-grade pass, the combined _continue button in standard
// mode), yellow = continues in opponent's favour, red = point lost.
function statColor(key) {
  switch (key) {
    case 'kills': case 'blockKills': case 'digPlus': case 'pass4':
      return 'var(--success)';
    case 'continuedPlus': case 'blockPlus': case 'pass3':
      return 'var(--success-muted)';
    case 'digs': case 'pass2': case '_continue':
      return 'var(--text-sec)';
    case 'continuedMinus': case 'blockMinus': case 'pass1':
      return 'var(--warning)';
    case 'errors': case 'blockErrors': case 'digErrors': case 'pass0':
      return 'var(--danger)';
    default:
      return 'var(--text-sec)';
  }
}

function renderFilmLarge(container, es, setIdx) {
  getStatGroups(es.mode, es.detailMode).forEach(({ label: sectionLabel, stats }) => {
    const section = document.createElement('div');
    section.className = 'film-large-section';

    const heading = document.createElement('div');
    heading.className = 'film-large-section-label';
    heading.textContent = sectionLabel;
    section.appendChild(heading);

    const row = document.createElement('div');
    row.className = 'film-large-row';

    stats.forEach(def => {
      const btn = document.createElement('button');
      btn.className = 'film-tap-btn';
      btn.dataset.statKey = def.key;

      const count = document.createElement('div');
      count.className = 'film-tap-count';
      count.textContent = readStat(es.sets[setIdx], def);
      count.style.color = statColor(def.key);

      const lbl = document.createElement('div');
      lbl.textContent = def.label;

      btn.appendChild(count);
      btn.appendChild(lbl);
      btn.addEventListener('click', () => tapStat(es, setIdx, def));
      row.appendChild(btn);
    });

    section.appendChild(row);
    container.appendChild(section);
  });
}

function renderLivePreview(es) {
  const totals = sessionTotals(es);
  const { attempts, efficiency } = attackStats(totals);

  const card = document.createElement('div');
  card.className = 'preview-card';
  card.id = 'live-preview';

  [
    { label: 'Kill %',      value: pctStr(totals.kills, attempts) },
    { label: 'Error %',     value: pctStr(totals.errors, attempts) },
    { label: 'Efficiency',  value: pct(efficiency), color: attempts ? effColor(efficiency) : null },
    { label: 'Attempts',    value: attempts || '-' },
  ].forEach(({ label, value, color }, i, arr) => {
    const metric = document.createElement('div');
    metric.className = 'preview-metric';

    const lbl = document.createElement('div');
    lbl.className = 'preview-label';
    lbl.textContent = label;

    const val = document.createElement('div');
    val.className = 'preview-value';
    val.textContent = value;
    if (color) val.style.color = color;

    metric.appendChild(lbl);
    metric.appendChild(val);
    card.appendChild(metric);

    if (i < arr.length - 1) {
      const divider = document.createElement('div');
      divider.className = 'preview-divider';
      card.appendChild(divider);
    }
  });

  return card;
}

async function renderSession() {
  const session = await api.getSession(state.sessionId);

  const page = document.createElement('div');
  page.className = 'page';

  // ── Header card
  const headerCard = document.createElement('div');
  headerCard.className = 'card';

  const headerTop = document.createElement('div');
  headerTop.className = 'session-header-top';

  const left = document.createElement('div');

  const eventName = document.createElement('div');
  eventName.className = 'session-event-name';
  eventName.textContent = session.event_name;

  const meta = document.createElement('div');
  meta.className = 'session-meta';

  const dateEl = document.createElement('span');
  dateEl.className = 'session-date';
  dateEl.textContent = fmtDate(session.event_date, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const badge = document.createElement('span');
  badge.className = `mode-badge mode-${session.mode}`;
  badge.textContent = MODE_LABELS[session.mode] || session.mode;

  meta.appendChild(dateEl);
  meta.appendChild(badge);

  left.appendChild(eventName);
  left.appendChild(meta);

  // Notes section flips between read-only display and an inline textarea editor.
  let editingNotes = false;
  let noteDraft = session.notes || '';

  const notesEl = document.createElement('div');

  function renderNotes() {
    notesEl.innerHTML = '';
    if (!editingNotes) {
      if (session.notes) {
        const n = document.createElement('div');
        n.className = 'session-notes';
        n.textContent = session.notes;
        notesEl.appendChild(n);
      }
    } else {
      const ta = document.createElement('textarea');
      ta.className = 'input';
      ta.rows = 3;
      ta.style.cssText = 'resize:vertical;margin-top:12px';
      ta.value = noteDraft;
      ta.addEventListener('input', e => { noteDraft = e.target.value; });

      const btnRow = document.createElement('div');
      btnRow.style.cssText = 'display:flex;gap:8px;margin-top:8px';

      const saveBtn = document.createElement('button');
      saveBtn.className = 'btn-primary';
      saveBtn.style.cssText = 'font-size:0.8rem;padding:7px 14px';
      saveBtn.textContent = 'Save';
      saveBtn.addEventListener('click', async () => {
        await api.updateSession(session.id, { notes: noteDraft });
        session.notes = noteDraft;
        editingNotes = false;
        renderNotes();
        updateActionsPanel();
      });

      const cancelBtn = document.createElement('button');
      cancelBtn.className = 'btn-ghost';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.addEventListener('click', () => { editingNotes = false; renderNotes(); updateActionsPanel(); });

      btnRow.appendChild(saveBtn);
      btnRow.appendChild(cancelBtn);
      notesEl.appendChild(ta);
      notesEl.appendChild(btnRow);
      setTimeout(() => ta.focus(), 0);
    }
  }

  renderNotes();
  left.appendChild(notesEl);

  // Buttons on the right: Edit Notes, Edit Session, Delete (with a two-step confirm)
  const actions = document.createElement('div');
  actions.className = 'session-actions';

  let confirmDelete = false;

  function updateActionsPanel() {
    actions.innerHTML = '';
    if (!editingNotes) {
      const editNotesBtn = document.createElement('button');
      editNotesBtn.className = 'btn-ghost';
      editNotesBtn.textContent = 'Edit Notes';
      editNotesBtn.addEventListener('click', () => { editingNotes = true; renderNotes(); updateActionsPanel(); });
      actions.appendChild(editNotesBtn);
    }

    const editSessionBtn = document.createElement('button');
    editSessionBtn.className = 'btn-ghost';
    editSessionBtn.textContent = 'Edit Session';
    editSessionBtn.addEventListener('click', () => navigate('edit', { sessionId: session.id }));
    actions.appendChild(editSessionBtn);

    if (!confirmDelete) {
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'btn-danger';
      deleteBtn.textContent = 'Delete';
      deleteBtn.addEventListener('click', () => { confirmDelete = true; updateActionsPanel(); });
      actions.appendChild(deleteBtn);
    } else {
      const confirmLabel = document.createElement('span');
      confirmLabel.style.cssText = 'font-size:0.8rem;color:var(--danger);align-self:center';
      confirmLabel.textContent = 'Sure?';

      const yesBtn = document.createElement('button');
      yesBtn.className = 'btn-danger-solid';
      yesBtn.textContent = 'Yes, delete';
      yesBtn.addEventListener('click', async () => {
        await api.deleteSession(session.id);
        navigate('history');
      });

      const noBtn = document.createElement('button');
      noBtn.className = 'btn-ghost';
      noBtn.textContent = 'Cancel';
      noBtn.addEventListener('click', () => { confirmDelete = false; updateActionsPanel(); });

      actions.appendChild(confirmLabel);
      actions.appendChild(yesBtn);
      actions.appendChild(noBtn);
    }
  }

  updateActionsPanel();
  headerTop.appendChild(left);
  headerTop.appendChild(actions);
  headerCard.appendChild(headerTop);
  page.appendChild(headerCard);

  // ── Stats table
  page.appendChild(renderSetTable(session));

  // ── Blocking / passing / digging for this session, same accordions as the
  //    dashboard but scoped to one session and without the trend charts (a
  //    single session has nothing to trend against).
  page.append(...renderDisciplines(sessionTotals(session), { keyPrefix: 'sess-' }));

  // ── Back link
  const back = document.createElement('button');
  back.className = 'btn-ghost';
  back.style.alignSelf = 'flex-start';
  back.textContent = '← Back to History';
  back.addEventListener('click', () => navigate('history'));
  page.appendChild(back);

  return page;
}

function renderSetTable(session) {
  const wrap = document.createElement('div');
  wrap.className = 'table-wrap';

  const scroll = document.createElement('div');
  scroll.className = 'table-scroll';

  const table = document.createElement('table');
  table.className = 'stats-table';

  const hasDefence  = session.mode === 'full_game';
  const hasBlocking = hasDefence || session.mode === 'offence_blocking';

  const groups = [{ label: 'Hitting', cols: ['K', 'Err', 'C+', 'C−', 'Att', 'Kill%', 'Err%', 'Eff%'] }];
  if (hasBlocking) groups.push({ label: 'Blocking', cols: ['Blk', 'B+', 'B−', 'BE'] });
  if (hasDefence)  groups.push({ label: 'Defence',  cols: ['D+', 'Dig', 'DE', '4+3%'] });

  // Two-row header: top row is the column-group label, bottom row is the stats.
  const thead = document.createElement('thead');
  const tr1 = thead.insertRow();
  const tr2 = thead.insertRow();

  const setTh = document.createElement('th');
  setTh.className = 'th-set';
  setTh.rowSpan = 2;
  setTh.textContent = 'Set';
  tr1.appendChild(setTh);

  groups.forEach(({ label, cols }, gi) => {
    const groupTh = document.createElement('th');
    groupTh.colSpan = cols.length;
    if (gi) groupTh.className = 'th-group-sep';
    groupTh.textContent = label;
    tr1.appendChild(groupTh);

    cols.forEach((col, i) => {
      const th = document.createElement('th');
      if (gi && !i) th.className = 'th-group-sep';
      th.textContent = col;
      tr2.appendChild(th);
    });
  });
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  const sets = modeSets(session);
  const hasPerSet = sets.length > 1;

  if (hasPerSet) {
    sets.forEach((set, i) => {
      tbody.appendChild(buildSetRow(set, `Set ${i + 1}`, hasBlocking, hasDefence));
    });
  }

  const totalRow = buildSetRow(sumSets(sets), 'Total', hasBlocking, hasDefence);
  totalRow.className = 'tr-total';
  tbody.appendChild(totalRow);

  if (!hasPerSet) {
    const noteRow = document.createElement('tr');
    const noteTd = document.createElement('td');
    noteTd.colSpan = 20;
    noteTd.style.cssText = 'color:var(--text-dis);font-style:italic;font-size:0.8rem';
    noteTd.textContent = 'No per-set breakdown available';
    noteRow.appendChild(noteTd);
    tbody.appendChild(noteRow);
  }

  table.appendChild(tbody);
  scroll.appendChild(table);
  wrap.appendChild(scroll);
  return wrap;
}

function buildSetRow(t, label, hasBlocking, hasDefence) {
  const { attempts, efficiency } = attackStats(t);
  const tr = document.createElement('tr');

  function td(content, cls) {
    const el = tr.insertCell();
    if (cls) el.className = cls;
    el.textContent = content;
    return el;
  }

  td(label, 'td-set-label');
  [t.kills, t.errors, t.continuedPlus, t.continuedMinus, attempts].forEach(n => td(n));
  td(pctStr(t.kills,  attempts));
  td(pctStr(t.errors, attempts));

  const effTd = td(pct(efficiency));
  if (efficiency !== null) { effTd.style.color = effColor(efficiency); effTd.style.fontWeight = '700'; }

  if (hasBlocking) {
    td(t.blockKills, 'td-group-sep');
    [t.blockPlus, t.blockMinus, t.blockErrors].forEach(n => td(n));
  }

  if (hasDefence) {
    td(t.digPlus, 'td-group-sep');
    [t.digs, t.digErrors, pct(calcPassPct(t))].forEach(n => td(n));
  }

  return tr;
}

async function renderHistory() {
  state.sessions = await api.getSessions(state.currentUser.id);

  const page = document.createElement('div');
  page.className = 'page';

  const header = document.createElement('div');
  header.className = 'page-header';
  const heading = document.createElement('h1');
  heading.className = 'page-heading';
  heading.textContent = 'History';
  const logBtn = document.createElement('button');
  logBtn.className = 'btn-primary';
  logBtn.style.fontSize = '0.85rem';
  logBtn.textContent = '+ Log Session';
  logBtn.addEventListener('click', () => navigate('entry'));
  header.appendChild(heading);
  header.appendChild(logBtn);
  page.appendChild(header);

  if (!state.sessions.length) {
    page.appendChild(emptyStateEl(mascot('sleepy', 5), 'No sessions yet', 'Log your first session to get started.'));
    return page;
  }

  // Toolbar: date filter
  const toolbar = document.createElement('div');
  toolbar.className = 'history-toolbar';

  const dateFilter = document.createElement('input');
  dateFilter.type = 'date';
  dateFilter.className = 'history-filter-input';
  dateFilter.title = 'Filter by date';
  toolbar.appendChild(dateFilter);
  page.appendChild(toolbar);

  // Table in a card
  // table-card handles the padding and the sideways scroll. Inline
  // overflow:hidden here used to clip the Efficiency column off the right
  // edge on a narrow phone with no way to scroll to it.
  const card = document.createElement('div');
  card.className = 'card table-card';

  let sortKey = 'event_date';
  let sortDir = -1; // -1 = descending, default to newest-first

  function rebuildTable() {
    card.innerHTML = '';
    const filterVal = dateFilter.value;

    let rows = [...state.sessions];

    if (filterVal) rows = rows.filter(s => s.event_date === filterVal);

    rows.sort((a, b) => {
      let va = a[sortKey], vb = b[sortKey];
      if (sortKey === 'efficiency') {
        va = sessionEff(a);
        vb = sessionEff(b);
      }
      if (va < vb) return -1 * sortDir;
      if (va > vb) return  1 * sortDir;
      return 0;
    });

    const table = document.createElement('table');
    table.className = 'history-table';

    const thead = document.createElement('thead');
    const tr = document.createElement('tr');

    const cols = [
      { key: 'event_name', label: 'Event' },
      { key: 'event_date', label: 'Date' },
      { key: null,         label: 'Mode' },
      { key: 'efficiency', label: 'Efficiency' },
    ];

    cols.forEach(col => {
      const th = document.createElement('th');
      th.className = col.key === sortKey ? 'sorted' : '';
      th.innerHTML = col.label + (col.key ? `<span class="sort-arrow">${col.key === sortKey ? (sortDir === 1 ? '↑' : '↓') : '⇅'}</span>` : '');
      if (col.key) {
        th.addEventListener('click', () => {
          if (sortKey === col.key) sortDir *= -1;
          else { sortKey = col.key; sortDir = -1; }
          rebuildTable();
        });
      }
      tr.appendChild(th);
    });

    thead.appendChild(tr);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');

    if (!rows.length) {
      const emptyRow = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 4;
      td.style.cssText = 'text-align:center;color:var(--text-dis);padding:32px;font-style:italic';
      td.textContent = 'No sessions match the current filter.';
      emptyRow.appendChild(td);
      tbody.appendChild(emptyRow);
    }

    rows.forEach(s => {
      const eff = sessionEff(s);
      const tr = document.createElement('tr');
      tr.addEventListener('click', () => navigate('session', { sessionId: s.id }));

      const nameTd = document.createElement('td');
      nameTd.className = 'history-event';
      nameTd.textContent = s.event_name;

      const dateTd = document.createElement('td');
      dateTd.textContent = fmtDate(s.event_date, { month: 'short', day: 'numeric', year: 'numeric' });

      const modeTd = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = `mode-badge mode-${s.mode}`;
      badge.textContent = MODE_LABELS[s.mode] || s.mode;
      modeTd.appendChild(badge);

      const effTd = document.createElement('td');
      effTd.className = 'history-eff';
      effTd.style.color = eff !== null ? effColor(eff) : 'var(--text-dis)';
      effTd.textContent = pct(eff);

      tr.appendChild(nameTd);
      tr.appendChild(dateTd);
      tr.appendChild(modeTd);
      tr.appendChild(effTd);
      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    card.appendChild(table);
  }

  dateFilter.addEventListener('input', rebuildTable);
  rebuildTable();
  page.appendChild(card);
  return page;
}

function emptyStateEl(icon, title, sub) {
  const el = document.createElement('div');
  el.className = 'empty-state';
  el.innerHTML = `<div class="empty-icon">${icon}</div><div class="empty-title"></div><div class="empty-sub"></div>`;
  el.querySelector('.empty-title').textContent = title;
  el.querySelector('.empty-sub').textContent = sub;
  return el;
}

async function enterApp() {
  state.users = await api.getUsers();
  const lastUserId = parseInt(localStorage.getItem('vs_user'));
  state.currentUser = state.users.find(u => u.id === lastUserId) || state.users[0] || null;
  hidePasswordGate();
  await render();
}

async function init() {
  applyAccentColor();
  setGateMascot('idle');
  if (window.Chart) window.Chart.defaults.font.family = "'IBM Plex Mono', monospace";

  const gateForm = document.getElementById('gate-form');
  gateForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    // Stash the password and try a real call - if it's wrong, the API will
    // throw UNAUTHORIZED and we'll clear it back out.
    sessionStorage.setItem('vs_pw', document.getElementById('gate-input').value);

    try {
      await enterApp();
    } catch (err) {
      const wrongPassword = err.message === 'UNAUTHORIZED';
      const gateError = document.getElementById('gate-error');
      gateError.textContent = wrongPassword ? 'Wrong password.' : 'Could not connect to server.';
      gateError.hidden = false;
      setGateMascot('oops');
      if (!wrongPassword) return;

      sessionStorage.removeItem('vs_pw');
      const card = document.querySelector('.gate-card');
      card.classList.add('gate-shake');
      card.addEventListener('animationend', () => card.classList.remove('gate-shake'), { once: true });
    }
  });

  // If sessionStorage still has the password from a previous tab load, try
  // skipping the gate. Refreshes feel instant when this works.
  if (sessionStorage.getItem('vs_pw')) {
    try {
      await enterApp();
    } catch {
      // Password no longer works (e.g. rotated), drop it and let the gate show.
      sessionStorage.removeItem('vs_pw');
    }
  }
}

init();
