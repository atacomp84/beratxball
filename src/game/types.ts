export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_CLEAR'
  | 'GAME_OVER'
  | 'VICTORY';

export type BrickKind = 'standard' | 'armored' | 'heavy' | 'explosive';

export type PowerUpType =
  | 'expand'
  | 'shrink'
  | 'multiball'
  | 'fireball'
  | 'slow'
  | 'life'
  | 'laser';

export interface Brick {
  id: number;
  row: number;
  col: number;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  kind: BrickKind;
  color: string;
  highlightColor: string;
  shadowColor: string;
  hitFlash: number; // 0..1 visual flash timer
  destroyed: boolean;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
  stuckToPaddle: boolean;
  paddleOffset: number;
  fireball: boolean;
  trail: Array<{ x: number; y: number }>;
}

export interface Paddle {
  x: number;
  y: number;
  width: number;
  baseWidth: number;
  height: number;
  speed: number;
  vx: number;
  laserActive: boolean;
  laserCooldown: number;
}

export interface PowerUp {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  vy: number;
  type: PowerUpType;
  label: string;
  shortCode: string;
  color: string;
  positive: boolean;
}

export interface LaserBolt {
  id: number;
  x: number;
  y: number;
  vy: number;
  width: number;
  height: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface ActiveEffects {
  fireballUntil: number;
  laserUntil: number;
  expandUntil: number;
  shrinkUntil: number;
  slowUntil: number;
}

export interface HudSnapshot {
  score: number;
  highScore: number;
  lives: number;
  levelIndex: number;
  levelName: string;
  totalLevels: number;
  bricksRemaining: number;
  bricksTotal: number;
  combo: number;
  activeEffects: {
    fireball: number; // remaining seconds
    laser: number;
    expand: number;
    shrink: number;
    slow: number;
  };
  ballStuck: boolean;
}

export interface LevelDefinition {
  name: string;
  subtitle: string;
  baseBallSpeed: number;
  layout: string[];
}
