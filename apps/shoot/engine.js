/**
 * Game Engine Core
 */

// --- Entity System ---
class Entity {
    constructor(type, x, y) {
        this.id = Math.random().toString(36).substr(2, 9);
        this.type = type;
        this.active = true;

        this.local = { x, y, angle: 0 };
        this.world = { x, y, matrix: Mat3.identity() };

        this.parent = null;
        this.children = [];

        this.hp = 10;
        this.age = 0;
        this.radius = 5;
        this.grid = null; // For boss/blocks

        // Rendering properties (defaults)
        this.color = '#fff';
        this.shape = 'circle'; // circle, rect, custom

        // Gameplay props
        this.score = 0;
        this.itemDrop = null;
    }

    addChild(child) {
        child.parent = this;
        this.children.push(child);
    }
}

// --- Engine State ---
let ENTITIES = [];
let PARTICLES = [];
let SCROLL_Y = 0;
let STATUS = '';
let announceTicks = 0;
let respawnTicks = 0;
let pulseTicks = 0;
let elapsedTicks = 0;
let effects = () => {};
let INPUT = { x: 0, y: 0, shot: false, slow: false, bomb: false, target: null };
let STAGE = { waveId: 0, timer: 0, scripts: [] };
let PLAYER = null;

const STATE = {
    TITLE: 0,
    PLAY: 1,
    GAMEOVER: 2,
    PAUSED: 3,
    CLEAR: 4
};
let CURRENT_STATE = STATE.TITLE;

const GAME_STATS = {
    score: 0,
    lives: 3,
    bombs: 2,
    power: 0,
    chain: 0, bestChain: 0, chainTime: 0, kills: 0,
    hiscore: 0
};

// --- Context Bridge ---
const GAME_CONTEXT = {
    spawn: (type, x, y, props, returnEntity) => {
        const e = new Entity(type, x, y);
        if (props) Object.assign(e, props);
        ensureCollision(e);
        ENTITIES.push(e);
        return returnEntity ? e : undefined;
    },
    spawnEnemy: (archetype, x, y) => {
        // 1. Try Current Pack
        let def = GameData.CurrentPack && GameData.CurrentPack.Enemies ? GameData.CurrentPack.Enemies[archetype] : null;
        // 2. Try Global Library
        if (!def) def = GameData.Library.Enemies[archetype];

        if (!def) return;
        const e = new Entity(GameData.Types.ENEMY, x, y);
        Object.assign(e, def);
        e.kind = archetype;
        e.maxHp = e.hp;
        ensureCollision(e);
        ENTITIES.push(e);
        return e;
    },
    spawnBoss: (archetype, x, y) => {
        const pack = GameData.CurrentPack;
        const legacy = typeof archetype === 'number';
        const def = legacy ? pack?.Boss : pack?.Bosses?.[archetype] || GameData.Library.Bosses[archetype];
        if (!def) throw new Error('Missing boss: ' + archetype);
        if (legacy) { y = x; x = archetype; }
        const e = Object.assign(new Entity(GameData.Types.BOSS, x, y), def);
        e.kind = legacy ? 'custom' : archetype;
        e.maxHp = e.hp;
        ensureCollision(e);
        if (def.grid) e.grid = JSON.parse(JSON.stringify(def.grid));
        ENTITIES.push(e);
        def.init?.(e, GAME_CONTEXT);
        return e;
    },
    spawnParticle: (x, y, c, n) => spawnParticle(x, y, c, n),
    addChild: (parent, child) => parent.addChild(child),
    spawnBullet: (id, x, y, props) => {
        const def = GameData.Library.Bullets[id];
        if (!def) return;
        const b = new Entity(def.type || GameData.Types.E_BULLET, x, y);
        Object.assign(b, def);
        if (props) Object.assign(b, props);
        ensureCollision(b);
        ENTITIES.push(b);
        return b;
    },
    getPlayerPosition: () => PLAYER ? ({ x: PLAYER.world.x, y: PLAYER.world.y }) : { x: 0, y: 0 }
};

