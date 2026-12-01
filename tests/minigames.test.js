import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadScript } from './helpers.js';

function setupHaircutMinigameContext() {
    const moves = [];
    const lines = [];
    const lineDashes = [];
    const strokeStyles = [];
    const listeners = {};
    let currentStrokeStyle = '';

    const ctx = {
        lineWidth: 0,
        lineCap: '',
        get strokeStyle() {
            return currentStrokeStyle;
        },
        set strokeStyle(val) {
            currentStrokeStyle = val;
            strokeStyles.push(val);
        },
        clearRect() {},
        beginPath() {},
        moveTo(x, y) {
            moves.push({ x, y });
        },
        lineTo(x, y) {
            lines.push({ x, y, strokeStyle: currentStrokeStyle, lineWidth: ctx.lineWidth });
        },
        stroke() {},
        save() {},
        restore() {},
        setLineDash(dash) {
            lineDashes.push({ dash, moveIdx: moves.length, lineIdx: lines.length });
        }
    };

    const canvas = {
        width: 300,
        height: 220,
        getContext: () => ctx,
        getBoundingClientRect: () => ({ left: 0, top: 0 }),
        addEventListener: (event, fn) => {
            listeners[event] = fn;
        },
        removeEventListener: (event, fn) => {
            if (listeners[event] === fn) delete listeners[event];
        }
    };

    const elements = new Map([['haircut-canvas', canvas]]);
    const getEl = (id) => {
        if (!elements.has(id)) {
            elements.set(id, { id, innerText: '', innerHTML: '', style: {} });
        }
        return elements.get(id);
    };

    const minigamesCtx = loadScript(path.resolve('scripts/minigames.js'), {
        document: { getElementById: getEl }
    });

    return { minigamesCtx, moves, lines, lineDashes, strokeStyles, listeners };
}

