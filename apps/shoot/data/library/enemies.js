/**
 * Enemy Library
 */
(function () {
    const enemyBulletCollision = (shape, size, behavior = { type: GameData.Behaviors.DESTROY }) => ({
        layer: GameData.Types.LAYER_E_BULLET,
        mask: [GameData.Types.LAYER_PLAYER, GameData.Types.LAYER_TERRAIN],
        shape: shape || 'circle',
        size: Array.isArray(size) ? [...size] : size,
        behavior
    });

    // Bullet Hell Enemies
    GameData.registerEnemy('fairy', {
        hp: 5, radius: 12, color: '#f88', score: 100,
        collision: {
            layer: GameData.Types.LAYER_ENEMY,
            mask: [GameData.Types.LAYER_P_BULLET, GameData.Types.LAYER_PLAYER],
            shape: 'circle',
            size: 12,
            behavior: { type: GameData.Behaviors.DESTROY }
        },
        ai: (me, ctx) => {
            me.local.y += 2;
            me.local.x += Math.cos(me.age * 0.05) * 2;
            if (me.age % 40 === 0) {
                for (let i = 0; i < 3; i++) {
                    const angle = me.age * 0.1 + (i * (Math.PI * 2 / 3));
                    ctx.spawn(GameData.Types.E_BULLET, me.world.x, me.world.y, {
                        vx: Math.cos(angle) * 2, vy: Math.sin(angle) * 2,
                        radius: 3, color: '#f0f',
                        collision: enemyBulletCollision('circle', 3)
                    });
                }
            }
        }
    });

    GameData.registerEnemy('butterfly', {
        hp: 15, radius: 15, color: '#88f', score: 300,
        collision: {
            layer: GameData.Types.LAYER_ENEMY,
            mask: [GameData.Types.LAYER_P_BULLET, GameData.Types.LAYER_PLAYER],
            shape: 'circle',
            size: 15,
            behavior: { type: GameData.Behaviors.DESTROY }
        },
        ai: (me, ctx) => {
            me.local.y += 1;
            if (me.age % 90 === 0) {
                const p = ctx.getPlayerPosition();
                const angle = Math.atan2(p.y - me.world.y, p.x - me.world.x);
                for (let i = -2; i <= 2; i++) {
                    ctx.spawn(GameData.Types.E_BULLET, me.world.x, me.world.y, {
                        vx: Math.cos(angle + i * 0.2) * 3, vy: Math.sin(angle + i * 0.2) * 3,
                        radius: 4, color: '#0ff',
                        collision: enemyBulletCollision('circle', 4)
                    });
                }
            }
        }
    });

    // Fantasy Enemies
    GameData.registerEnemy('mage', {
        hp: 8, radius: 10, color: '#80f', score: 200,
        collision: {
            layer: GameData.Types.LAYER_ENEMY,
            mask: [GameData.Types.LAYER_P_BULLET, GameData.Types.LAYER_PLAYER],
            shape: 'circle',
            size: 10,
            behavior: { type: GameData.Behaviors.DESTROY }
        },
        ai: (me, ctx) => {
            me.local.y += 1.5;
            me.local.x += Math.sin(me.age / 38) * (me.scout ? .14 : .6);

            if (me.age % 120 === 0) {
                const p = ctx.getPlayerPosition();
                const angle = me.scout ? Math.PI / 2 : Math.atan2(p.y - me.world.y, p.x - me.world.x);
                ctx.spawn(GameData.Types.E_BULLET, me.world.x, me.world.y, {
                    vx: Math.cos(angle) * 3, vy: Math.sin(angle) * 3,
                    radius: 5, color: '#ff0', homing: !me.scout,
                    collision: enemyBulletCollision('circle', 5)
                });
            }
        }
    });

    GameData.registerEnemy('dragon_hatchling', {
        hp: 20, radius: 20, color: '#0a0', score: 500,
        collision: {
            layer: GameData.Types.LAYER_ENEMY,
            mask: [GameData.Types.LAYER_P_BULLET, GameData.Types.LAYER_PLAYER],
            shape: 'circle',
            size: 20,
            behavior: { type: GameData.Behaviors.DESTROY }
        },
        ai: (me, ctx) => {
            me.local.y += 2;
            if (me.age % 13 === 0) {
                ctx.spawn(GameData.Types.E_BULLET, me.world.x, me.world.y + 20, {
                    vx: (Math.random() - 0.5) * 2, vy: 3,
                    radius: 3, color: '#f80',
                    collision: enemyBulletCollision('circle', 3)
                });
            }
        }
    });

    // Sci-Fi Enemies
    GameData.registerEnemy('fighter', {
        hp: 4, radius: 8, color: '#0ff', score: 150,
        collision: {
            layer: GameData.Types.LAYER_ENEMY,
            mask: [GameData.Types.LAYER_P_BULLET, GameData.Types.LAYER_PLAYER],
            shape: 'circle',
            size: 8,
            behavior: { type: GameData.Behaviors.DESTROY }
        },
        ai: (me, ctx) => {
            me.local.y += 5;
            if (me.age % 30 === 0) {
                ctx.spawn(GameData.Types.E_BULLET, me.world.x, me.world.y, {
                    vx: 0, vy: 8,
                    radius: 2, color: '#0f0',
                    collision: enemyBulletCollision('circle', 2)
                });
            }
        }
    });

    GameData.registerEnemy('turret', {
        hp: 30, radius: 15, color: '#888', score: 400,
        collision: {
            layer: GameData.Types.LAYER_ENEMY,
            mask: [GameData.Types.LAYER_P_BULLET, GameData.Types.LAYER_PLAYER],
            shape: 'circle',
            size: 15,
            behavior: { type: GameData.Behaviors.DESTROY }
        },
        ai: (me, ctx) => {
            me.local.y += 0.5;
            const phase = me.age % 120;
            if (phase === 0) {
                const p = ctx.getPlayerPosition();
                me.burstAngle = Math.atan2(p.y - me.world.y, p.x - me.world.x);
            }
            if (me.age >= 120 && phase < 30 && phase % 6 === 0) {
                ctx.spawn(GameData.Types.E_BULLET, me.world.x, me.world.y, {
                    vx: Math.cos(me.burstAngle) * 6, vy: Math.sin(me.burstAngle) * 6,
                    radius: 3, color: '#f00',
                    collision: enemyBulletCollision('circle', 3)
                });
            }
        }
    });
    // Standard Enemies (from GameData)
    GameData.registerEnemy('zako', {
        hp: 3, radius: 10, color: '#f88',
        collision: {
            layer: GameData.Types.LAYER_ENEMY,
            mask: [GameData.Types.LAYER_P_BULLET, GameData.Types.LAYER_PLAYER],
            shape: 'circle',
            size: 10,
            behavior: { type: GameData.Behaviors.DESTROY }
        },
        ai: (me, ctx) => {
            me.local.y += 3;
            me.local.x += Math.sin(me.age * 0.1) * 2;
            if (me.age % 60 === 0) {
                const playerPos = ctx.getPlayerPosition();
                const vx = (playerPos.x - me.world.x) * 0.01;
                const vy = (playerPos.y - me.world.y) * 0.01;
                ctx.spawn(GameData.Types.E_BULLET, me.world.x, me.world.y, {
                    vx: vx, vy: vy, radius: 4, color: '#ff0',
                    collision: enemyBulletCollision('circle', 4)
                });
            }
        }
    });

    GameData.registerEnemy('spawner', {
        hp: 50, radius: 20, color: '#f0f',
        collision: {
            layer: GameData.Types.LAYER_ENEMY,
            mask: [GameData.Types.LAYER_P_BULLET, GameData.Types.LAYER_PLAYER],
            shape: 'circle',
            size: 20,
            behavior: { type: GameData.Behaviors.DESTROY }
        },
        ai: (me, ctx) => {
            me.local.angle += 0.05;
            if (me.age % 120 === 0) {
                ctx.spawnEnemy('zako', me.world.x, me.world.y + 20);
                ctx.spawnParticle(me.world.x, me.world.y, '#f0f', 5);
            }
        }
    });
    // --- New Enemies ---

    // Sniper: Shoots fast needles at the player
    GameData.registerEnemy('sniper', {
        hp: 8, radius: 12, color: '#aa0', score: 300,
        collision: {
            layer: GameData.Types.LAYER_ENEMY,
            mask: [GameData.Types.LAYER_P_BULLET, GameData.Types.LAYER_PLAYER],
            shape: 'circle',
            size: 12,
            behavior: { type: GameData.Behaviors.DESTROY }
        },
        ai: (me, ctx) => {
            me.local.y += 1;
            // Aiming behavior
            if (me.age % 120 === 60) {
                // Warning flash or sound could go here
            }
            if (me.age % 120 === 0) {
                const p = ctx.getPlayerPosition();
                const angle = Math.atan2(p.y - me.world.y, p.x - me.world.x);
                ctx.spawn(GameData.Types.E_BULLET, me.world.x, me.world.y, {
                    vx: Math.cos(angle) * 8, vy: Math.sin(angle) * 8,
                    radius: 2, color: '#ff0', shape: 'line', length: 15,
                    collision: enemyBulletCollision('rect', [2, 15])
                });
            }
        }
    });

    // Gatling: Shoots a stream of bullets
    GameData.registerEnemy('gatling', {
        hp: 20, radius: 18, color: '#555', score: 400,
        collision: {
            layer: GameData.Types.LAYER_ENEMY,
            mask: [GameData.Types.LAYER_P_BULLET, GameData.Types.LAYER_PLAYER],
            shape: 'circle',
            size: 18,
            behavior: { type: GameData.Behaviors.DESTROY }
        },
        ai: (me, ctx) => {
            me.local.y += 0.5;
            if (me.age > 60 && me.age < 200 && me.age % 5 === 0) {
                ctx.spawn(GameData.Types.E_BULLET, me.world.x, me.world.y + 10, {
                    vx: (Math.random() - 0.5) * 1, vy: 5,
                    radius: 3, color: '#fa0',
                    collision: enemyBulletCollision('circle', 3)
                });
            }
        }
    });

    // Star Spinner: Spiraling star bullets
    GameData.registerEnemy('star_spinner', {
        hp: 15, radius: 15, color: '#d0d', score: 350,
        collision: {
            layer: GameData.Types.LAYER_ENEMY,
            mask: [GameData.Types.LAYER_P_BULLET, GameData.Types.LAYER_PLAYER],
            shape: 'circle',
            size: 15,
            behavior: { type: GameData.Behaviors.DESTROY }
        },
        ai: (me, ctx) => {
            me.local.y += 1;
            me.local.angle += 0.1;
            if (me.age % 10 === 0) {
                const angle = me.age * 0.2;
                for (let i = 0; i < 2; i++) {
                    const a = angle + i * Math.PI;
                    ctx.spawn(GameData.Types.E_BULLET, me.world.x, me.world.y, {
                        vx: Math.cos(a) * 3, vy: Math.sin(a) * 3,
                        radius: 5, color: '#ff8', shape: 'star',
                        collision: enemyBulletCollision('circle', 5)
                    });
                }
            }
        }
    });

    // Heavy Tank: High HP, slow, shoots plasma
    GameData.registerEnemy('heavy_tank', {
        hp: 60, radius: 25, color: '#040', score: 600,
        collision: {
            layer: GameData.Types.LAYER_ENEMY,
            mask: [GameData.Types.LAYER_P_BULLET, GameData.Types.LAYER_PLAYER],
            shape: 'circle',
            size: 25,
            behavior: { type: GameData.Behaviors.DESTROY }
        },
        ai: (me, ctx) => {
            me.local.y += 0.2;
            if (me.age % 180 === 0) {
                const p = ctx.getPlayerPosition();
                const angle = Math.atan2(p.y - me.world.y, p.x - me.world.x);
                ctx.spawn(GameData.Types.E_BULLET, me.world.x, me.world.y, {
                    vx: Math.cos(angle) * 2, vy: Math.sin(angle) * 2,
                    radius: 10, color: '#a0f', shape: 'circle', pulse: true,
                    collision: enemyBulletCollision('circle', 10)
                });
            }
        }
    });

    // Collision test dummy with rectangular hitbox for overlap validation
    GameData.registerEnemy('collision_crate', {
        hp: 12, radius: 12, color: '#5ad', score: 0,
        shape: 'rect',
        collision: {
            layer: GameData.Types.LAYER_ENEMY,
            mask: [GameData.Types.LAYER_P_BULLET, GameData.Types.LAYER_PLAYER],
            shape: 'rect',
            size: [28, 18],
            behavior: { type: GameData.Behaviors.DESTROY }
        },
        ai: (me, ctx) => {
            me.local.y += 0.6;
        },
        render: function (ctx) {
            const size = Array.isArray(this.collision?.size) ? this.collision.size : [28, 18];
            const [w, h] = size;
            ctx.fillStyle = '#5ad';
            ctx.fillRect(-w / 2, -h / 2, w, h);
            ctx.strokeStyle = '#cfe';
            ctx.strokeRect(-w / 2, -h / 2, w, h);
        }
    });

    // Shield drone to evaluate directional blocking and reflection
    GameData.registerEnemy('shield_drone', {
        hp: 18, radius: 14, color: '#49f', score: 450,
        shape: 'triangle',
        collision: {
            layer: GameData.Types.LAYER_ENEMY,
            mask: [GameData.Types.LAYER_P_BULLET, GameData.Types.LAYER_PLAYER],
            shape: 'circle',
            size: 14,
            behavior: {
                type: GameData.Behaviors.DIRECTIONAL_SHIELD,
                direction: Math.PI / 2,
                arc: Math.PI * 0.75,
                response: 'reflect',
                reflect: { axis: 'auto', maxBounces: 1, dampen: 1 }
            }
        },
        ai: (me, ctx) => {
            me.local.y += 1.2;
            me.local.x += Math.sin(me.age * 0.04) * 2;
            // Periodically fire ricochet orbs forward
            if (me.age % 90 === 0) {
                const angle = Math.PI / 2 + Math.sin(me.age * 0.03) * 0.3;
                ctx.spawn(GameData.Types.E_BULLET, me.world.x, me.world.y + 10, {
                    vx: Math.cos(angle) * 3,
                    vy: Math.sin(angle) * 3,
                    radius: 6,
                    color: '#0af',
                    collision: enemyBulletCollision('circle', 6, {
                        type: GameData.Behaviors.REFLECT,
                        axis: 'auto',
                        maxBounces: 2,
                        dampen: 0.9
                    })
                });
            }
        },
        render: function (ctx) {
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.moveTo(0, -this.radius);
            ctx.lineTo(-this.radius, this.radius);
            ctx.lineTo(this.radius, this.radius);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#bdf';
            ctx.stroke();
        }
    });
})();