// --- Core Functions ---

// Simulation time is independent of rendering and of the wall clock.
const STEP_MS = 1000 / 60;
let accumulated = 0;
function advanceClock(ms) {
    if (CURRENT_STATE !== STATE.PLAY) { accumulated = 0; return; }
    accumulated += Math.max(0, Math.min(100, ms));
    while (accumulated + 1e-8 >= STEP_MS && CURRENT_STATE === STATE.PLAY) {
        accumulated -= STEP_MS;
        updateGame();
    }
}

function resetInput() {
    Object.assign(INPUT, { x: 0, y: 0, shot: false, slow: false, bomb: false, target: null });
}

function startGame(packName, best = 0) {
    if (!GameData.loadPack(packName)) return false;
    STAGE = { scripts: GameData.CurrentPack.Stages, waveId: 0, timer: 0 };
    ENTITIES = [];
    PARTICLES = [];
    SCROLL_Y = respawnTicks = pulseTicks = elapsedTicks = accumulated = 0;
    resetInput();
    Object.assign(GAME_STATS, { score: 0, lives: 3, bombs: 2, power: 0, hiscore: best,
        chain: 0, bestChain: 0, chainTime: 0, kills: 0 });
    CURRENT_STATE = STATE.PLAY;
    spawnPlayer();
    enterWave();
    return true;
}

function pauseGame(paused) {
    if (CURRENT_STATE !== (paused ? STATE.PLAY : STATE.PAUSED)) return;
    resetInput();
    accumulated = 0;
    CURRENT_STATE = paused ? STATE.PAUSED : STATE.PLAY;
}

function spawnPlayer() {
    PLAYER = new Entity(GameData.Types.PLAYER, 300, 700);
    const playerDef = GameData.Library.Player || {};
    Object.assign(PLAYER, playerDef);
    if (!PLAYER.collision) {
        PLAYER.collision = {
            layer: GameData.Types.LAYER_PLAYER,
            mask: [GameData.Types.LAYER_E_BULLET, GameData.Types.LAYER_ENEMY, GameData.Types.LAYER_BOSS, GameData.Types.LAYER_ITEM, GameData.Types.LAYER_TERRAIN],
            shape: 'circle',
            size: 4
        };
    } else {
        PLAYER.collision = cloneCollision(PLAYER.collision);
        if (PLAYER.collision.behavior && PLAYER.collision.behavior.type === GameData.Behaviors.DESTROY) {
            delete PLAYER.collision.behavior;
        }
    }
    PLAYER.grace = elapsedTicks ? 135 : 60;
    ENTITIES.push(PLAYER);
}

function enterWave() {
    STAGE.timer = 0;
    const script = resolveScript(STAGE.waveId);
    if (!script) throw new Error('Missing stage script');
    if (script.boss || GameData.CurrentPack.lab) {
        ENTITIES = ENTITIES.filter(e => e.type === GameData.Types.PLAYER || e.type === GameData.Types.ITEM);
    }
    script.onStart?.(GAME_CONTEXT);
    showStatus(script.title || ('WAVE ' + (STAGE.waveId + 1)));
}

function updateStage() {
    let script = resolveScript(STAGE.waveId);
    if (STAGE.timer >= script.duration) {
        if (STAGE.waveId + 1 >= STAGE.scripts.length) {
            finish(true);
            return;
        }
        STAGE.waveId++;
        enterWave();
        script = resolveScript(STAGE.waveId);
    }
    STAGE.timer++;
    script.update?.(STAGE.timer, GAME_CONTEXT);
    SCROLL_Y++;
}

function resolveScript(waveId) {
    const script = STAGE.scripts[waveId];
    if (typeof script === 'string') {
        return GameData.Library.Scripts[script];
    }
    return script;
}

function showStatus(text) {
    STATUS = text;
    announceTicks = 100;
}

