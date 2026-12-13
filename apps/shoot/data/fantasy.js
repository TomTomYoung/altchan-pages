GameData.registerPack('Fantasy', {
    title: '雲海の竜', level: '初級', slug: 'fantasy', accent: '#80ffe2',
    hint: '青い P を集めて強化。竜が吐く扇状の弾は、隙間を低速ですり抜けよう。',
    Stages: [
        {
            title: '雲上の群島', duration: 600,
            Terrain: { Walls: ['left', 'right'].map(side => ({ side, amp: 18, freq: .12, offset: 16 })) },
            update(t, ctx) {
                if (t % 100 !== 1) return;
                const index = Math.floor(t / 100);
                const x = [300, 200, 400, 300, 170, 430][index];
                for (const dx of [0, -94, 94]) {
                    const mage = ctx.spawnEnemy('mage', x + dx, (index ? -20 : 96) - Math.abs(dx) / 2);
                    mage.scout = true;
                }
            }
        },
        {
            title: '双翼の谷', duration: 540,
            update(t, ctx) {
                if (t % 180 === 1) {
                    ctx.spawnEnemy('butterfly', 300, -20);
                    for (const x of [140, 460]) ctx.spawnEnemy('mage', x, -30);
                }
                if (t === 90 || t === 300) ctx.spawnEnemy('dragon_hatchling', t === 90 ? 215 : 385, -24);
            }
        },
        {
            title: '天翔竜 アルカ', boss: true, duration: Infinity,
            onStart: ctx => ctx.spawnBoss('ancient_dragon', 300, -70)
        }
    ]
});
