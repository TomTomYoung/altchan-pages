// Each encounter has an entrance, a repeating pattern and a faster second phase.
(() => {
    function register(id, hp, radius, score, range, period, pattern) {
        GameData.registerBoss(id, {
            hp, radius, score,
            collision: {
                layer: GameData.Types.LAYER_BOSS,
                mask: [GameData.Types.LAYER_PLAYER, GameData.Types.LAYER_P_BULLET],
                shape: 'circle', size: radius
            },
            ai(boss, ctx) {
                const t = boss.age - 78;
                if (t <= 0) {
                    boss.local.y = 154 - 224 * (t / 78) ** 2;
                    return;
                }
                const x = boss.local.x = 300 + range * Math.sin(t / period);
                const y = boss.local.y = 154 + 24 * Math.sin(t / 58);
                const p = ctx.getPlayerPosition();
                const aim = Math.atan2(p.y - y, p.x - x);
                function fan(count, center, step, speed, id = 'red_orb') {
                    for (let i = 0; i < count; i++) {
                        const a = center + (i - (count - 1) / 2) * step;
                        ctx.spawnBullet(id, x, y, { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed });
                    }
                }
                pattern(boss, t, boss.hp <= hp / 2, fan, aim, ctx);
            }
        });
    }

    register('ancient_dragon', 420, 52, 100000, 128, 105, (boss, t, fast, fan, aim) => {
        if (t % 76 === 1) fan(fast ? 9 : 5, aim, .18, fast ? 3.8 : 3.2);
        if (t % 152 === 38) fan(8, Math.PI / 2, .28, 2.4, 'blue_orb');
    });
    register('mothership', 520, 62, 200000, 162, 89, (boss, t, fast, fan, aim, ctx) => {
        const phase = t % 168;
        if (phase === 1) boss.warningX = ctx.getPlayerPosition().x;
        if (phase >= 48 && phase < 84 && phase % 4 === 0) {
            for (const dx of [-24, -12, 0, 12, 24]) {
                ctx.spawnBullet('red_orb', boss.warningX + dx, 0, { vx: 0, vy: 8 });
            }
        }
        if (phase === 84) boss.warningX = null;
        if (t % 54 === 0) fan(fast ? 7 : 3, aim, .22, 4.5, 'blue_orb');
    });
    register('scarlet_devil', 600, 48, 50000, 118, 103, (boss, t, fast, fan, aim) => {
        if (t % 15 === 1) {
            const n = fast ? 14 : 10;
            fan(n, t / 90, 2 * Math.PI / n, fast ? 3.2 : 2.75);
        }
        if (t % 95 === 20) fan(5, aim, .13, 4.25, 'blue_orb');
    });
})();
