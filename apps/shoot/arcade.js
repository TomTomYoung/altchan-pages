(() => {
    const $ = id => document.getElementById(id);
    const view = createRenderer($('field'));
    const routes = ['Fantasy', 'Sci-Fi', 'Bullet Hell', 'Collision Lab'];
    const requested = new URLSearchParams(location.search).get('route');
    let selected = routes.find(name => GameData.Packs[name].slug === requested) || routes[0];
    let pack, auto = true, clock = 0, displayed = STATE.TITLE;
    let drag, slow, audio, enabled = false;
    const keys = new Set();
    const records = new Map();
    const number = n => String(n).padStart(8, '0');
    function label(id, value) {
        if ($(id).textContent !== String(value)) $(id).textContent = value;
    }

    $('sound').onclick = () => {
        try {
            audio ??= new AudioContext();
            audio.resume();
            enabled = !enabled;
            $('sound').setAttribute('aria-pressed', enabled);
            label('sound', enabled ? '効果音 ON' : '効果音 OFF');
            effects('pickup');
        } catch {
            enabled = false;
            label('sound', '効果音 非対応');
        }
    };
    effects = event => {
        if (!enabled) return;
        const [from, to, duration] = {
            shot: [520, 190, .045], pickup: [660, 1320, .13], hit: [162, 54, .3],
            break: [214, 62, .12], pulse: [86, 740, .32], clear: [440, 1760, .6], lost: [260, 64, .7]
        }[event];
        const tone = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
        tone.type = 'triangle';
        tone.frequency.setValueAtTime(from, t);
        tone.frequency.exponentialRampToValueAtTime(to, t + duration);
        gain.gain.setValueAtTime(event === 'shot' ? .04 : .15, t);
        gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
        tone.connect(gain).connect(audio.destination);
        tone.start();
        tone.stop(t + duration);
    };

    function readBest() {
        const key = 'stg.v3.' + pack.slug;
        if (!records.has(key)) {
            let value = 0;
            try { value = Number(localStorage.getItem(key)); } catch {}
            records.set(key, Number.isSafeInteger(value) && value > 0 ? value : 0);
        }
        return records.get(key);
    }

    function saveBest() {
        if (GAME_STATS.hiscore <= readBest()) return;
        const key = 'stg.v3.' + pack.slug;
        records.set(key, GAME_STATS.hiscore);
        try { localStorage.setItem(key, GAME_STATS.hiscore); } catch {}
        label('best', number(GAME_STATS.hiscore));
    }

    routes.forEach((key, i) => {
        const data = GameData.Packs[key];
        const button = document.createElement('button');
        const subtitle = document.createElement('small');
        subtitle.textContent = '0' + (i+1) + '　' + data.level;
        button.append(subtitle, data.title);
        button.style.setProperty('--tint', data.accent);
        button.onclick = () => choose(key);
        $('routes').append(button);
    });

    function choose(name) {
        selected = name;
        pack = GameData.Packs[name];
        document.documentElement.style.setProperty('--accent', pack.accent);
        Array.from($('routes').children).forEach((button, i) =>
            button.setAttribute('aria-pressed', routes[i] === name));
        label('sector', 'ROUTE 0' + (routes.indexOf(name) + 1) + '  /  ' + pack.slug.toUpperCase());
        label('hint', pack.hint);
        label('wave', pack.lab ? 'SURVIVAL　／　4 WAVES' : 'BOSS　／　' + pack.Stages.at(-1).title);
        label('best', number(readBest()));
    }

    function clearControls() {
        resetInput();
        keys.clear();
        drag = slow = null;
        $('slow').setAttribute('aria-pressed', false);
        $('fire').setAttribute('aria-pressed', false);
        clock = 0;
    }

    function showState() {
        displayed = CURRENT_STATE;
        const home = displayed === STATE.TITLE;
        const paused = displayed === STATE.PAUSED;
        const overlay = !home && displayed !== STATE.PLAY;
        clearControls();
        $('cabinet').classList.toggle('title', home);
        for (const id of ['poster','routes','start','auto']) $(id).hidden = !home;
        for (const el of document.querySelectorAll('.hud, .controls')) el.hidden = home;
        label('heading', home ? '航路を選ぶ' : pack.title);
        $('dialog').hidden = !overlay;
        for (const id of ['pause','slow','bomb','fire']) $(id).disabled = overlay;
        if (home) {
            label('message', '');
            label('combo', '');
            choose(selected);
        } else if (overlay) {
            saveBest();
            label('route-name', pack.title + '　／　' + resolveScript(STAGE.waveId).title);
            label('result', paused ? '一時停止' : displayed === STATE.CLEAR ? '航路クリア' : 'ゲームオーバー');
            label('summary', '得点　' + number(GAME_STATS.score) + '\n撃破 ' + GAME_STATS.kills +
                '　最大連続 ' + GAME_STATS.bestChain + '\n自己ベスト　' + number(readBest()));
            label('next', paused ? '再開する' : 'もう一度');
            $('next').focus({ preventScroll: true });
        }
        if (!home) draw();
    }

    function start() {
        startGame(selected, readBest());
        showState();
        window.scrollTo(0, 0);
    }
    function pause(paused) {
        if (CURRENT_STATE !== (paused ? STATE.PLAY : STATE.PAUSED)) return;
        pauseGame(paused);
        showState();
    }
    $('start').onclick = start;
    $('auto').onclick = () => {
        auto = !auto;
        label('auto', auto ? '自動射撃 ON' : '自動射撃 OFF');
        $('auto').setAttribute('aria-pressed', auto);
    };
    $('next').onclick = () => CURRENT_STATE === STATE.PAUSED ? pause(false) : start();
    $('menu').onclick = () => {
        CURRENT_STATE = STATE.TITLE;
        showState();
        $('start').focus({ preventScroll: true });
    };
    $('pause').onclick = () => pause(true);
    $('bomb').onclick = () => { INPUT.bomb = true; };
    addEventListener('blur', () => pause(true));
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
    addEventListener('pagehide', () => { if (CURRENT_STATE !== STATE.TITLE) saveBest(); });

    const codes = ['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','KeyW','KeyA','KeyS','KeyD',
        'KeyZ','KeyX','ShiftLeft','ShiftRight','KeyP','Escape'];
    addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
        if (CURRENT_STATE === STATE.TITLE) {
            if (e.repeat) return;
            if (/^Digit[1-4]$/.test(e.code)) {
                choose(routes[Number(e.code.slice(-1))-1]);
                start();
            } else if (e.code === 'Enter' && e.target === document.body) start();
            return;
        }
        if (e.code === 'KeyR' && [STATE.GAMEOVER,STATE.CLEAR].includes(CURRENT_STATE)) {
            if (!e.repeat) start();
            return;
        }
        if (!codes.includes(e.code)) return;
        e.preventDefault();
        if (e.repeat) return;
        if (e.code === 'KeyP' || e.code === 'Escape') {
            pause(CURRENT_STATE === STATE.PLAY);
        } else if (CURRENT_STATE === STATE.PLAY) {
            keys.add(e.code);
            if (e.code === 'KeyX') INPUT.bomb = true;
        }
    });
    addEventListener('keyup', e => keys.delete(e.code));

    function hold(id, begin, end) {
        const el = $(id);
        el.addEventListener('pointerdown', e => {
            if (CURRENT_STATE !== STATE.PLAY || e.button !== 0) return;
            el.setPointerCapture(e.pointerId);
            begin(e);
        });
        for (const event of ['pointerup', 'lostpointercapture', 'pointercancel']) el.addEventListener(event, end);
        el.addEventListener('contextmenu', e => e.preventDefault());
    }
    hold('field', e => {
        if (!drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }, e => {
        if (drag?.id === e.pointerId) {
            drag = null;
            INPUT.target = null;
        }
    });
    $('field').addEventListener('pointermove', e => {
        if (drag?.id !== e.pointerId) return;
        const scale = 600 / $('field').getBoundingClientRect().width;
        const p = INPUT.target || PLAYER.local;
        INPUT.target = {
            x: Math.max(12, Math.min(588, p.x + scale * (e.clientX - drag.x))),
            y: Math.max(16, Math.min(782, p.y + scale * (e.clientY - drag.y)))
        };
        drag.x = e.clientX;
        drag.y = e.clientY;
    });
    hold('slow', e => slow = e.pointerId, e => { if (slow === e.pointerId) slow = null; });
    $('fire').onclick = $('auto').onclick;

    function input() {
        const down = (...names) => names.some(name => keys.has(name));
        INPUT.x = down('ArrowRight','KeyD') - down('ArrowLeft','KeyA');
        INPUT.y = down('ArrowDown','KeyS') - down('ArrowUp','KeyW');
        INPUT.slow = slow != null || down('ShiftLeft','ShiftRight');
        INPUT.shot = auto || down('KeyZ');
    }

    function draw() {
        const script = resolveScript(STAGE.waveId);
        view.play(pack);
        label('score', number(GAME_STATS.score));
        label('life', GAME_STATS.lives);
        label('power', GAME_STATS.power + '/3');
        label('stage-label', script.boss ? 'BOSS' : 'WAVE');
        label('stage', (STAGE.waveId+1) + '/' + STAGE.scripts.length);
        label('stock', GAME_STATS.bombs);
        label('fire', auto ? '連射 ON' : '連射 OFF');
        label('message', STATUS);
        label('wave', (script.boss ? 'BOSS' : 'WAVE ' + (STAGE.waveId+1)) + '　／　' + script.title);
        label('combo', GAME_STATS.chain > 1 ? GAME_STATS.chain + ' 連続 ×' + multiplier() : '');
        $('slow').setAttribute('aria-pressed', INPUT.slow);
        $('fire').setAttribute('aria-pressed', auto);
    }

    const still = matchMedia('(prefers-reduced-motion: reduce)');
    function frame(now) {
        if (displayed !== CURRENT_STATE) showState();
        if (CURRENT_STATE === STATE.TITLE) {
            view.cover(pack, still.matches ? 0 : now / STEP_MS);
        } else if (CURRENT_STATE === STATE.PLAY) {
            input();
            advanceClock(clock ? now-clock : 0);
            if (displayed !== CURRENT_STATE) showState();
            else draw();
        }
        clock = now;
        requestAnimationFrame(frame);
    }
    choose(selected);
    requestAnimationFrame(frame);
})();
