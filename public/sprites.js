const PALETTE = {
  O: '#0B0D12',
  Y: '#FFD21F',
  N: '#2346C8',
  S: '#D9A400',
  E: '#0F1117',
  C: '#FF9C7A',
  T: 'var(--accent)',
  K: '#FBBF24',
  Z: '#8B90A8',
  D: '#5B8DEF',
  A: 'var(--accent)',
  B: '#5B8DEF',
  M: '#2E4C8C',
  P: '#A78BFA',
  W: '#F0F2FF',
  G: '#2DD4BF',
  F: '#2E3350',
  R: '#4A4E66',
};

const MASCOTS = {
  idle: [
    '....................',
    '....................',
    '........OOOO........',
    '......OOYYYYOO......',
    '.....OYYYYYYYYO.....',
    '....OYYYYYYYYNNO....',
    '...ONNYYYYYYNNNNO...',
    '...ONNNNNNNNNNNNO...',
    '..ONNNNNNNNNNYYYSO..',
    '..ONYYNNNNNNYYYYSO..',
    '..OYYYNNNYYYYYYYSO..',
    '.OOYYNNNYEYYYEYYSOO.',
    'O.OYNNNYYEYYYEYYSO.O',
    '...ONNNYCYEYEYCSO...',
    '....ONNYYYYEYYSO....',
    '.....ONNYYYYYSO.....',
    '......OOYYSSOO......',
    '........OOOO........',
  ],
  cheer: [
    '....................',
    '.K................K.',
    'KKK.....OOOO.....KKK',
    '.K....OOYYYYOO....K.',
    '.....OYYYYYYYYO.....',
    '....OYYYYYYYYNNO....',
    'O..ONNYYYYYYNNNNO..O',
    'O..ONNNNNNNNNNNNO..O',
    '.OONNNNNNNNNNYYYSOO.',
    '.OONYYNNNNNNYYYYSOO.',
    '..OYYYNNNYYYYYYYSO..',
    '..OYYNNNYEYYYEYYSO..',
    '..OYNNNYEYEYEYEYSO..',
    '...ONNNYCYEEEYCSO...',
    '....ONNYYYYTYYSO....',
    '.....ONNYYYYYSO.....',
    '......OOYYSSOO......',
    '........OOOO........',
  ],
  sleepy: [
    '...............ZZZZ.',
    '.................Z..',
    '........OOOO....Z...',
    '......OOYYYYOO.ZZZZ.',
    '.....OYYYYYYYYO.....',
    '....OYYYYYYYYNNO....',
    '...ONNYYYYYYNNNNO...',
    '...ONNNNNNNNNNNNO...',
    '..ONNNNNNNNNNYYYSO..',
    '..ONYYNNNNNNYYYYSO..',
    '..OYYYNNNYYYYYYYSO..',
    '.OOYYNNNYYYYYYYYSOO.',
    'O.OYNNNYEEYYYEEYSO.O',
    '...ONNNYCYYYYYCSO...',
    '....ONNYYYYEYYSO....',
    '.....ONNYYYYYSO.....',
    '......OOYYSSOO......',
    '........OOOO........',
  ],
  oops: [
    '....................',
    '....................',
    '........OOOO........',
    '......OOYYYYOO.....D',
    '.....OYYYYYYYYO...DD',
    '....OYYYYYYYYNNO..DD',
    '...ONNYYYYYYNNNNO...',
    '...ONNNNNNNNNNNNO...',
    '..ONNNNNNNNNNYYYSO..',
    '..ONYYNNNNNNYYYYSO..',
    '..OYYYNNNYYYYYYYSO..',
    '.OOYYNNNYEYYYEYYSOO.',
    'O.OYNNNYYEYYYEYYSO.O',
    '...ONNNYYYYEYYYSO...',
    '....ONNYYYEYEYSO....',
    '.....ONNYYYYYSO.....',
    '......OOYYSSOO......',
    '........OOOO........',
  ],
};

const ICONS = {
  attack: [
    '.....OO.',
    '....OAAO',
    '...OAAO.',
    '..OAAOO.',
    '.OAAAAAO',
    '..OOAAO.',
    '..OAAO..',
    '.OAAO...',
    'OAAO....',
    '.OO.....',
  ],
  blocking: [
    '.OOOOOOO.',
    'OBBBMBBBO',
    'OBBBMBBBO',
    'OMMMMMMMO',
    'OBMBBBMBO',
    'OBMBBBMBO',
    'OMMMMMMMO',
    'OBBBMBBBO',
    '.OOOOOOO.',
  ],
  passing: [
    '...OOO...',
    '..OPPPO..',
    '.OPWWWPO.',
    'OPWPPPWPO',
    'OPWPWPWPO',
    'OPWPPPWPO',
    '.OPWWWPO.',
    '..OPPPO..',
    '...OOO...',
  ],
  digging: [
    '...OOO...',
    '..OGGGO..',
    '.OOGGGOO.',
    'OGGGGGGGO',
    '.OGGGGGO.',
    '..OGGGO..',
    '...OGO...',
    '....O....',
  ],
};

const PIP_ON = [
  '..OOOO..',
  '.OYYYNO.',
  'ONYYNNYO',
  'ONNNNYYO',
  'OYNYYYSO',
  'OYNYYSSO',
  '.ONYSSO.',
  '..OOOO..',
];

const PIP_OFF = [
  '..RRRR..',
  '.RFFFFR.',
  'RFFFFFFR',
  'RFFFFFFR',
  'RFFFFFFR',
  'RFFFFFFR',
  '.RFFFFR.',
  '..RRRR..',
];

const SPARKLE = ['.X.', 'XXX', '.X.'];

function toSvg(rows, scale, palette = PALETTE) {
  const runs = {};
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      if (c === '.') { x++; continue; }
      let n = 1;
      while (row[x + n] === c) n++;
      (runs[c] ||= []).push(`M${x} ${y}h${n}v1h-${n}z`);
      x += n;
    }
  });

  const w = rows[0].length;
  const h = rows.length;
  const paths = Object.entries(runs)
    .map(([c, d]) => `<path style="fill:${palette[c]}" d="${d.join('')}"/>`)
    .join('');

  return `<svg class="sprite" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${paths}</svg>`;
}

export function mascot(mood, scale) {
  return toSvg(MASCOTS[mood], scale);
}

export function categoryIcon(label) {
  return toSvg(ICONS[label.toLowerCase()], 2);
}

export function pip(on, scale) {
  return toSvg(on ? PIP_ON : PIP_OFF, scale);
}

export function sparkle(color, scale) {
  return toSvg(SPARKLE, scale, { X: color });
}