describe('Minigame de Corte de Cabelo', () => {
    test('desenha linha tracejada horizontal em y crescente para curto (65) < medio (115) < longo (170)', () => {
        const yByStyle = {};

        for (const style of ['curto', 'medio', 'longo']) {
            const { minigamesCtx, moves, lines, lineDashes } = setupHaircutMinigameContext();
            minigamesCtx.minigame.openHaircutGame(style, 'castanho', () => {});

            assert.equal(lineDashes.length, 1);
            assert.deepEqual(Array.from(lineDashes[0].dash), [8, 6]);
            const start = moves[lineDashes[0].moveIdx];
            const end = lines[lineDashes[0].lineIdx];
            assert.equal(start.x, 0);
            assert.equal(end.x, 300);
            assert.equal(start.y, end.y);
            yByStyle[style] = start.y;
        }

        assert.equal(yByStyle.curto, 65);
        assert.equal(yByStyle.medio, 115);
        assert.equal(yByStyle.longo, 170);
        assert.ok(yByStyle.curto < yByStyle.medio && yByStyle.medio < yByStyle.longo);
    });

    test('usa strokeStyle correspondente ao hairColor do personagem', () => {
        const blonde = setupHaircutMinigameContext();
        blonde.minigamesCtx.minigame.openHaircutGame('medio', 'loiro', () => {});
        assert.ok(blonde.strokeStyles.includes('#e6c24a'));

        const red = setupHaircutMinigameContext();
        red.minigamesCtx.minigame.openHaircutGame('medio', 'ruivo', () => {});
        assert.ok(red.strokeStyles.includes('#c04d26'));
    });

    test('desenha fios ondulados para cacheado e fios lisos para curto/longo', () => {
        const curly = setupHaircutMinigameContext();
        curly.minigamesCtx.minigame.openHaircutGame('cacheado', 'castanho', () => {});
        const curlyHairLines = curly.lines.filter(l => l.strokeStyle !== '#f1c40f');
        assert.ok(curlyHairLines.length > 40);
        assert.ok(new Set(curlyHairLines.map(l => l.x)).size > 40);
        assert.ok(curlyHairLines.every(l => l.lineWidth === 1.2 && l.lineWidth < 2));

        for (const style of ['curto', 'longo']) {
            const straight = setupHaircutMinigameContext();
            straight.minigamesCtx.minigame.openHaircutGame(style, 'castanho', () => {});
            const straightHairLines = straight.lines.filter(l => l.strokeStyle !== '#f1c40f');
            assert.equal(straightHairLines.length, 320);
            assert.ok(straightHairLines.every(l => l.lineWidth === 1.2 && l.lineWidth < 2));
        }
    });

    test('fios pendem de cima para baixo e seguem a física na direção do corte (direita e esquerda)', () => {
        const noop = () => {};

        const right = setupHaircutMinigameContext();
        right.minigamesCtx.minigame.openHaircutGame('medio', 'castanho', noop);

        const initialHairMoves = right.moves.slice(0, -1);
        const initialHairLines = right.lines.filter(l => l.strokeStyle !== '#f1c40f');
        assert.ok(initialHairMoves.length > 100);
        assert.equal(initialHairMoves.length, 160);
        assert.ok(initialHairMoves.every(m => m.y === 0));
        assert.ok(initialHairLines.every(l => l.lineWidth === 1.2 && l.lineWidth < 2));
        for (let i = 0; i < initialHairMoves.length; i++) {
            const tip = initialHairLines[i * 2 + 1];
            assert.equal(tip.y, 220);
            assert.ok(tip.y > initialHairMoves[i].y);
        }

        right.listeners.mousedown({ clientX: 120, clientY: 50, preventDefault: noop });
        const rightPrevMoves = right.moves.length;
        const rightPrevLines = right.lines.length;
        right.listeners.mousemove({ clientX: 150, clientY: 50, preventDefault: noop });

        const rightFrameMoves = right.moves.slice(rightPrevMoves, -1);
        const rightFrameLines = right.lines.slice(rightPrevLines).filter(l => l.strokeStyle !== '#f1c40f');
        const rightMovedTips = rightFrameMoves
            .map((root, i) => ({ root, tip: rightFrameLines[i * 2 + 1] }))
            .filter(({ root, tip }) => tip.x !== root.x);
        assert.ok(rightMovedTips.length > 0);
        assert.ok(rightMovedTips.every(({ root, tip }) => root.y === 0 && tip.y > root.y && tip.x > root.x));

        const left = setupHaircutMinigameContext();
        left.minigamesCtx.minigame.openHaircutGame('medio', 'castanho', noop);
        left.listeners.mousedown({ clientX: 150, clientY: 50, preventDefault: noop });
        const leftPrevMoves = left.moves.length;
        const leftPrevLines = left.lines.length;
        left.listeners.mousemove({ clientX: 120, clientY: 50, preventDefault: noop });

        const leftFrameMoves = left.moves.slice(leftPrevMoves, -1);
        const leftFrameLines = left.lines.slice(leftPrevLines).filter(l => l.strokeStyle !== '#f1c40f');
        const leftMovedTips = leftFrameMoves
            .map((root, i) => ({ root, tip: leftFrameLines[i * 2 + 1] }))
            .filter(({ root, tip }) => tip.x !== root.x);
        assert.ok(leftMovedTips.length > 0);
        assert.ok(leftMovedTips.every(({ root, tip }) => root.y === 0 && tip.y > root.y && tip.x < root.x));
    });

    test('arraste horizontal ao longo de cutY conclui minigame via finishTask(true) e botão aciona callback (true, false)', () => {
        const { minigamesCtx, listeners } = setupHaircutMinigameContext();
        const finishCalls = [];
        const originalFinishTask = minigamesCtx.minigame.finishTask.bind(minigamesCtx.minigame);
        minigamesCtx.minigame.finishTask = (success, message) => {
            finishCalls.push({ success, message });
            return originalFinishTask(success, message);
        };

        const callbackCalls = [];
        minigamesCtx.minigame.openHaircutGame('medio', 'loiro', (success, canceled) => {
            callbackCalls.push({ success, canceled });
        });

        const cutY = 115;
        const noop = () => {};
        listeners.mousedown({ clientX: 5, clientY: cutY, preventDefault: noop });
        for (let x = 20; x < 300; x += 15) {
            if (!listeners.mousemove) break;
            listeners.mousemove({ clientX: x, clientY: cutY, preventDefault: noop });
        }

        assert.equal(finishCalls.length, 1);
        assert.equal(finishCalls[0].success, true);
        assert.equal(minigamesCtx.minigame.isCompleted, true);
        assert.equal(callbackCalls.length, 0);

        minigamesCtx.minigame.handleModalButtonClick();
        assert.deepEqual(callbackCalls, [{ success: true, canceled: false }]);
    });
});

