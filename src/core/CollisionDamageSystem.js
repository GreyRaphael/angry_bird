const LOAD_BUFFER_MS = 800;            // 关卡加载后忽略静态建筑微调碰撞的缓冲期 (ms)
const MIN_COLLISION_IMPULSE = 2.0;     // 常规碰撞最小冲击力阈值
const GROUND_MIN_IMPACT_SPEED = 4.0;   // 地面碰撞法向速度阈值（高空坠落致伤，静置微抖无伤）
const BLOCK_DAMAGE_MULTIPLIER = 10;    // 碰撞冲量 → 方块伤害倍率
const PIG_DAMAGE_MULTIPLIER = 18;      // 碰撞冲量 → 绿猪伤害倍率

/**
 * CollisionDamageSystem - 碰撞伤害与爆炸伤害结算系统
 * 使用 Map<Matter.Body, Entity> 实现 O(1) 查找，对碰撞对的 bodyA 与 bodyB 独立结算，
 * 并通过 PhysicsWorld.queueRemoveBody 延迟移除刚体，避免在 collisionStart 回调中直接变更世界。
 */
export class CollisionDamageSystem {
  /**
   * @param {object} deps
   * @param {import('./PhysicsWorld.js').PhysicsWorld} deps.physics
   * @param {object} deps.particles
   * @param {object} deps.sound
   * @param {() => number} deps.getLevelElapsedMs
   * @param {(block: import('../game/Block.js').Block) => void} deps.onBlockDestroyed
   * @param {(pig: import('../game/Pig.js').Pig) => void} deps.onPigDestroyed
   */
  constructor({ physics, particles, sound, getLevelElapsedMs, onBlockDestroyed, onPigDestroyed }) {
    this.physics = physics;
    this.particles = particles;
    this.sound = sound;
    this.getLevelElapsedMs = getLevelElapsedMs;
    this.onBlockDestroyed = onBlockDestroyed;
    this.onPigDestroyed = onPigDestroyed;

    this.bodyToBlock = new Map();
    this.bodyToPig = new Map();
    this.bodyToBird = new Map();
  }

  reset() {
    this.bodyToBlock.clear();
    this.bodyToPig.clear();
    this.bodyToBird.clear();
  }

  registerBlock(block) {
    if (block?.body) this.bodyToBlock.set(block.body, block);
  }

  unregisterBlock(block) {
    if (block?.body) this.bodyToBlock.delete(block.body);
  }

  registerPig(pig) {
    if (pig?.body) this.bodyToPig.set(pig.body, pig);
  }

  unregisterPig(pig) {
    if (pig?.body) this.bodyToPig.delete(pig.body);
  }

  registerBird(bird) {
    if (bird?.body) this.bodyToBird.set(bird.body, bird);
  }

  unregisterBird(bird) {
    if (bird?.body) this.bodyToBird.delete(bird.body);
  }

  handleCollision(bodyA, bodyB, impulse, normalSpeed) {
    const birdA = this.bodyToBird.get(bodyA);
    const birdB = this.bodyToBird.get(bodyB);
    const involvesBird = Boolean(birdA || birdB);

    // 只要飞行小鸟与非鸟刚体发生接触，即标记已碰撞（防止落地/碰墙后再触发冲刺或分裂）
    if (birdA && !birdB) {
      birdA.hasCollided = true;
    }
    if (birdB && !birdA) {
      birdB.hasCollided = true;
    }

    // 关卡刚加载的静置缓冲期内忽略非小鸟引发的微调碰撞
    if (!involvesBird && this.getLevelElapsedMs() < LOAD_BUFFER_MS) {
      return;
    }

    const involvesGround = bodyA.label === 'ground' || bodyB.label === 'ground';
    if (involvesGround) {
      // 仅对高法向撞击速度（如从塔顶坠地）结算摔伤，静置压力不会震碎底座
      if (normalSpeed < GROUND_MIN_IMPACT_SPEED || impulse < MIN_COLLISION_IMPULSE) {
        return;
      }
    } else if (impulse < MIN_COLLISION_IMPULSE) {
      return;
    }

    // 对碰撞双方 bodyA 与 bodyB 独立结算，避免方块互撞/猪互撞时漏伤其一
    this._applyImpactToBody(bodyA, impulse);
    this._applyImpactToBody(bodyB, impulse);
  }

  _applyImpactToBody(body, impulse) {
    const block = this.bodyToBlock.get(body);
    if (block) {
      this._damageBlock(block, impulse * BLOCK_DAMAGE_MULTIPLIER, impulse);
      return;
    }

    const pig = this.bodyToPig.get(body);
    if (pig) {
      this._damagePig(pig, impulse * PIG_DAMAGE_MULTIPLIER);
    }
  }

  /**
   * 结算黑鸟爆炸的直接范围伤害（消费 PhysicsWorld.applyExplosionForce 返回列表）
   * @param {Array<{body: Matter.Body, distance: number, falloff?: number, damage: number}>} affectedBodies
   */
  applyExplosionDamage(affectedBodies) {
    if (!Array.isArray(affectedBodies) || affectedBodies.length === 0) return;

    for (let i = 0; i < affectedBodies.length; i++) {
      const entry = affectedBodies[i];
      if (!entry || !entry.body || !Number.isFinite(entry.damage) || entry.damage <= 0) {
        continue;
      }

      const block = this.bodyToBlock.get(entry.body);
      if (block) {
        this._damageBlock(block, entry.damage, entry.damage / BLOCK_DAMAGE_MULTIPLIER);
        continue;
      }

      const pig = this.bodyToPig.get(entry.body);
      if (pig) {
        this._damagePig(pig, entry.damage);
      }
    }

    this.physics.flushRemovals();
  }

  _damageBlock(block, damage, visualImpulse) {
    this.sound?.playImpact?.(block.material, visualImpulse);
    const pos = block.body.position;
    const debrisCount = Math.min(Math.max(Math.round(visualImpulse * 2), 2), 10);
    this.particles?.addDebris?.(pos.x, pos.y, block._cachedConfig.color, debrisCount);

    if (block.takeDamage(damage)) {
      this.unregisterBlock(block);
      this.physics.queueRemoveBody(block.body);
      this.onBlockDestroyed?.(block);
    }
  }

  _damagePig(pig, damage) {
    if (pig.takeDamage(damage)) {
      this.unregisterPig(pig);
      const pos = pig.body.position;
      this.sound?.playPigPop?.();
      this.particles?.addExplosion?.(pos.x, pos.y);
      this.particles?.addFloatingScore?.(pos.x, pos.y, pig.scoreValue);
      this.physics.queueRemoveBody(pig.body);
      this.onPigDestroyed?.(pig);
    }
  }
}
