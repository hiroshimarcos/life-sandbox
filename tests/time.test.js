import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadScript, setupGameContext } from './helpers.js';

describe('Time System', () => {
    test('avanço de horas e aumento proporcional de fome', () => {
        const playerCtx = loadScript(path.resolve('scripts/player.js'), {});
        const timeCtx = loadScript(path.resolve('scripts/time.js'), {});

        const player = new playerCtx.Player('Alex');
        const time = new timeCtx.TimeSystem();

        const fakeGame = {
            player,
            checkStatusConditions: () => {}
        };

        time.advanceTime(2, fakeGame);
        assert.equal(time.hour, 10);
        assert.equal(player.hunger, 4);
    });

    test('formatDuration converte horas quebradas em minutos e renderActions exibe minutos nos botões', () => {
        const { mainCtx, elements } = setupGameContext();

        assert.equal(mainCtx.formatDuration(0.5), '30 min');
        assert.equal(mainCtx.formatDuration(0.25), '15 min');
        assert.equal(mainCtx.formatDuration(1), '1h');
        assert.equal(mainCtx.formatDuration(1.5), '1h 30min');

        const engine = new mainCtx.GameEngine('Alex');
        engine.changeLocation('casa', 'banheiro');
        const buttonTexts = elements.get('actions').children.map(btn => btn.innerText);
        assert.ok(buttonTexts.some(text => text.includes('(30 min)')));
        assert.equal(buttonTexts.some(text => text.includes('0.5h')), false);
    });
});