const emptyTerrain = { Walls: [] };
function getTerrainConfig() {
    const terrain = resolveScript(STAGE.waveId)?.Terrain;
    return (typeof terrain === 'string' ? GameData.Library.Terrains[terrain] : terrain) || emptyTerrain;
}

function wallWidth(wall, y) {
    const ny = (Math.floor(y / 10) * 10 - SCROLL_Y) * wall.freq;
    return Noise.get(0, ny) * wall.amp + wall.offset;
}

function checkCollision(wx, wy) {
    const config = getTerrainConfig();
    const ny = wy - SCROLL_Y;

    // 1. Ground (2D Noise)
    if (config.Ground) {
        const n = Noise.get(wx * config.Ground.scale, ny * config.Ground.scale);
        if (n > config.Ground.threshold) return true;
    }

    // 2. Walls (1D Noise)
    if (config.Walls) {
        for (let w of config.Walls) {
            const offset = wallWidth(w, wy);
            if (w.side === 'left') {
                if (wx < offset) return true;
            } else if (w.side === 'right') {
                if (wx > 600 - offset) return true;
            }
        }
    }

    return false;
}

// --- Generic Collision System ---

function checkOverlap(a, b) {
    // 1. Get World Positions
    const ax = a.world.x, ay = a.world.y;
    const bx = b.world.x, by = b.world.y;

    // 2. Determine Shapes
    const aShape = a.collision.shape;
    const bShape = b.collision.shape;
    const aSize = a.collision.size;
    const bSize = b.collision.size;

    // 3. Check Overlap
    if (aShape === 'circle' && bShape === 'circle') {
        const dx = ax - bx;
        const dy = ay - by;
        const r = aSize + bSize;
        return (dx * dx + dy * dy) < (r * r);
    }
    else if (aShape === 'rect' && bShape === 'rect') {
        // Size is [w, h] for rect. Center origin assumed.
        const aw = Array.isArray(aSize) ? aSize[0] : aSize;
        const ah = Array.isArray(aSize) ? aSize[1] : aSize;
        const bw = Array.isArray(bSize) ? bSize[0] : bSize;
        const bh = Array.isArray(bSize) ? bSize[1] : bSize;

        return Math.abs(ax - bx) < (aw + bw) / 2 &&
            Math.abs(ay - by) < (ah + bh) / 2;
    }
    else if ((aShape === 'circle' && bShape === 'rect') || (aShape === 'rect' && bShape === 'circle')) {
        const c = aShape === 'circle' ? a : b;
        const r = aShape === 'rect' ? a : b;
        const cSize = c.collision.size;
        const rSize = r.collision.size;
        const rw = Array.isArray(rSize) ? rSize[0] : rSize;
        const rh = Array.isArray(rSize) ? rSize[1] : rSize;

        const distX = Math.abs(c.world.x - r.world.x);
        const distY = Math.abs(c.world.y - r.world.y);

        if (distX > (rw / 2 + cSize)) return false;
        if (distY > (rh / 2 + cSize)) return false;

        if (distX <= (rw / 2)) return true;
        if (distY <= (rh / 2)) return true;

        const dx = distX - rw / 2;
        const dy = distY - rh / 2;
        return (dx * dx + dy * dy <= (cSize * cSize));
    }

    return false;
}

function cloneCollision(collision) {
    if (!collision) return collision;
    const cloned = { ...collision };
    if (Array.isArray(collision.mask)) cloned.mask = [...collision.mask];
    if (Array.isArray(collision.size)) cloned.size = [...collision.size];
    if (collision.behavior) cloned.behavior = JSON.parse(JSON.stringify(collision.behavior));
    return cloned;
}

function ensureCollision(e) {
    if (e.collision) {
        e.collision = cloneCollision(e.collision);
        return;
    }

    throw new Error(`Collision metadata missing for entity type ${e.type}`);
}

function isDestroyBehavior(collision) {
    return collision && collision.behavior && collision.behavior.type === GameData.Behaviors.DESTROY;
}