function setupPettingMinigameContext() {
    const strokes = [];
    const gradients = [];
    let lastMove = null;
    const listeners = {};
    const ctx = {
        lineWidth: 1,
        lineCap: 'butt',
        strokeStyle: '#000',
        clearRect() {
            strokes.length = 0;
            gradients.length = 0;
        },
        createLinearGradient(x0, y0, x1, y1) {
            const grad = { x0, y0, x1, y1, stops: [], addColorStop(offset, color) { this.stops.push({ offset, color }); } };
            gradients.push(grad);
            return grad;
        },
        beginPath() {},
        moveTo(x, y) {
            lastMove = { x, y };
        },
        lineTo(x, y) {
            if (lastMove) {
                strokes.push({ baseX: lastMove.x, baseY: lastMove.y, tipX: x, tipY: y });
            }
        },
        stroke() {}
    };

    const canvas = {
        width: 300,
        height: 200,
        getContext: () => ctx,
        getBoundingClientRect: () => ({ left: 0, top: 0 }),
        addEventListener: (ev, fn) => { listeners[ev] = fn; },
        removeEventListener: (ev, fn) => { if (listeners[ev] === fn) delete listeners[ev]; }
    };

    const elements = new Map([['petting-canvas', canvas]]);
    const getEl = (id) => {
        if (!elements.has(id)) {
            elements.set(id, { id, innerText: '', innerHTML: '', value: 0, style: {} });
        }
        return elements.get(id);
    };

    const minigamesCtx = loadScript(path.resolve('scripts/minigames.js'), {
        document: { getElementById: getEl }
    });

    return { minigamesCtx, strokes, gradients, listeners, elements };
}

describe('Minigame de Carinho no Pet', () => {
    test('renderiza 1000 pelos com degradê da cor do pet (base escura -> ponta clara), move a ponta e conclui em 100%', () => {
        const { minigamesCtx, strokes, gradients, listeners, elements } = setupPettingMinigameContext();
        const callbackCalls = [];

        minigamesCtx.minigame.openPettingGame({ name: 'Rex', type: 'Cachorro', color: 'Laranja' }, (success, canceled) => {
            callbackCalls.push({ success, canceled });
        });

        assert.equal(elements.get('minigame-modal').style.display, 'flex');
        assert.equal(strokes.length, 1000);
        assert.equal(gradients.length, 1000);
        assert.deepEqual(gradients[0].stops, [
            { offset: 0, color: '#9a3412' },
            { offset: 1, color: '#fb923c' }
        ]);
        for (const s of strokes) {
            assert.equal(s.tipX, s.baseX);
            assert.ok(s.tipY < s.baseY, 'pelo deve apontar para cima');
        }

        // Verifica que os pelos não seguem uma grade linear fixa
        const uniqueX = new Set(strokes.map(s => Math.round(s.baseX)));
        const uniqueY = new Set(strokes.map(s => Math.round(s.baseY)));
        assert.ok(uniqueX.size > 30 && uniqueY.size > 20);

        const initialBases = strokes.map(s => ({ x: s.baseX, y: s.baseY }));
        const noop = () => {};

        // Passa o dedo/mouse para a direita pelos pelos
        listeners.mousedown({ clientX: 20, clientY: 100, preventDefault: noop });
        listeners.mousemove({ clientX: 150, clientY: 100, preventDefault: noop });

        assert.equal(strokes.length, 1000);
        // Bases permanecem fixas e pelos próximos tiveram a ponta movida para a direita (tipX > baseX)
        let movedRight = 0;
        strokes.forEach((s, idx) => {
            assert.equal(s.baseX, initialBases[idx].x);
            assert.equal(s.baseY, initialBases[idx].y);
            if (s.tipX > s.baseX) movedRight++;
        });
        assert.ok(movedRight > 0);
        assert.ok(elements.get('petting-progress-bar').value > 0);

        // Continua passando o dedo até atingir 100%
        for (let i = 0; i < 60 && !minigamesCtx.minigame.isCompleted; i++) {
            const x = i % 2 === 0 ? 260 : 40;
            const y = 60 + (i % 4) * 30;
            listeners.mousemove({ clientX: x, clientY: y, preventDefault: noop });
        }

        assert.equal(minigamesCtx.minigame.isCompleted, true);
        assert.equal(minigamesCtx.minigame.lastSuccess, true);
        assert.equal(elements.get('petting-progress-bar').value, 100);

        minigamesCtx.minigame.handleModalButtonClick();
        assert.deepEqual(callbackCalls, [{ success: true, canceled: false }]);
    });
});
