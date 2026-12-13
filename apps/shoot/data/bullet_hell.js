GameData.registerPack('Bullet Hell', {
    title: '紅の星環', level: '上級', slug: 'scarlet', accent: '#ffabc6',
    hint: '自機の中心の白い点を守ろう。渦の流れに沿って小さく動き、ボムで切り抜けよう。',
    Stages: [
        {
            title: '星屑の花園', duration: 600,
            update(t, ctx) {
                if (t % 90 === 1) {
                    for (const x of [130, 300, 470]) ctx.spawnEnemy('fairy', x, t === 1 ? 78 : -18);
                }
            }
        },
        {
            title: '夜光蝶の群れ', duration: 600,
            update(t, ctx) {
                if (t % 180 === 1) for (const x of [165, 435]) ctx.spawnEnemy('butterfly', x, -16);
                if (t % 80 === 41) ctx.spawnEnemy('fairy', 230 + 150 * Math.sin(t / 90), -16);
            }
        },
        {
            title: '紅星核 ロゼット', boss: true, duration: Infinity,
            onStart: ctx => ctx.spawnBoss('scarlet_devil', 300, -70)
        }
    ]
});