function reflectEntity(entity, target, behavior) {
    if (!entity) return;
    const axis = behavior.axis || 'auto';
    let vx = entity.vx || 0;
    let vy = entity.vy || 0;

    const dampen = behavior.dampen !== undefined ? behavior.dampen : 1;

    const flipVelocity = (flipX, flipY) => {
        if (flipX) vx = -vx;
        if (flipY) vy = -vy;
    };

    if (axis === 'horizontal') {
        flipVelocity(false, true);
    } else if (axis === 'vertical') {
        flipVelocity(true, false);
    } else if (axis === 'both') {
        flipVelocity(true, true);
    } else if (axis === 'auto' && target) {
        const dx = entity.world.x - target.world.x;
        const dy = entity.world.y - target.world.y;
        flipVelocity(Math.abs(dx) > Math.abs(dy), Math.abs(dy) >= Math.abs(dx));
    } else {
        flipVelocity(true, true);
    }

    entity.vx = vx * dampen;
    entity.vy = vy * dampen;
    if (behavior.maxBounces !== undefined) {
        entity._bounces = (entity._bounces || 0) + 1;
        if (entity._bounces > behavior.maxBounces) entity.active = false;
    }
}

function splitEntity(entity, behavior) {
    const count = behavior.count || 3;
    if (!behavior.bullet) return;

    const spread = behavior.spread || Math.PI / 2;
    const speed = behavior.speed || Math.hypot(entity.vx || 0, entity.vy || 0) || 4;
    const baseAngle = behavior.baseAngle !== undefined ? behavior.baseAngle : Math.atan2(entity.vy || 0, entity.vx || 0);

    for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0 : (i / (count - 1) - 0.5);
        const angle = baseAngle + t * spread;
        GAME_CONTEXT.spawnBullet(behavior.bullet, entity.world.x, entity.world.y, {
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed
        });
    }

    entity.active = false;
}

function handleDirectionalShield(shield, other, behavior) {
    if (!other) return true;
    const direction = behavior.direction !== undefined ? behavior.direction : -Math.PI / 2; // Default facing up
    const arc = behavior.arc !== undefined ? behavior.arc : Math.PI / 2;

    const dx = other.world.x - shield.world.x;
    const dy = other.world.y - shield.world.y;
    const incoming = Math.atan2(dy, dx);
    const delta = Math.atan2(Math.sin(incoming - direction), Math.cos(incoming - direction));
    const withinShield = Math.abs(delta) <= arc / 2;

    if (!withinShield) return true;

    const response = behavior.response || 'reflect';
    if (response === 'reflect') {
        reflectEntity(other, shield, behavior.reflect || behavior);
    } else if (response === 'absorb') {
        other.active = false;
        spawnParticle(other.world.x, other.world.y, other.color || '#88f');
    }

    return false;
}

// A shot owns its hit response. The target does not execute its own
// DESTROY behavior just because its mask includes the incoming shot.
function resolveCollision(a, b) {
    if (!a.active || !b.active) return;
    const behavior = a.collision.behavior;
    if (!behavior) return;
    const shield = b.collision.behavior;
    if (shield?.type === GameData.Behaviors.DIRECTIONAL_SHIELD &&
        !handleDirectionalShield(b, a, shield)) return;
    if (behavior.type === GameData.Behaviors.PIERCE) {
        a.hits ??= new WeakSet();
        if (a.hits.has(b)) return;
        a.hits.add(b);
        if (behavior.pierce > 0) behavior.pierce--;
        else a.active = false;
    } else if (behavior.type === GameData.Behaviors.DESTROY) {
        a.active = false;
    } else if (behavior.type === GameData.Behaviors.REFLECT) {
        reflectEntity(a, b, behavior);
    } else if (behavior.type === GameData.Behaviors.SPLIT) {
        splitEntity(a, behavior);
    }
    const hit = behavior.onHit || { type: 'damage', value: a.power || 1 };
    for (const effect of [hit].flat()) {
        if (effect.type === 'damage') damageTarget(b, effect.value ?? 1);
        if (effect.type === 'modify' && typeof b[effect.prop] === 'number') b[effect.prop] *= effect.mul;
    }
}

