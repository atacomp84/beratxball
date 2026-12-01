import { Brick, BrickKind, LevelDefinition } from './types';

interface BrickStyle {
  kind: BrickKind;
  hp: number;
  color: string;
  highlightColor: string;
  shadowColor: string;
}

// Legend for level layout characters:
// '.' = empty
// 'R' = Kırmızı (1 hit)
// 'O' = Turuncu (1 hit)
// 'Y' = Altın Sarısı (1 hit)
// 'G' = Zümrüt Yeşili (1 hit)
// 'C' = Camgöbeği (1 hit)
// 'B' = Kobalt Mavisi (1 hit)
// 'V' = Mor / Eflatun (1 hit)
// 'S' = Gümüş Zırhlı (2 hits)
// 'H' = Çelik / Altın Zırhlı (3 hits)
// 'X' = Patlayıcı TNT Tuğla (1 hit, zincirleme patlama)

const BRICK_PALETTE: Record<string, BrickStyle> = {
  R: {
    kind: 'standard',
    hp: 1,
    color: '#DC2626',
    highlightColor: '#FCA5A5',
    shadowColor: '#7F1D1D',
  },
  O: {
    kind: 'standard',
    hp: 1,
    color: '#EA580C',
    highlightColor: '#FDBA74',
    shadowColor: '#7C2D12',
  },
  Y: {
    kind: 'standard',
    hp: 1,
    color: '#D97706',
    highlightColor: '#FDE68A',
    shadowColor: '#78350F',
  },
  G: {
    kind: 'standard',
    hp: 1,
    color: '#059669',
    highlightColor: '#6EE7B7',
    shadowColor: '#064E3B',
  },
  C: {
    kind: 'standard',
    hp: 1,
    color: '#0891B2',
    highlightColor: '#67E8F9',
    shadowColor: '#164E63',
  },
  B: {
    kind: 'standard',
    hp: 1,
    color: '#2563EB',
    highlightColor: '#93C5FD',
    shadowColor: '#1E3A8A',
  },
  V: {
    kind: 'standard',
    hp: 1,
    color: '#7C3AED',
    highlightColor: '#C4B5FD',
    shadowColor: '#4C1D95',
  },
  S: {
    kind: 'armored',
    hp: 2,
    color: '#64748B',
    highlightColor: '#E2E8F0',
    shadowColor: '#1E293B',
  },
  H: {
    kind: 'heavy',
    hp: 3,
    color: '#B45309',
    highlightColor: '#FCD34D',
    shadowColor: '#451A03',
  },
  X: {
    kind: 'explosive',
    hp: 1,
    color: '#E11D48',
    highlightColor: '#FDA4AF',
    shadowColor: '#881337',
  },
};

export const LEVELS: LevelDefinition[] = [
  {
    name: 'Klasik Duvar',
    subtitle: 'DX-Ball açılış dizilimi · Raketi ısıtın',
    baseBallSpeed: 430,
    layout: [
      'RRRRRRRRRRR',
      'OOOOOOOOOOO',
      'YYYYYYYYYYY',
      'GGGGGGGGGGG',
      'CCCCCCCCCCC',
      'BBBBBBBBBBB',
    ],
  },
  {
    name: 'Piramit Geçidi',
    subtitle: 'Gümüş zırhlı tuğlalara dikkat',
    baseBallSpeed: 455,
    layout: [
      '.....H.....',
      '....RRR....',
      '...OOOOO...',
      '..YYYAYYY..'.replace('A', 'X'),
      '.GGGGGGGGG.',
      'CCCCCCCCCCC',
      'SS.SSSSS.SS',
    ],
  },
  {
    name: 'Çift Kale',
    subtitle: 'İki kule arasındaki koridoru açın',
    baseBallSpeed: 475,
    layout: [
      'SSSS...SSSS',
      'RBBR.Y.RBBR',
      'RXXR.Y.RXXR',
      'GGGG.C.GGGG',
      'OOOO.B.OOOO',
      'SSSS.V.SSSS',
      '.CC.....CC.',
    ],
  },
  {
    name: 'Elmas Çekirdek',
    subtitle: 'Patlayıcı çekirdeğe ulaşın',
    baseBallSpeed: 495,
    layout: [
      '....HHH....',
      '...SSSSS...',
      '..CCXXXCC..',
      '.BGGGGGGGB.',
      '..VVOOOVV..',
      '...RRRRR...',
      '....SSS....',
    ],
  },
  {
    name: 'Gökkuşağı Tüneli',
    subtitle: 'Açılı vuruşlarla üst koridora sızın',
    baseBallSpeed: 515,
    layout: [
      'H.R.O.Y.G.H',
      'S.C.B.V.R.S',
      'R.O.Y.G.C.B',
      'O.Y.X.C.B.V',
      'Y.G.C.B.V.R',
      'SS.SS.SS.SS',
      'CCCCCCCCCCC',
    ],
  },
  {
    name: 'Büyük Final',
    subtitle: 'Üç katmanlı zırhlı kale',
    baseBallSpeed: 540,
    layout: [
      'HHHHHHHHHHH',
      'SRRRRXRRRRS',
      'SOOOGGGGOOO',
      'SYYCCCCCYYS',
      'SBBVVVVVBBS',
      'S..X...X..S',
      'SSSSSSSSSSS',
    ],
  },
];

export function buildLevelBricks(
  levelIndex: number,
  arenaWidth: number
): Brick[] {
  const level = LEVELS[levelIndex % LEVELS.length];
  const rows = level.layout.length;
  const cols = level.layout[0]?.length ?? 11;

  const sideMargin = 42;
  const topMargin = 62;
  const gapX = 6;
  const gapY = 7;

  const usableWidth = arenaWidth - sideMargin * 2;
  const brickWidth = (usableWidth - gapX * (cols - 1)) / cols;
  const brickHeight = 26;

  const bricks: Brick[] = [];
  let nextId = 1;

  for (let r = 0; r < rows; r++) {
    const rowStr = level.layout[r];
    for (let c = 0; c < cols; c++) {
      const ch = rowStr[c];
      if (!ch || ch === '.') continue;
      const style = BRICK_PALETTE[ch] ?? BRICK_PALETTE.C;

      bricks.push({
        id: nextId++,
        row: r,
        col: c,
        x: sideMargin + c * (brickWidth + gapX),
        y: topMargin + r * (brickHeight + gapY),
        width: brickWidth,
        height: brickHeight,
        hp: style.hp,
        maxHp: style.hp,
        kind: style.kind,
        color: style.color,
        highlightColor: style.highlightColor,
        shadowColor: style.shadowColor,
        hitFlash: 0,
        destroyed: false,
      });
    }
  }

  return bricks;
}
