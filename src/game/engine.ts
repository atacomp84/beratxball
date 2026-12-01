import { arcadeAudio } from './audio';
import { buildLevelBricks, LEVELS } from './levels';
import {
  ActiveEffects,
  Ball,
  Brick,
  FloatingText,
  GameState,
  HudSnapshot,
  LaserBolt,
  Paddle,
  Particle,
  PowerUp,
  PowerUpType,
} from './types';

export const ARENA_WIDTH = 840;
export const ARENA_HEIGHT = 600;

const STORAGE_KEY_HIGH_SCORE = 'tugla_kirma_dx_high_score';

interface EngineCallbacks {
  onStateChange: (state: GameState) => void;
  onHudUpdate: (hud: HudSnapshot) => void;
}

const POWERUP_CONFIG: Record<
  PowerUpType,
  { label: string; shortCode: string; color: string; positive: boolean }
> = {
  expand: {
    label: 'Geniş Raket',
    shortCode: 'GENİŞ',
    color: '#10B981',
    positive: true,
  },
  shrink: {
    label: 'Dar Raket',
    shortCode: 'DAR',
    color: '#EF4444',
    positive: false,
  },
  multiball: {
    label: 'Çoklu Top',
    shortCode: '3×TOP',
    color: '#06B6D4',
    positive: true,
  },
  fireball: {
    label: 'Ateş Topu',
    shortCode: 'ATEŞ',
    color: '#F97316',
    positive: true,
  },
  slow: {
    label: 'Yavaş Top',
    shortCode: 'YAVAŞ',
    color: '#3B82F6',
    positive: true,
  },
  life: {
    label: 'Ekstra Can',
    shortCode: '+1 CAN',
    color: '#EC4899',
    positive: true,
  },
  laser: {
    label: 'Çift Lazer',
    shortCode: 'LAZER',
    color: '#F59E0B',
    positive: true,
  },
};

export class BrickBreakerEngine {
  private callbacks: EngineCallbacks;
  private state: GameState = 'TITLE_MENU';

  private score = 0;
  private highScore = 0;
  private lives = 3;
  private levelIndex = 0;
  private combo = 0;
  private comboTimer = 0;

  private paddle: Paddle;
  private balls: Ball[] = [];
  private bricks: Brick[] = [];
  private powerUps: PowerUp[] = [];
  private lasers: LaserBolt[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private activeEffects: ActiveEffects = {
    fireballUntil: 0,
    laserUntil: 0,
    expandUntil: 0,
    shrinkUntil: 0,
    slowUntil: 0,
  };

  private keys = {
    left: false,
    right: false,
    fire: false,
  };
  private mouseTargetX: number | null = null;

  private nextEntityId = 1;
  private elapsedTime = 0;
  private shakeIntensity = 0;
  private lastHudPush = 0;
  private bricksTotalInLevel = 0;

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
    this.highScore = this.loadHighScore();
    this.paddle = this.createDefaultPaddle();
    this.loadLevel(0, false);
  }

  private loadHighScore(): number {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_HIGH_SCORE);
      const parsed = raw ? parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  private saveHighScore(value: number): void {
    try {
      window.localStorage.setItem(STORAGE_KEY_HIGH_SCORE, String(value));
    } catch {
      // ignore storage failures
    }
  }

  private createDefaultPaddle(): Paddle {
    const baseWidth = 116;
    return {
      x: (ARENA_WIDTH - baseWidth) / 2,
      y: ARENA_HEIGHT - 36,
      width: baseWidth,
      baseWidth,
      height: 16,
      speed: 680,
      vx: 0,
      laserActive: false,
      laserCooldown: 0,
    };
  }

  private createStuckBall(paddle: Paddle): Ball {
    const level = LEVELS[this.levelIndex % LEVELS.length];
    return {
      id: this.nextEntityId++,
      x: paddle.x + paddle.width / 2,
      y: paddle.y - 9,
      vx: 0,
      vy: 0,
      radius: 8,
      speed: level.baseBallSpeed,
      stuckToPaddle: true,
      paddleOffset: 0,
      fireball: false,
      trail: [],
    };
  }

  public getState(): GameState {
    return this.state;
  }

  public setKey(key: 'left' | 'right' | 'fire', pressed: boolean): void {
    this.keys[key] = pressed;
    if ((key === 'left' || key === 'right') && pressed) {
      this.mouseTargetX = null;
    }
    if (pressed && key === 'fire' && this.state === 'PLAYING') {
      this.launchStuckBalls();
    }
  }