function damageTarget(target, amount) {
    if (!target.active) return;
    target.hp -= amount;
    target.flash = 4;
    spawnParticle(target.world.x, target.world.y, '#ffebb1', 2);
    if (target.hp > 0) return;
    target.active = false;
    spawnExplosion(target.world.x, target.world.y);
    effects('break');
    if (target.type === GameData.Types.BOSS) {
        addScore(target.score);
        finish(true);
    } else {
        GAME_STATS.kills++;
        GAME_STATS.chain++;
        GAME_STATS.bestChain = Math.max(GAME_STATS.chain, GAME_STATS.bestChain);
        GAME_STATS.chainTime = 150;
        addScore(target.score * multiplier());
        if (!GameData.CurrentPack.lab) trySpawnItem(target.world.x, target.world.y);
    }
}

function multiplier() { return Math.min(5, 1 + Math.floor(GAME_STATS.chain / 4)); }

function resolveTerrainCollision(entity) {
    if (!entity.collision || !entity.collision.behavior) return;
    const behavior = entity.collision.behavior;
    if (behavior.type === GameData.Behaviors.DESTROY) {
        entity.active = false;
        spawnParticle(entity.world.x, entity.world.y, '#888', 2);
    } else if (behavior.type === GameData.Behaviors.PIERCE) {
        if (behavior.pierce > 0) {
            behavior.pierce--;
        } else {
            entity.active = false;
            spawnParticle(entity.world.x, entity.world.y, '#888', 2);
        }
    } else if (behavior.type === GameData.Behaviors.REFLECT) {
        reflectEntity(entity, null, behavior);
    } else if (behavior.type === GameData.Behaviors.SPLIT) {
        splitEntity(entity, behavior);
    }
}

function updatePlayer() {
    const p = PLAYER;
    const speed = INPUT.slow ? 2 : 5;
    const length = Math.max(1, Math.hypot(INPUT.x, INPUT.y));
    if (INPUT.target) {
        const dx = INPUT.target.x - p.local.x, dy = INPUT.target.y - p.local.y;
        const scale = Math.min(1, speed / (Math.hypot(dx, dy) || 1));
        p.local.x += dx * scale;
        p.local.y += dy * scale;
    } else {
        p.local.x += INPUT.x * speed / length;
        p.local.y += INPUT.y * speed / length;
    }
    p.local.x = Math.max(12, Math.min(588, p.local.x));
    p.local.y = Math.max(16, Math.min(782, p.local.y));
    if (p.grace > 0) p.grace--;
    if (INPUT.shot && p.age % 4 === 0) {
        const level = GAME_STATS.power;
        const emit = (offset, vx, damage) => {
            const shot = GAME_CONTEXT.spawnBullet(p.shot || 'player_normal', p.local.x + offset, p.local.y - 14, { vx });
            if (shot?.collision.behavior?.onHit?.type === 'damage') shot.collision.behavior.onHit.value = damage;
        };
        emit(0, 0, 2 + (level > 0 ? 1 : 0));
        if (level >= 2) {
            const spread = INPUT.slow ? 0 : 1.45;
            emit(-12, -spread, level - 1);
            emit(12, spread, level - 1);
        }
        if (p.age % 12 === 0) effects('shot');
    }
    if (INPUT.bomb && GAME_STATS.bombs > 0) useBomb();
}

function advanceEntity(e) {
    if (!e.active) return;
    e.age++;
    if (e.flash) e.flash--;
    if (e.vx) e.local.x += e.vx;
    if (e.vy) e.local.y += e.vy;
    e.ai?.(e, GAME_CONTEXT);
    if (e.homing) {
        const p = GAME_CONTEXT.getPlayerPosition();
        const a = Math.atan2(p.y - e.world.y, p.x - e.world.x);
        e.vx = e.vx * 0.95 + Math.cos(a) * 0.5;
        e.vy = e.vy * 0.95 + Math.sin(a) * 0.5;
        if (e.age >= 30) e.homing = false;
    }
}

