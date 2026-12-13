GameData.registerPack('Sci-Fi', {
    title: '星間回廊', level: '中級', slug: 'scifi', accent: '#91ccff',
    hint: '光る両端の壁に注意。母艦が赤い帯で予告した列から、横に逃げよう。',
    Stages: [
        {
            title: '高速輸送路', duration: 540,
            Terrain: { Walls: ['left', 'right'].map(side => ({ side, amp: 42, freq: .09, offset: 26 })) },
            update(t, ctx) {
                if (t % 60 !== 1) return;
                const x = 300 + Math.sin((t - 1) / 80) * 115;
                for (const dx of [0, -90, 90]) ctx.spawnEnemy('fighter', x + dx, (t === 1 ? 94 : -16) - Math.abs(dx) / 2);
            }
        },
        {
            title: '軌道防衛線', duration: 600,
            update(t, ctx) {
                if (t % 210 === 1) for (const x of [162, 438]) ctx.spawnEnemy('turret', x, -18);
                if (t % 70 === 36) for (const x of [78, 250, 350, 522]) ctx.spawnEnemy('fighter', x, -18);
            }
        },
        {
            title: '軌道母艦 ノクス', boss: true, duration: Infinity,
            onStart: ctx => ctx.spawnBoss('mothership', 300, -70)
        }
    ]
});