  public setMouseX(arenaX: number | null): void {
    this.mouseTargetX = arenaX;
  }

  public startNewGame(startLevel: number = 0): void {
    this.score = 0;
    this.lives = 3;
    this.combo = 0;
    this.comboTimer = 0;
    this.mouseTargetX = null;
    this.resetEffects();
    this.loadLevel(startLevel, true);
    this.setState('PLAYING');
    this.pushHud(true);
  }

  public startNextLevel(): void {
    const nextIdx = this.levelIndex + 1;
    if (nextIdx >= LEVELS.length) {
      this.setState('VICTORY');
      arcadeAudio.playVictory();
      this.pushHud(true);
      return;
    }
    this.mouseTargetX = null;
    this.resetEffects();
    this.loadLevel(nextIdx, true);
    this.setState('PLAYING');
    this.pushHud(true);
  }

  public togglePause(): void {
    if (this.state === 'PLAYING') {
      this.keys.left = false;
      this.keys.right = false;
      this.keys.fire = false;
      this.mouseTargetX = null;
      this.setState('PAUSED');
      this.pushHud(true);
    } else if (this.state === 'PAUSED') {
      this.setState('PLAYING');
      this.pushHud(true);
    }
  }

  public returnToMenu(): void {
    this.keys.left = false;
    this.keys.right = false;
    this.keys.fire = false;
    this.mouseTargetX = null;
    this.resetEffects();
    this.loadLevel(0, false);
    this.setState('TITLE_MENU');
    this.pushHud(true);
  }

  public launchStuckBalls(): void {
    let launchedAny = false;
    for (const ball of this.balls) {
      if (ball.stuckToPaddle) {
        const bias = (ball.paddleOffset / (this.paddle.width / 2)) * 0.45;
        const paddleInfluence = Math.sign(this.paddle.vx) * 0.2;
        const angle = Math.max(
          -0.95,
          Math.min(0.95, bias + paddleInfluence + (Math.random() - 0.5) * 0.18)
        );
        ball.vx = Math.sin(angle) * ball.speed;
        ball.vy = -Math.cos(angle) * ball.speed;
        ball.stuckToPaddle = false;
        launchedAny = true;
      }
    }
    if (launchedAny) {
      arcadeAudio.playPaddleHit();
      this.pushHud(true);
    }
  }

  private resetEffects(): void {
    this.activeEffects = {
      fireballUntil: 0,
      laserUntil: 0,
      expandUntil: 0,
      shrinkUntil: 0,
      slowUntil: 0,
    };
    this.paddle.width = this.paddle.baseWidth;
    this.paddle.laserActive = false;
  }

  private loadLevel(levelIdx: number, resetPaddle: boolean): void {
    this.levelIndex = levelIdx;
    this.bricks = buildLevelBricks(levelIdx, ARENA_WIDTH);
    this.bricksTotalInLevel = this.bricks.length;
    this.powerUps = [];
    this.lasers = [];
    this.particles = [];
    this.floatingTexts = [];
    if (resetPaddle) {
      this.paddle = this.createDefaultPaddle();
    }
    this.balls = [this.createStuckBall(this.paddle)];
  }

  private setState(next: GameState): void {
    this.state = next;
    this.callbacks.onStateChange(next);
  }

  public getHudSnapshot(): HudSnapshot {
    const level = LEVELS[this.levelIndex % LEVELS.length];
    const remaining = this.bricks.filter((b) => !b.destroyed).length;
    const now = this.elapsedTime;
    return {
      score: this.score,
      highScore: this.highScore,
      lives: this.lives,
      levelIndex: this.levelIndex,
      levelName: level.name,
      totalLevels: LEVELS.length,
      bricksRemaining: remaining,
      bricksTotal: this.bricksTotalInLevel,
      combo: this.combo,
      activeEffects: {
        fireball: Math.max(0, Math.ceil(this.activeEffects.fireballUntil - now)),
        laser: Math.max(0, Math.ceil(this.activeEffects.laserUntil - now)),
        expand: Math.max(0, Math.ceil(this.activeEffects.expandUntil - now)),
        shrink: Math.max(0, Math.ceil(this.activeEffects.shrinkUntil - now)),
        slow: Math.max(0, Math.ceil(this.activeEffects.slowUntil - now)),
      },
      ballStuck: this.balls.some((b) => b.stuckToPaddle),
    };
  }

  private pushHud(force: boolean = false): void {
    if (force || this.elapsedTime - this.lastHudPush >= 0.08) {
      this.lastHudPush = this.elapsedTime;
      this.callbacks.onHudUpdate(this.getHudSnapshot());
    }
  }