function updateMatrix(e, parent = null) {
    const {x, y, angle} = e.local;
    const local = angle ? Mat3.multiply(Mat3.translation(x, y), Mat3.rotation(angle)) : Mat3.translation(x, y);
    const m = e.world.matrix = parent ? Mat3.multiply(parent, local) : local;
    e.world.x = m[2];
    e.world.y = m[5];
    for (const child of e.children) updateMatrix(child, m);
}

function collide() {
    const T = GameData.Types;
    const targets = [], shots = [], hazards = [];
    // Freeze participants before resolving contacts. Children of split shots join next tick.
    for (const e of ENTITIES) {
        if (!e.active || !e.collision) continue;
        const layer = e.collision.layer;
        if (e.collision.mask.includes(T.LAYER_TERRAIN) && checkCollision(e.world.x, e.world.y)) {
            if (e === PLAYER) playerHit();
            else resolveTerrainCollision(e);
        }
        if (!e.active) continue;
        if (layer === T.LAYER_P_BULLET) shots.push(e);
        if (layer === T.LAYER_ENEMY || layer === T.LAYER_BOSS) targets.push(e);
        if (PLAYER.collision.mask.includes(layer)) hazards.push(e);
    }
    for (const shot of shots) {
        for (const target of targets) {
            if (!shot.active || CURRENT_STATE !== STATE.PLAY) break;
            if (!target.active || target.world.y < 0 || !shot.collision.mask.includes(target.collision.layer)) continue;
            if (target.grid) {
                if (resolveBossHit(target, shot) && isDestroyBehavior(shot.collision)) shot.active = false;
            } else if (checkOverlap(shot, target)) resolveCollision(shot, target);
        }
    }
    for (const e of hazards) {
        if (!PLAYER.active || CURRENT_STATE !== STATE.PLAY) break;
        if (!e.active || !checkOverlap(PLAYER, e)) continue;
        if (e.type === T.ITEM) collectItem(e);
        else if (e.collision.mask.includes(T.LAYER_PLAYER) && playerHit() && e.type === T.E_BULLET) e.active = false;
    }
}

function keepEntity(e) {
    if (!e.active) return false;
    const {x,y} = e.world;
    const T = GameData.Types;
    if (e.type === T.E_BULLET || e.type === T.P_BULLET) {
        return x >= -50 && x <= 650 && y >= -50 && y <= 850 && e.age < 1000;
    }
    if (e.type === T.ITEM || e.type === T.ENEMY) {
        return y <= 850 && x >= -140 && x <= 740 && e.age < 2100;
    }
    return true;
}

function updateGame() {
    if (CURRENT_STATE !== STATE.PLAY) return;
    if (announceTicks > 0 && --announceTicks === 0) STATUS = '';
    if (pulseTicks > 0) pulseTicks--;
    if (GAME_STATS.chainTime && --GAME_STATS.chainTime === 0) GAME_STATS.chain = 0;
    if (respawnTicks && --respawnTicks === 0) spawnPlayer();
    updateStage();
    if (CURRENT_STATE !== STATE.PLAY) return;
    elapsedTicks++;
    if (PLAYER.active) updatePlayer();
    INPUT.bomb = false;
    if (PLAYER.active) updateMatrix(PLAYER);
    ENTITIES.forEach(advanceEntity);
    for (const e of ENTITIES) if (!e.parent && e !== PLAYER) updateMatrix(e);
    collide();
    ENTITIES = ENTITIES.filter(keepEntity);
    for (let i = PARTICLES.length - 1; i >= 0; i--) {
        const p = PARTICLES[i];
        p.x += p.vx;
        p.y += p.vy;
        if (--p.life <= 0) PARTICLES.splice(i, 1);
    }
}

