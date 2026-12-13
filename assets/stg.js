// Snapshot the game once. Moving the slider never runs a second animation clock.
(() => {
    const $ = id => document.getElementById(id);
    const T = GameData.Types;
    GameData.registerPack('experiment', { Stages: [{ duration: Infinity }] });
    startGame('experiment');
    INPUT.x = 1;
    INPUT.shot = true;
    const trace = [];
    for (let i = 1; i <= 12; i++) {
        updateGame();
        const shots = ENTITIES.filter(e => e.type === T.P_BULLET);
        trace.push({
            x: PLAYER.world.x, age: PLAYER.age,
            shots: shots.map(e => ({x: e.world.x, y: e.world.y, fired: i-e.age+1}))
        });
    }

    // The earlier revision incremented age twice and fired from the previous world position.
    function previous(n) {
        const shots = [];
        for (let i = 1; i <= n; i++) {
            if ((i-1)*2 % 4 === 0) shots.push({x: 300+5*(i-1), y: 690-15*(n-i+1), fired: i});
        }
        return {x: 300+5*n, age: 2*n, shots};
    }

    function plot(id, run, n, color) {
        const c = $(id).getContext('2d');
        const x = v => 34+(v-300)*3.2;
        const y = v => 344+(v-700)*1.55;
        c.fillStyle = '#0b1830';
        c.fillRect(0,0,260,440);
        c.fillStyle = '#253751';
        for (let i=0; i<=12; i++) c.fillRect(x(300+i*5),22,1,360);
        for (let i=0; i<10; i++) c.fillRect(20,y(700-i*20),220,1);
        c.fillStyle = color;
        for (const shot of run.shots) c.fillRect(x(shot.x)-4,y(shot.y)-10,8,20);
        const px = x(run.x);
        c.beginPath();
        c.moveTo(px,327);
        c.lineTo(px-16,360);
        c.lineTo(px,354);
        c.lineTo(px+16,360);
        c.closePath();
        c.fillStyle = '#fff';
        c.fill();
        for (let i=1; i<=12; i++) {
            c.fillStyle = run.shots.some(s=>s.fired===i) ? color : i<=n ? '#5d7490' : '#263752';
            c.fillRect(12+18*i,396,14,20);
        }
        c.fillStyle = '#fff';
        c.fillRect(12+18*n,421,14,3);
    }

    function render() {
        const n = Number($('tick').value);
        const old = previous(n), current = trace[n-1];
        plot('previous',old,n,'#ffb379');
        plot('current',current,n,'#76ffe0');
        $('tick-number').textContent = n;
        $('prev').disabled = n === 1;
        $('next').disabled = n === trace.length;
        const count = run => run.shots.length + '発　年齢 ' + run.age;
        $('old-count').textContent = count(old);
        $('new-count').textContent = count(current);
        const positions = run => run.shots.map(s=>s.x).join('、');
        $('report').textContent = '自機の横位置 ' + current.x + '　／　弾の横位置\n旧版　' +
            positions(old) + '\n公開版　' + positions(current);
    }
    $('tick').oninput = render;
    $('prev').onclick = () => { $('tick').stepDown(); render(); };
    $('next').onclick = () => { $('tick').stepUp(); render(); };
    $('first').onclick = () => { $('tick').value = 1; render(); };
    render();

    // Drive real collision steps in a small empty encounter and crop the game view.
    const field = document.createElement('canvas');
    field.width = 600;
    field.height = 800;
    const view = createRenderer(field);
    const lane = $('lane').getContext('2d');
    const phases = ['発射前','1発目が命中','2発目で撃破','P を回収'];
    const steps = ['1発目を当てる','2発目を当てる','P を取る','回収完了'];
    const reason = [
        '敵の耐久値は4です。まず1発だけ当てます。',
        '弾が消え、敵の耐久値が2に減りました。まだ得点は入りません。',
        '敵が消えて150点。Pはまだ画面内に残っています。',
        'Pが消えて1,000点を加算。強化が1段階上がり、残機は3のままです。'
    ];
    let phase, enemy;
    function display() {
        view.play({slug:'fantasy'});
        lane.drawImage(field,182,480,236,306,0,0,236,306);
        $('contact').textContent = steps[phase];
        $('contact').disabled = phase===3;
        $('phase').textContent = phases[phase];
        $('reason').textContent = reason[phase];
        $('reading').textContent = '耐久値　' + enemy.hp + '\n得点　' + GAME_STATS.score +
            '\n強化　' + GAME_STATS.power + '\n残機　' + GAME_STATS.lives;
    }
    function reset() {
        startGame('experiment');
        PLAYER.grace = 0;
        enemy = GAME_CONTEXT.spawnEnemy('fighter',300,524);
        phase = 0;
        display();
    }
    $('contact').onclick = () => {
        phase++;
        const hp = enemy.hp;
        INPUT.shot = phase < 3;
        for (let t=0; t<100; t++) {
            updateGame();
            INPUT.shot = false;
            if (phase < 3 ? enemy.hp < hp : GAME_STATS.power > 0) break;
        }
        display();
    };
    $('reset-hit').onclick = reset;
    reset();
})();