  public update(dt: number): void {
    const clampedDt = Math.min(dt, 0.035);

    if (this.state !== 'PLAYING') {
      // Still decay particles lightly on overlays for polish
      this.updateParticles(clampedDt * 0.5);
      return;
    }

    this.elapsedTime += clampedDt;

    if (this.comboTimer > 0) {
      this.comboTimer -= clampedDt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }

    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - clampedDt * 22);
    }

    this.updateActiveEffects();
    this.updatePaddle(clampedDt);
    this.updateLasers(clampedDt);
    this.updateBalls(clampedDt);
    this.updatePowerUps(clampedDt);
    this.updateBricksVisuals(clampedDt);
    this.updateParticles(clampedDt);
    this.updateFloatingTexts(clampedDt);

    this.pushHud(false);
  }

  private updateActiveEffects(): void {
    const now = this.elapsedTime;
    let targetWidth = this.paddle.baseWidth;
    if (this.activeEffects.expandUntil > now) {
      targetWidth = 168;
    } else if (this.activeEffects.shrinkUntil > now) {
      targetWidth = 76;
    }
    if (this.paddle.width !== targetWidth) {
      const center = this.paddle.x + this.paddle.width / 2;
      this.paddle.width = targetWidth;
      this.paddle.x = Math.max(
        10,
        Math.min(ARENA_WIDTH - targetWidth - 10, center - targetWidth / 2)
      );
    }

    this.paddle.laserActive = this.activeEffects.laserUntil > now;
    const isFireball = this.activeEffects.fireballUntil > now;
    const levelBaseSpeed = LEVELS[this.levelIndex % LEVELS.length].baseBallSpeed;
    const targetSpeed =
      this.activeEffects.slowUntil > now
        ? levelBaseSpeed * 0.72
        : levelBaseSpeed;

    for (const ball of this.balls) {
      ball.fireball = isFireball;
      if (!ball.stuckToPaddle && Math.abs(ball.speed - targetSpeed) > 1) {
        const ratio = targetSpeed / ball.speed;
        ball.speed = targetSpeed;
        ball.vx *= ratio;
        ball.vy *= ratio;
      } else {
        ball.speed = targetSpeed;
      }
    }
  }

  private updatePaddle(dt: number): void {
    const minX = 10;
    const maxX = ARENA_WIDTH - this.paddle.width - 10;

    let dir = 0;
    if (this.keys.left) dir -= 1;
    if (this.keys.right) dir += 1;

    if (dir !== 0) {
      this.paddle.vx = dir * this.paddle.speed;
      this.paddle.x += this.paddle.vx * dt;
    } else if (this.mouseTargetX !== null) {
      const prevX = this.paddle.x;
      const desiredX = Math.max(
        minX,
        Math.min(maxX, this.mouseTargetX - this.paddle.width / 2)
      );
      this.paddle.x = desiredX;
      const rawVx = dt > 0 ? (desiredX - prevX) / dt : 0;
      const maxEffectVx = this.paddle.speed * 1.4;
      this.paddle.vx = Math.max(-maxEffectVx, Math.min(maxEffectVx, rawVx));
    } else {
      this.paddle.vx = 0;
    }

    if (this.paddle.x < minX) {
      this.paddle.x = minX;
      this.paddle.vx = 0;
    } else if (this.paddle.x > maxX) {
      this.paddle.x = maxX;
      this.paddle.vx = 0;
    }

    if (this.paddle.laserCooldown > 0) {
      this.paddle.laserCooldown -= dt;
    }

    if (
      this.paddle.laserActive &&
      this.keys.fire &&
      this.paddle.laserCooldown <= 0 &&
      !this.balls.some((b) => b.stuckToPaddle)
    ) {
      this.paddle.laserCooldown = 0.28;
      this.lasers.push(
        {
          id: this.nextEntityId++,
          x: this.paddle.x + 12,
          y: this.paddle.y - 10,
          vy: -760,
          width: 4,
          height: 16,
        },
        {
          id: this.nextEntityId++,
          x: this.paddle.x + this.paddle.width - 16,
          y: this.paddle.y - 10,
          vy: -760,
          width: 4,
          height: 16,
        }
      );
      arcadeAudio.playLaser();
    }
  }

  private updateLasers(dt: number): void {
    const remaining: LaserBolt[] = [];
    for (const bolt of this.lasers) {
      bolt.y += bolt.vy * dt;
      if (bolt.y + bolt.height < 0) continue;

      let hit = false;
      for (const brick of this.bricks) {
        if (brick.destroyed) continue;
        if (
          bolt.x < brick.x + brick.width &&
          bolt.x + bolt.width > brick.x &&
          bolt.y < brick.y + brick.height &&
          bolt.y + bolt.height > brick.y
        ) {
          this.damageBrick(brick, false);
          hit = true;
          break;
        }
      }

      if (!hit) {
        remaining.push(bolt);
      }
    }
    this.lasers = remaining;
  }

  private updateBalls(dt: number): void {
    const survivingBalls: Ball[] = [];

    for (const ball of this.balls) {
      if (ball.stuckToPaddle) {
        ball.x = this.paddle.x + this.paddle.width / 2 + ball.paddleOffset;
        ball.y = this.paddle.y - ball.radius - 1;
        ball.trail = [];
        survivingBalls.push(ball);
        continue;
      }

      // Record trail
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 9) {
        ball.trail.shift();
      }

      const stepDistance = ball.speed * dt;
      const subSteps = Math.max(1, Math.ceil(stepDistance / (ball.radius * 0.55)));
      const subDt = dt / subSteps;

      let fellOff = false;

      for (let step = 0; step < subSteps; step++) {
        ball.x += ball.vx * subDt;
        ball.y += ball.vy * subDt;

        // Left & right walls
        if (ball.x - ball.radius <= 8) {
          ball.x = 8 + ball.radius;
          ball.vx = Math.abs(ball.vx);
          arcadeAudio.playWallHit();
        } else if (ball.x + ball.radius >= ARENA_WIDTH - 8) {
          ball.x = ARENA_WIDTH - 8 - ball.radius;
          ball.vx = -Math.abs(ball.vx);
          arcadeAudio.playWallHit();
        }

        // Ceiling
        if (ball.y - ball.radius <= 8) {
          ball.y = 8 + ball.radius;
          ball.vy = Math.abs(ball.vy);
          arcadeAudio.playWallHit();
        }

        // Bottom out
        if (ball.y - ball.radius > ARENA_HEIGHT + 12) {
          fellOff = true;
          break;
        }

        // Paddle collision (only when moving downward)
        if (ball.vy > 0 && this.circleIntersectsRect(ball, this.paddle)) {
          const paddleCenter = this.paddle.x + this.paddle.width / 2;
          const hitOffset = (ball.x - paddleCenter) / (this.paddle.width / 2);
          const clampedOffset = Math.max(-1, Math.min(1, hitOffset));
          const maxBounceAngle = (64 * Math.PI) / 180;
          const bounceAngle =
            clampedOffset * maxBounceAngle +
            Math.max(-0.14, Math.min(0.14, (this.paddle.vx / this.paddle.speed) * 0.14));

          const clampedAngle = Math.max(
            -maxBounceAngle,
            Math.min(maxBounceAngle, bounceAngle)
          );

          ball.vx = Math.sin(clampedAngle) * ball.speed;
          ball.vy = -Math.cos(clampedAngle) * ball.speed;
          ball.y = this.paddle.y - ball.radius - 0.5;
          this.combo = 0;
          arcadeAudio.playPaddleHit();

          // Subtle paddle impact sparks
          this.spawnParticles(ball.x, this.paddle.y, '#94A3B8', 5, 110);
        }

        // Brick collisions
        for (const brick of this.bricks) {
          if (brick.destroyed) continue;
          if (this.circleIntersectsRect(ball, brick)) {
            if (!ball.fireball) {
              this.resolveBallBrickReflection(ball, brick);
            }
            this.damageBrick(brick, ball.fireball);
            if (!ball.fireball) {
              break; // handle 1 brick reflection per substep
            }
          }
        }

        // Guard against flat horizontal traps
        const minVy = ball.speed * 0.22;
        if (Math.abs(ball.vy) < minVy) {
          const signY = ball.vy >= 0 ? 1 : -1;
          const signX = ball.vx >= 0 ? 1 : -1;
          ball.vy = signY * minVy;
          ball.vx =
            signX * Math.sqrt(Math.max(1, ball.speed * ball.speed - ball.vy * ball.vy));
        }
      }

      if (!fellOff) {
        survivingBalls.push(ball);
      }
    }

    this.balls = survivingBalls;

    if (this.balls.length === 0) {
      this.handleLifeLost();
    } else {
      this.checkLevelCleared();
    }
  }

  private circleIntersectsRect(
    ball: Ball,
    rect: { x: number; y: number; width: number; height: number }
  ): boolean {
    const closestX = Math.max(rect.x, Math.min(ball.x, rect.x + rect.width));
    const closestY = Math.max(rect.y, Math.min(ball.y, rect.y + rect.height));
    const dx = ball.x - closestX;
    const dy = ball.y - closestY;
    return dx * dx + dy * dy <= ball.radius * ball.radius;
  }

  private resolveBallBrickReflection(ball: Ball, brick: Brick): void {
    const overlapLeft = ball.x + ball.radius - brick.x;
    const overlapRight = brick.x + brick.width - (ball.x - ball.radius);
    const overlapTop = ball.y + ball.radius - brick.y;
    const overlapBottom = brick.y + brick.height - (ball.y - ball.radius);

    const minOverlapX = Math.min(overlapLeft, overlapRight);
    const minOverlapY = Math.min(overlapTop, overlapBottom);

    if (minOverlapX < minOverlapY) {
      ball.vx = -ball.vx;
      if (overlapLeft < overlapRight) {
        ball.x = brick.x - ball.radius - 0.5;
      } else {
        ball.x = brick.x + brick.width + ball.radius + 0.5;
      }
    } else {
      ball.vy = -ball.vy;
      if (overlapTop < overlapBottom) {
        ball.y = brick.y - ball.radius - 0.5;
      } else {
        ball.y = brick.y + brick.height + ball.radius + 0.5;
      }
    }
  }

  private damageBrick(brick: Brick, instantDestroy: boolean): void {
    if (brick.destroyed) return;

    brick.hp = instantDestroy ? 0 : brick.hp - 1;
    brick.hitFlash = 1;

    // Core rule requested by user: +10 points every time the ball hits a brick!
    this.addScore(10);
    this.combo += 1;
    this.comboTimer = 1.6;

    this.floatingTexts.push({
      x: brick.x + brick.width / 2,
      y: brick.y + brick.height / 2 - 4,
      text: '+10',
      color: '#FDE68A',
      alpha: 1,
      life: 0,
      maxLife: 0.72,
    });

    if (brick.hp <= 0) {
      brick.destroyed = true;
      this.spawnParticles(
        brick.x + brick.width / 2,
        brick.y + brick.height / 2,
        brick.color,
        12,
        240
      );

      if (brick.kind === 'explosive') {
        arcadeAudio.playExplosion();
        this.shakeIntensity = 6;
        this.triggerExplosion(brick);
      } else {
        arcadeAudio.playBrickHit(0, this.combo);
        this.shakeIntensity = Math.max(this.shakeIntensity, 2.2);
      }

      this.maybeSpawnPowerUp(brick);
    } else {
      arcadeAudio.playBrickHit(brick.hp, this.combo);
      this.spawnParticles(
        brick.x + brick.width / 2,
        brick.y + brick.height / 2,
        brick.highlightColor,
        6,
        150
      );
    }
  }

  private triggerExplosion(source: Brick): void {
    const cx = source.x + source.width / 2;
    const cy = source.y + source.height / 2;
    this.spawnParticles(cx, cy, '#F97316', 24, 340);

    for (const neighbor of this.bricks) {
      if (neighbor.destroyed || neighbor.id === source.id) continue;
      const nx = neighbor.x + neighbor.width / 2;
      const ny = neighbor.y + neighbor.height / 2;
      const dist = Math.hypot(nx - cx, ny - cy);
      if (dist <= 98) {
        this.damageBrick(neighbor, true);
      }
    }
  }

  private addScore(points: number): void {
    this.score += points;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      this.saveHighScore(this.highScore);
    }
  }

  private maybeSpawnPowerUp(brick: Brick): void {
    // ~20% drop chance, slightly higher on explosive/armored bricks
    const chance = brick.kind === 'standard' ? 0.17 : 0.28;
    if (Math.random() > chance) return;

    const pool: PowerUpType[] = [
      'expand',
      'expand',
      'multiball',
      'multiball',
      'fireball',
      'laser',
      'slow',
      'life',
      'shrink',
    ];
    const type = pool[Math.floor(Math.random() * pool.length)];
    const cfg = POWERUP_CONFIG[type];

    this.powerUps.push({
      id: this.nextEntityId++,
      x: brick.x + brick.width / 2 - 28,
      y: brick.y + brick.height / 2 - 11,
      width: 56,
      height: 22,
      vy: 155,
      type,
      label: cfg.label,
      shortCode: cfg.shortCode,
      color: cfg.color,
      positive: cfg.positive,
    });
  }

  private updatePowerUps(dt: number): void {
    const remaining: PowerUp[] = [];
    for (const p of this.powerUps) {
      p.y += p.vy * dt;
      if (p.y > ARENA_HEIGHT + 30) continue;

      if (
        p.x < this.paddle.x + this.paddle.width &&
        p.x + p.width > this.paddle.x &&
        p.y < this.paddle.y + this.paddle.height &&
        p.y + p.height > this.paddle.y
      ) {
        this.applyPowerUp(p);
        continue;
      }

      remaining.push(p);
    }
    this.powerUps = remaining;
  }

  private applyPowerUp(powerUp: PowerUp): void {
    arcadeAudio.playPowerUp(powerUp.positive);
    const now = this.elapsedTime;

    this.floatingTexts.push({
      x: powerUp.x + powerUp.width / 2,
      y: this.paddle.y - 18,
      text: powerUp.label,
      color: powerUp.color,
      alpha: 1,
      life: 0,
      maxLife: 1.0,
    });

    switch (powerUp.type) {
      case 'expand':
        this.activeEffects.shrinkUntil = 0;
        this.activeEffects.expandUntil = now + 12;
        break;
      case 'shrink':
        this.activeEffects.expandUntil = 0;
        this.activeEffects.shrinkUntil = now + 9;
        break;
      case 'fireball':
        this.activeEffects.fireballUntil = now + 9;
        break;
      case 'laser':
        this.activeEffects.laserUntil = now + 11;
        break;
      case 'slow':
        this.activeEffects.slowUntil = now + 10;
        break;
      case 'life':
        this.lives = Math.min(5, this.lives + 1);
        break;
      case 'multiball': {
        const source = this.balls[0];
        if (source) {
          if (source.stuckToPaddle) {
            this.launchStuckBalls();
          }
          const angles = [-0.48, 0.48];
          for (const offsetAngle of angles) {
            if (this.balls.length >= 6) break;
            const currentAngle = Math.atan2(source.vx, -source.vy);
            const newAngle = currentAngle + offsetAngle;
            this.balls.push({
              id: this.nextEntityId++,
              x: source.x,
              y: source.y,
              vx: Math.sin(newAngle) * source.speed,
              vy: -Math.cos(newAngle) * source.speed,
              radius: source.radius,
              speed: source.speed,
              stuckToPaddle: false,
              paddleOffset: 0,
              fireball: source.fireball,
              trail: [],
            });
          }
        }
        break;
      }
    }
    this.pushHud(true);
  }

  private handleLifeLost(): void {
    this.lives -= 1;
    this.combo = 0;
    this.resetEffects();
    this.powerUps = [];
    this.lasers = [];

    if (this.lives <= 0) {
      arcadeAudio.playGameOver();
      this.setState('GAME_OVER');
    } else {
      arcadeAudio.playLoseLife();
      this.paddle = this.createDefaultPaddle();
      this.balls = [this.createStuckBall(this.paddle)];
    }
    this.pushHud(true);
  }

  private checkLevelCleared(): void {
    const anyLeft = this.bricks.some((b) => !b.destroyed);
    if (!anyLeft && this.state === 'PLAYING') {
      if (this.levelIndex + 1 >= LEVELS.length) {
        arcadeAudio.playVictory();
        this.setState('VICTORY');
      } else {
        arcadeAudio.playLevelClear();
        this.setState('LEVEL_CLEAR');
      }
      this.pushHud(true);
    }
  }

  private updateBricksVisuals(dt: number): void {
    for (const brick of this.bricks) {
      if (brick.hitFlash > 0) {
        brick.hitFlash = Math.max(0, brick.hitFlash - dt * 6);
      }
    }
  }

  private spawnParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const mag = (0.35 + Math.random() * 0.65) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - 40,
        size: 3 + Math.random() * 4,
        color,
        alpha: 1,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.35,
        gravity: 340,
      });
    }
  }

  private updateParticles(dt: number): void {
    const active: Particle[] = [];
    for (const p of this.particles) {
      p.life += dt;
      if (p.life >= p.maxLife) continue;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = 1 - p.life / p.maxLife;
      active.push(p);
    }
    this.particles = active;
  }

  private updateFloatingTexts(dt: number): void {
    const active: FloatingText[] = [];
    for (const ft of this.floatingTexts) {
      ft.life += dt;
      if (ft.life >= ft.maxLife) continue;
      ft.y -= 36 * dt;
      ft.alpha = 1 - Math.pow(ft.life / ft.maxLife, 1.4);
      active.push(ft);
    }
    this.floatingTexts = active;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    // Screen shake offset
    if (this.shakeIntensity > 0.2) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity;
      const sy = (Math.random() - 0.5) * this.shakeIntensity;
      ctx.translate(sx, sy);
    }

    // Deep obsidian arena background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
    bgGrad.addColorStop(0, '#0B1120');
    bgGrad.addColorStop(1, '#080C17');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Subtle geometric grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
    ctx.lineWidth = 1;
    const gridSize = 40;
    ctx.beginPath();
    for (let x = gridSize; x < ARENA_WIDTH; x += gridSize) {
      ctx.moveTo(x, 8);
      ctx.lineTo(x, ARENA_HEIGHT);
    }
    for (let y = gridSize; y < ARENA_HEIGHT; y += gridSize) {
      ctx.moveTo(8, y);
      ctx.lineTo(ARENA_WIDTH - 8, y);
    }
    ctx.stroke();

    // Metallic arena border walls (left, top, right)
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, ARENA_WIDTH, 8);
    ctx.fillRect(0, 0, 8, ARENA_HEIGHT);
    ctx.fillRect(ARENA_WIDTH - 8, 0, 8, ARENA_HEIGHT);

    ctx.fillStyle = '#475569';
    ctx.fillRect(8, 7, ARENA_WIDTH - 16, 1);
    ctx.fillRect(7, 8, 1, ARENA_HEIGHT - 8);
    ctx.fillRect(ARENA_WIDTH - 8, 8, 1, ARENA_HEIGHT - 8);

    // Bricks
    for (const brick of this.bricks) {
      if (!brick.destroyed) {
        this.drawBrick(ctx, brick);
      }
    }

    // Power-up capsules
    for (const p of this.powerUps) {
      this.drawPowerUp(ctx, p);
    }

    // Laser bolts
    for (const bolt of this.lasers) {
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(bolt.x, bolt.y, bolt.width, bolt.height);
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(bolt.x + 1, bolt.y + 1, bolt.width - 2, bolt.height - 2);
    }

    // Paddle
    this.drawPaddle(ctx, this.paddle);

    // Balls
    for (const ball of this.balls) {
      this.drawBall(ctx, ball);
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Floating +10 score popups
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = ft.alpha;
      ctx.fillStyle = '#090D18';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // Helpful launch cue on canvas when ball sits on paddle during active play
    if (
      this.state === 'PLAYING' &&
      this.balls.some((b) => b.stuckToPaddle)
    ) {
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
      ctx.textAlign = 'center';
      ctx.fillText(
        'Topu fırlatmak için TIKLAYIN veya BOŞLUK tuşuna basın',
        ARENA_WIDTH / 2,
        ARENA_HEIGHT - 68
      );
    }

    ctx.restore();
  }

  private drawBrick(ctx: CanvasRenderingContext2D, brick: Brick): void {
    const { x, y, width, height, color, highlightColor, shadowColor } = brick;

    // Base fill
    ctx.fillStyle = brick.hitFlash > 0.2 ? '#FFFFFF' : color;
    ctx.fillRect(x, y, width, height);

    // Classic DX-Ball 3D bevels
    const bevel = 3;
    ctx.fillStyle = brick.hitFlash > 0.2 ? '#FFFFFF' : highlightColor;
    // Top bevel
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
    ctx.lineTo(x + width - bevel, y + bevel);
    ctx.lineTo(x + bevel, y + bevel);
    ctx.closePath();
    ctx.fill();

    // Left bevel
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + bevel, y + bevel);
    ctx.lineTo(x + bevel, y + height - bevel);
    ctx.lineTo(x, y + height);
    ctx.closePath();
    ctx.fill();

    // Bottom & right shadow bevel
    ctx.fillStyle = shadowColor;
    ctx.beginPath();
    ctx.moveTo(x, y + height);
    ctx.lineTo(x + bevel, y + height - bevel);
    ctx.lineTo(x + width - bevel, y + height - bevel);
    ctx.lineTo(x + width, y + height);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x + width, y);
    ctx.lineTo(x + width, y + height);
    ctx.lineTo(x + width - bevel, y + height - bevel);
    ctx.lineTo(x + width - bevel, y + bevel);
    ctx.closePath();
    ctx.fill();

    // Armored / heavy brick cracks & rivets
    if (brick.kind === 'armored' || brick.kind === 'heavy') {
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(x + 6, y + 6, 3, 3);
      ctx.fillRect(x + width - 9, y + 6, 3, 3);

      if (brick.hp < brick.maxHp) {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x + width * 0.3, y + 3);
        ctx.lineTo(x + width * 0.45, y + height * 0.52);
        ctx.lineTo(x + width * 0.38, y + height - 3);
        if (brick.maxHp - brick.hp >= 2) {
          ctx.moveTo(x + width * 0.68, y + 3);
          ctx.lineTo(x + width * 0.56, y + height * 0.6);
          ctx.lineTo(x + width * 0.74, y + height - 3);
        }
        ctx.stroke();
      }
    }

    // Explosive brick icon
    if (brick.kind === 'explosive') {
      ctx.fillStyle = '#FFF1F2';
      ctx.font = '800 10px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TNT', x + width / 2, y + height / 2 + 0.5);
    }
  }

  private drawPaddle(ctx: CanvasRenderingContext2D, paddle: Paddle): void {
    const { x, y, width, height } = paddle;
    const capWidth = 16;
    const radius = 6;

    // Subtle underglow
    ctx.fillStyle = paddle.laserActive
      ? 'rgba(245, 158, 11, 0.22)'
      : 'rgba(56, 189, 248, 0.14)';
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 3, width - 8, height + 2, radius);
    ctx.fill();

    // Main brushed metallic bar
    const metalGrad = ctx.createLinearGradient(x, y, x, y + height);
    metalGrad.addColorStop(0, '#F1F5F9');
    metalGrad.addColorStop(0.45, '#94A3B8');
    metalGrad.addColorStop(1, '#334155');
    ctx.fillStyle = metalGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();

    // Angled amber/copper bumper tips (DX-Ball signature)
    const tipColor = paddle.laserActive ? '#F59E0B' : '#EA580C';
    const tipHighlight = paddle.laserActive ? '#FDE68A' : '#FDBA74';

    ctx.fillStyle = tipColor;
    ctx.beginPath();
    ctx.roundRect(x, y, capWidth, height, [radius, 0, 0, radius]);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x + width - capWidth, y, capWidth, height, [
      0,
      radius,
      radius,
      0,
    ]);
    ctx.fill();

    // Specular highlight stripe
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(x + capWidth + 2, y + 2, width - capWidth * 2 - 4, 2);
    ctx.fillStyle = tipHighlight;
    ctx.fillRect(x + 4, y + 2, capWidth - 6, 2);
    ctx.fillRect(x + width - capWidth + 2, y + 2, capWidth - 6, 2);

    // Center alignment notch
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(x + width / 2 - 2, y + 5, 4, height - 10);

    // Laser turrets when active
    if (paddle.laserActive) {
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(x + 10, y - 5, 5, 5);
      ctx.fillRect(x + width - 15, y - 5, 5, 5);
    }
  }

  private drawBall(ctx: CanvasRenderingContext2D, ball: Ball): void {
    // Motion trail
    for (let i = 0; i < ball.trail.length; i++) {
      const pt = ball.trail[i];
      const frac = (i + 1) / (ball.trail.length + 1);
      ctx.globalAlpha = frac * (ball.fireball ? 0.35 : 0.22);
      ctx.fillStyle = ball.fireball ? '#F97316' : '#38BDF8';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, ball.radius * (0.45 + frac * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Outer glow for fireball
    if (ball.fireball) {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.32)';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius + 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Metallic sphere gradient
    const ballGrad = ctx.createRadialGradient(
      ball.x - ball.radius * 0.35,
      ball.y - ball.radius * 0.35,
      1,
      ball.x,
      ball.y,
      ball.radius
    );
    if (ball.fireball) {
      ballGrad.addColorStop(0, '#FEF3C7');
      ballGrad.addColorStop(0.5, '#F97316');
      ballGrad.addColorStop(1, '#9A3412');
    } else {
      ballGrad.addColorStop(0, '#FFFFFF');
      ballGrad.addColorStop(0.55, '#E2E8F0');
      ballGrad.addColorStop(1, '#475569');
    }

    ctx.fillStyle = ballGrad;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawPowerUp(ctx: CanvasRenderingContext2D, p: PowerUp): void {
    ctx.save();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.width, p.height, 6);
    ctx.fill();

    ctx.strokeStyle = p.color;
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.roundRect(p.x + 0.5, p.y + 0.5, p.width - 1, p.height - 1, 6);
    ctx.stroke();

    ctx.fillStyle = p.color;
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.shortCode, p.x + p.width / 2, p.y + p.height / 2 + 0.5);
    ctx.restore();
  }
}