function finish(won) {
    if (CURRENT_STATE !== STATE.PLAY) return;
    CURRENT_STATE = won ? STATE.CLEAR : STATE.GAMEOVER;
    resetInput();
    respawnTicks = 0;
    effects(won ? 'clear' : 'lost');
}

function playerHit() {
    if (!PLAYER.active || PLAYER.grace || CURRENT_STATE !== STATE.PLAY) return false;
    spawnExplosion(PLAYER.world.x, PLAYER.world.y);
    PLAYER.active = false;
    GAME_STATS.lives--;
    GAME_STATS.power = Math.max(0, GAME_STATS.power - 1);
    GAME_STATS.chain = GAME_STATS.chainTime = 0;
    if (GAME_STATS.lives === 0) finish(false);
    else {
        effects('hit');
        showStatus('再出発まで 1 秒');
        announceTicks = 60;
        respawnTicks = 60;
    }
    return true;
}

function useBomb() {
    GAME_STATS.bombs--;
    pulseTicks = 18;
    PLAYER.grace = Math.max(PLAYER.grace, 70);
    effects('pulse');
    ENTITIES.forEach(e => {
        if (!e.active) return;
        if (e.type === GameData.Types.E_BULLET) {
            e.active = false;
            spawnParticle(e.world.x, e.world.y, '#92f8ff', 1);
        }
        if (e.type === GameData.Types.ENEMY) damageTarget(e, 12);
    });
}

function trySpawnItem(x, y) {
    const n = GAME_STATS.kills;
    if (n !== 1 && n % 3 !== 0) return;
    const item = new Entity(GameData.Types.ITEM, x, y);
    item.itemType = n % 9 === 0 ? 'bomb' : 'power';
    item.vy = 2.4;
    item.radius = 13;
    item.collision = { layer: 'item', mask: ['player'], shape: 'circle', size: 15 };
    ENTITIES.push(item);
}

function collectItem(item) {
    if (!item.active) return;
    item.active = false;
    if (item.itemType === 'bomb') {
        GAME_STATS.bombs++;
        showStatus('ボム ＋1');
    } else {
        GAME_STATS.power = Math.min(3, GAME_STATS.power + 1);
        showStatus('強化 Lv.' + GAME_STATS.power + '　＋1,000');
        addScore(1000);
    }
    effects('pickup');
}

function addScore(pts) {
    GAME_STATS.score += pts;
    GAME_STATS.hiscore = Math.max(GAME_STATS.hiscore, GAME_STATS.score);
}

function resolveBossHit(boss, bullet) {
    const inv = Mat3.invert(boss.world.matrix);
    if (!inv) return false;
    const lp = Mat3.transform(inv, bullet.world.x, bullet.world.y);

    const gx = lp.x + (boss.grid.cols * boss.grid.size) / 2;
    const gy = lp.y + (boss.grid.rows * boss.grid.size) / 2;
    const c = Math.floor(gx / boss.grid.size);
    const r = Math.floor(gy / boss.grid.size);

    if (r >= 0 && r < boss.grid.rows && c >= 0 && c < boss.grid.cols) {
        const cell = boss.grid.cells[r][c];
        if (cell) {
            cell.hp--;
            spawnParticle(bullet.world.x, bullet.world.y, '#ff0');
            if (cell.hp <= 0) {
                boss.grid.cells[r][c] = null;
                spawnExplosion(bullet.world.x, bullet.world.y);
                addScore(1000);
                if (cell.core) {
                    boss.active = false;
                    spawnExplosion(boss.world.x, boss.world.y);
                    addScore(boss.score || 50000);
                    finish(true);
                }
            }
            return true;
        }
    }
    return false;
}

function spawnParticle(x, y, color, count = 1) {
    for (let i = 0; i < count && PARTICLES.length < 320; i++) {
        PARTICLES.push({ x, y, vx: (Math.random() - .5) * 6, vy: (Math.random() - .5) * 6, life: 20, color });
    }
}
function spawnExplosion(x, y) { spawnParticle(x, y, '#ffb657', 30); }
