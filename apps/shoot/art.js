// All artwork is drawn in the game's 600 × 800 coordinate system.
// Scenery is generated once per route and never consumes the simulation RNG.
function createRenderer(canvas) {
    const c = canvas.getContext('2d', { alpha: false });
    const tau = Math.PI * 2;
    let seed = 654;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const stars = Array.from({ length: 182 }, () => [random() * 600, random() * 800, random() * 1.6 + .4]);
    const sky = document.createElement('canvas');
    sky.width = 600;
    sky.height = 800;
    const bg = sky.getContext('2d');
    let lastSky;
    const palettes = {
        fantasy: ['#050f27', '#176387', '#6ceddb', '#266da0', '#071634'],
        scifi: ['#090929', '#382978', '#c6e9ff', '#4552b7', '#120f36'],
        scarlet: ['#1b0925', '#932052', '#ffc087', '#bb3866', '#290e39'],
        lab: ['#081727', '#295160', '#ffeb9c', '#b36e4a', '#241c31']
    };
    function disk(x, y, r, fill, ctx = c) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, tau);
        ctx.fillStyle = fill;
        ctx.fill();
    }
    function line(x, y, radius, color, width, start = 0, end = tau) {
        c.beginPath();
        c.arc(x, y, radius, start, end);
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke();
    }
    function poly(fill, ...points) {
        c.fillStyle = fill;
        c.beginPath();
        for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i+1]);
        c.closePath();
        c.fill();
    }
    function glow(ctx, x, y, r, color) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color);
        g.addColorStop(1, color.slice(0, 7) + '00');
        disk(x, y, r, g, ctx);
    }
    function backdrop(slug, poster) {
        const [dark, fog, rim, light, shadow] = palettes[slug];
        bg.fillStyle = dark;
        bg.fillRect(0, 0, 600, 800);
        seed = 411;
        glow(bg, 370, 365, 470, fog);
        for (let i = 0; i < 85; i++) {
            const x = random() * 600;
            glow(bg, x, 525 - x * .7 + random() * 175, 25 + random() * 100, (i % 2 ? light : rim) + '17');
        }
        for (let i = 0; i < 1250; i++) {
            const x = random() * 600;
            disk(x, random() * 800, random() * 1.25, '#deffff80', bg);
        }
        bg.save();
        bg.translate(poster ? 405 : 428, poster ? 350 : 183);
        bg.rotate(-.36);
        if (!poster) bg.scale(.72, .72);
        glow(bg, 0, 0, 275, rim + 'cd');
        function rings(a, b) {
            for (let i = 0; i < 44; i++) {
                const r = 205 + i * 2 + (i > 29 ? 14 : 0);
                bg.beginPath();
                bg.ellipse(0, 0, r, .205 * r, 0, a, b);
                bg.strokeStyle = i === 0 || i === 43 ? '#fff5d9' : i % 4 ? rim + '76' : light + 'b0';
                bg.lineWidth = i % 8 === 0 ? 2.8 : .9;
                bg.stroke();
            }
        }
        rings(Math.PI, tau);
        const planet = bg.createRadialGradient(66, 78, 12, 18, 25, 175);
        for (const [p, color] of [[0,dark],[.58,shadow],[.79,light],[.91,rim],[.95,'#f4ffff'],[1,light]]) {
            planet.addColorStop(p, color);
        }
        disk(0, 0, 152, planet, bg);
        bg.save();
        bg.clip();
        for (let i = 0; i < 150; i++) {
            bg.fillStyle = i % 3 ? light + '26' : shadow + '35';
            bg.fillRect(random() * 390 - 280, random() * 300 - 150, 170, 1 + random() * 7);
        }
        bg.restore();
        rings(0, Math.PI);
        bg.restore();
        glow(bg, 277, poster ? 276 : 174, 95, '#ffffff4a');
        if (!poster) {
            bg.fillStyle = '#060d21a6';
            bg.fillRect(0, 0, 600, 800);
        }
        if (slug === 'lab' || slug === 'scifi') {
            bg.fillStyle = rim + '16';
            for (let i = 0; i < 800; i += 50) {
                bg.fillRect(i, 0, 1, 800);
                bg.fillRect(0, i, 600, 1);
            }
        }
    }
    function scene(pack, tick, poster) {
        const key = pack.slug + poster;
        if (lastSky !== key) {
            backdrop(pack.slug, poster);
            lastSky = key;
        }
        c.drawImage(sky, 0, 0);
        c.fillStyle = '#dfffff99';
        for (const [x, y, s] of stars) {
            const py = (y + tick * s * .72) % 800;
            c.fillRect(x, py, s, s * 1.45);
            if (s > 1.92) {
                c.fillRect(x - 4, py, 10, 1);
                c.fillRect(x, py - 6, 1, 14);
            }
        }
    }
    function ship(tick, accent) {
        for (const side of [-1, 1]) {
            c.save();
            c.scale(side, 1);
            const fire = 34 + Math.sin(tick * .48) * 4;
            poly('#317dfc86', 5, 7, 8, fire + 13, 12, 7);
            poly(accent, 5, 7, 8, fire, 11, 7);
            poly('#ffffff', 7, 8, 8, fire - 9, 10, 8);
            poly('#153055', 0,-27, 10,-1, 19,7, 24,-2, 24,18, 9,12, 0,18);
            poly('#4896cb', 0,-22, 9,0, 22,15, 7,10, 0,14);
            poly('#f0ffff', 0,-27, 6,-6, 24,14, 7,6, 0,13);
            poly('#bdd8f3', 0,-15, 6,-4, 2,7, 0,10);
            poly('#1f4276', 0,-12, 4,1, 0,6);
            poly('#ff9854', 3,-2, 12,7, 5,4);
            poly(accent, 21,8, 24,-3, 24,14);
            poly('#4deafa', 0,-9, 2,-3, 0,0);
            c.restore();
        }
    }
    function cover(pack, t) {
        scene(pack, t * .22, true);
        c.save();
        c.translate(252, 495 + 6 * Math.sin(t / 56));
        c.rotate(.52);
        c.scale(4.55, 4.55);
        for (const x of [-8, 8]) {
            poly('#97deff38', x - 2, 8, x - 5, 100, x + 6, 100, x + 2, 8);
            poly('#d0fdffa3', x, 21, x + 1, 21, x, 100);
        }
        glow(c, 0, 21, 42, '#50deff99');
        ship(t / 4, pack.accent);
        c.restore();
        for (let i = 0; i < 12; i++) {
            const x = (i * 245) % 700;
            const y = 766 - (i * 139 + t * .65) % 840;
            poly('#ddffff85', x, y, x+1, y, x-43, y+75);
        }
    }
    function opponent(e) {
        const r = e.radius;
        const boss = e.type === GameData.Types.BOSS;
        const wings = ['butterfly','dragon_hatchling','ancient_dragon','fairy'].includes(e.kind);
        const core = e.kind === 'scarlet_devil' || e.kind === 'mage';
        const paint = e.flash ? '#ffffff' : wings ? '#ff9361' : core ? '#ff668a' : '#c7b3ff';
        c.save();
        c.scale(r / 20, r / 20);
        if (e.kind === 'ancient_dragon') {
            for (const side of [-1,1]) {
                c.save();
                c.scale(side, 1);
                c.save();
                c.rotate(.12 * Math.sin(e.age / 14));
                poly('#86254a', 6,0, 27,-20, 47,-24, 39,-9, 38,2, 30,0, 23,9, 20,5, 11,12);
                poly(paint, 4,1, 26,-22, 47,-24, 29,-17, 38,2, 26,-11, 23,9, 21,-7);
                poly('#ffd296', 5,0, 26,-22, 47,-24, 28,-19);
                c.restore();
                poly(paint, 1,-6, 15,-19, 9,0, 16,3, 8,7, 5,17, 0,20);
                poly('#ffe8aa', 7,-11, 15,-19, 10,-7, 6,-3);
                poly('#771431', 0,-14, 5,-6, 2,3, 0,8);
                poly('#471035', 11,0, 3,3, 2,8);
                poly('#fff8ac', 8,2, 4,4, 3,6);
                poly('#8b2746', 6,9, 4,14, 0,16, 0,13);
                poly('#fff4be', 6,9, 5,15, 3,12);
                c.restore();
            }
            disk(0,-4,2.5,'#fff3aa');
        } else if (core) {
            c.rotate(e.age * .014);
            for (let i = 0; i < 8; i++) {
                c.rotate(tau/8);
                poly(paint, -6,-8, 0,-29, 6,-8);
                poly('#9d195d', -4,-14, 0,-22, 0,-8);
            }
        } else if (e.kind === 'collision_crate') {
            c.fillStyle = '#f4b24d';
            c.fillRect(-23,-15,46,30);
            c.fillStyle = '#532741';
            c.fillRect(-20,-12,40,24);
        } else {
            for (let side of [-1,1]) {
                c.save();
                c.scale(side, 1);
                if (wings) {
                    c.rotate(Math.sin(e.age * .095) * .18);
                    poly(paint, 4,-7, 39,-23, 29,-3, 12,7, 22,9, 14,22, 3,7);
                    poly('#b53963', 5,4, 30,-15, 20,0, 15,3);
                    poly('#ffed9d', 2,-3, 39,-23, 27,-12);
                } else {
                    poly(paint, 0,-17, 23,-13, 31,12, 12,4, 0,22);
                    poly('#68358b', 4,-13, 19,-8, 23,4, 9,0);
                    poly('#ff6b85', 14,-9, 19,-8, 20,7);
                }
                c.restore();
            }
        }
        if (e.kind !== 'ancient_dragon') {
            disk(0,0,14,paint);
            disk(0,0,11,'#411646');
            disk(0,1,6,'#ff4564');
            disk(0,2,3,'#fff7bb');
        }
        if (boss) {
            c.rotate(-e.age * .015);
            for (let i = 0; i < 4; i++) line(0,0,19,'#ffdfae',.9,i*1.57,i*1.57+.93);
        }
        if (e.kind === 'shield_drone') line(0,0,26,'#6be4ff',4,Math.PI/8,7*Math.PI/8);
        c.restore();
        if (!boss && e.hp < e.maxHp) {
            c.fillStyle = '#ffed92';
            c.fillRect(-r, -r-9, r*2*e.hp/e.maxHp, 3);
        }
    }
    function sprite(e, t) {
        const T = GameData.Types;
        c.save();
        c.translate(e.world.x, e.world.y);
        if (e.type === T.PLAYER) {
            if (e.grace) line(0,0,34 + Math.sin(t * .15) * 2,'#86fff1b0',3);
            ship(t, '#65ffe5');
            if (INPUT.slow) line(0,0,10,'#9afff1',2);
        } else if (e.type === T.ITEM) {
            const color = e.itemType === 'bomb' ? '#ffcb60' : '#73f5ff';
            disk(0,0,17,'#102343');
            line(0,0,16,color,3);
            c.fillStyle = color;
            c.font = 'bold 22px monospace';
            c.textAlign = 'center';
            c.fillText(e.itemType === 'bomb' ? 'B' : 'P',0,8);
        } else if (e.type === T.E_BULLET) {
            const r = e.radius || 4;
            const gold = e.color === '#00f' || e.homing || e.color === '#0ff';
            disk(0,0,r+4,gold ? '#ffbd4c44' : '#ff3f6744');
            disk(0,0,r+1.5,gold ? '#ff9426' : '#fa2667');
            disk(0,0,Math.max(2,r-1),gold ? '#ffff87' : '#fff6d2');
        } else if (e.type === T.P_BULLET) {
            const [w,h] = e.collision.size;
            c.fillStyle = '#24eaff66';
            c.fillRect(-w/2-3,-h/2-2,w+6,h+6);
            c.fillStyle = '#baffff';
            c.fillRect(-w/2,-h/2,w,h);
        } else opponent(e);
        c.restore();
    }
    function play(pack) {
        const T = GameData.Types;
        scene(pack, elapsedTicks, false);
        for (const wall of getTerrainConfig().Walls || []) {
            for (let y = 0; y < 800; y += 10) {
                const w = wallWidth(wall,y);
                const left = wall.side === 'left';
                c.fillStyle = '#385177';
                c.fillRect(left ? 0 : 600-w,y,w,10);
                c.fillStyle = '#ffb769';
                c.fillRect(left ? w-3 : 600-w,y,3,10);
            }
        }
        const boss = ENTITIES.find(e => e.type === T.BOSS);
        if (boss?.warningX != null) {
            c.fillStyle = '#ff336844';
            c.fillRect(boss.warningX-32,0,64,800);
            c.fillStyle = '#ff7495';
            for (const dx of [-32,32]) c.fillRect(boss.warningX+dx,0,2,800);
        }
        for (const p of PARTICLES) {
            c.fillStyle = p.color;
            c.fillRect(p.x,p.y,1+p.life*.18,1+p.life*.18);
        }
        for (const type of [T.P_BULLET,T.ENEMY,T.BOSS,T.ITEM,T.PLAYER,T.E_BULLET]) {
            for (const e of ENTITIES) if (e.type === type) sprite(e, elapsedTicks);
        }
        if (PLAYER.active) {
            const {x,y} = PLAYER.world;
            disk(x,y,6,'#091436');
            disk(x,y,4,'#fff');
            if (pulseTicks) line(x,y,(19-pulseTicks)*54,'#98ffff99',5);
        }
        if (boss) {
            c.fillStyle = '#381328';
            c.fillRect(20,15,560,10);
            c.fillStyle = '#ff839e';
            c.fillRect(20,15,560*boss.hp/boss.maxHp,10);
        }
    }
    return { cover, play };
}
