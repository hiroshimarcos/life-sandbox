import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadScript, setupGameContext } from './helpers.js';

describe('Player & Body Types', () => {
    test('limites de energia e fome', () => {
        const ctx = loadScript(path.resolve('scripts/player.js'), {});
        const player = new ctx.Player('Alex');

        player.modifyEnergy(50);
        assert.equal(player.energy, 100);

        player.modifyEnergy(-150);
        assert.equal(player.energy, 0);

        player.modifyHunger(150);
        assert.equal(player.hunger, 100);
    });

    test('cálculo do tipo corporal', () => {
        const ctx = loadScript(path.resolve('scripts/player.js'), {});
        const player = new ctx.Player('Alex');
        player.fat = 20;
        player.muscle = 20;
        assert.equal(player.getBodyTypeInfo().id, 'magro');

        player.fat = 80;
        player.muscle = 80;
        assert.equal(player.getBodyTypeInfo().id, 'colossal');
    });

    test('gênero e flexão do tipo corporal', () => {
        const ctx = loadScript(path.resolve('scripts/player.js'), {});

        const male = new ctx.Player('João', 'masculino');
        male.fat = 20;
        male.muscle = 20;
        assert.equal(male.gender, 'masculino');
        assert.equal(male.getBodyTypeInfo().display_name, 'Magro');

        const female = new ctx.Player('Maria', 'feminino');
        female.fat = 20;
        female.muscle = 20;
        assert.equal(female.gender, 'feminino');
        assert.equal(female.getBodyTypeInfo().display_name, 'Magra');

        const other = new ctx.Player('Sam', 'outro');
        other.fat = 20;
        other.muscle = 20;
        assert.equal(other.gender, 'outro');
        assert.equal(other.getBodyTypeInfo().display_name, 'Magro(a)');
    });

    test('Player inicializa houseUpgrades.patio como false e unlockHouseUpgrade desbloqueia', () => {
        const ctx = loadScript(path.resolve('scripts/player.js'), {});
        const player = new ctx.Player('Alex');

        assert.equal(player.houseUpgrades.patio, false);
        assert.equal(player.hasHouseUpgrade('patio'), false);

        player.unlockHouseUpgrade('patio');
        assert.equal(player.houseUpgrades.patio, true);
        assert.equal(player.hasHouseUpgrade('patio'), true);
    });

    test('Player inicializa houseUpgrades.piscina como false e unlockHouseUpgrade("piscina") desbloqueia', () => {
        const ctx = loadScript(path.resolve('scripts/player.js'), {});
        const player = new ctx.Player('Alex');

        assert.equal(player.houseUpgrades.piscina, false);
        assert.equal(player.hasHouseUpgrade('piscina'), false);

        player.unlockHouseUpgrade('piscina');
        assert.equal(player.houseUpgrades.piscina, true);
        assert.equal(player.hasHouseUpgrade('piscina'), true);
    });

    test('setClothes normaliza ID ou label legado e getClothesName retorna o nome de exibição', () => {
        const ctx = loadScript(path.resolve('scripts/player.js'), {});
        const player = new ctx.Player('Alex');

        player.setClothes('esporte');
        assert.equal(player.clothes, 'esporte');
        assert.equal(player.getClothesName(), 'Roupa Esportiva 🏃');

        player.setClothes('Roupa Esportiva 🏃');
        assert.equal(player.clothes, 'esporte');
        assert.equal(player.getClothesName(), 'Roupa Esportiva 🏃');

        player.setClothes('Camiseta e Jeans 👕');
        assert.equal(player.clothes, 'casual');
        assert.equal(player.getClothesName(), 'Camiseta e Jeans 👕');
    });

    test('Player inicializa aparência com defaults ou valores passados e setHair atualiza apenas o cabelo', () => {
        const ctx = loadScript(path.resolve('scripts/player.js'), {});

        const defaultPlayer = new ctx.Player('Alex');
        assert.equal(defaultPlayer.skinTone, 'medio');
        assert.equal(defaultPlayer.height, 'medio');
        assert.equal(defaultPlayer.hairStyle, 'curto');
        assert.equal(defaultPlayer.hairColor, 'castanho');

        const customPlayer = new ctx.Player('Maria', 'feminino', {
            skinTone: 'escuro',
            height: 'alto',
            hairStyle: 'cacheado',
            hairColor: 'preto'
        });
        assert.equal(customPlayer.skinTone, 'escuro');
        assert.equal(customPlayer.height, 'alto');
        assert.equal(customPlayer.hairStyle, 'cacheado');
        assert.equal(customPlayer.hairColor, 'preto');

        customPlayer.setHair('longo', 'ruivo');
        assert.equal(customPlayer.hairStyle, 'longo');
        assert.equal(customPlayer.hairColor, 'ruivo');

        const protoMethods = Object.getOwnPropertyNames(ctx.Player.prototype);
        assert.equal(protoMethods.some(m => /^set(Gender|SkinTone|Height)$/i.test(m)), false);
    });
});

describe('Character Creation', () => {
    test('startNewGame bloqueia nome vazio, exibe erro e não instancia jogo', () => {
        const elements = {
            'input-name': { value: '   ' },
            'creation-error': { innerText: '', style: { display: 'none' } }
        };

        const mainCtx = loadScript(path.resolve('scripts/main.js'), {
            document: {
                getElementById: (id) => elements[id]
            },
            Player: class {
                constructor() {
                    throw new Error('Player não deveria ser instanciado');
                }
            },
            TimeSystem: class {}
        });

        mainCtx.startNewGame();

        assert.equal(elements['creation-error'].style.display, 'block');
        assert.ok(elements['creation-error'].innerText.length > 0);
    });

    test('startNewGame lê inputs de aparência e updateUI exibe pele, altura e cabelo (incluindo Careca)', () => {
        const playerCtx = loadScript(path.resolve('scripts/player.js'), {});
        let createdPlayer = null;
        class SpyPlayer extends playerCtx.Player {
            constructor(...args) {
                super(...args);
                createdPlayer = this;
            }
        }

        const { mainCtx, elements } = setupGameContext({ Player: SpyPlayer });
        elements.set('input-name', { value: 'Marina' });
        elements.set('input-gender', { value: 'feminino' });
        elements.set('input-skin-tone', { value: 'medio_escuro' });
        elements.set('input-height', { value: 'alto' });
        elements.set('input-hair-style', { value: 'cacheado' });
        elements.set('input-hair-color', { value: 'ruivo' });

        mainCtx.startNewGame();

        assert.ok(createdPlayer);
        assert.equal(createdPlayer.name, 'Marina');
        assert.equal(createdPlayer.gender, 'feminino');
        assert.equal(createdPlayer.skinTone, 'medio_escuro');
        assert.equal(createdPlayer.height, 'alto');
        assert.equal(createdPlayer.hairStyle, 'cacheado');
        assert.equal(createdPlayer.hairColor, 'ruivo');

        assert.equal(elements.get('p-skin-tone').innerText, 'Médio-escuro');
        assert.equal(elements.get('p-height').innerText, 'Alto(a)');
        assert.equal(elements.get('p-hair').innerText, 'Cacheado (Ruivo)');

        const baldEngine = new mainCtx.GameEngine('Marina', 'feminino', null, {
            hairStyle: 'careca',
            hairColor: 'loiro'
        });
        assert.equal(baldEngine.player.hairStyle, 'careca');
        assert.equal(elements.get('p-hair').innerText, 'Careca');
    });

    test('updateUI atualiza .value das barras de energia, fome, músculo e gordura do jogador', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Marina', 'feminino');

        engine.player.energy = 64;
        engine.player.hunger = 28;
        engine.player.hygiene = 100;
        engine.player.muscle = 42;
        engine.player.fat = 19;

        engine.updateUI();

        assert.equal(elements.get('p-energy-bar').value, 64);
        assert.equal(elements.get('p-hunger-bar').value, 72);
        assert.equal(elements.get('p-hunger').innerText, 72);
        assert.equal(elements.get('p-hunger-bar').style.accentColor, 'hsl(86, 75%, 45%)');
        assert.equal(elements.get('p-hygiene-bar').value, 100);
        assert.equal(elements.get('p-hygiene-bar').style.accentColor, 'hsl(120, 75%, 45%)');
        assert.equal(elements.get('p-muscle-bar').value, 42);
        assert.equal(elements.get('p-fat-bar').value, 19);

        engine.player.hunger = 100;
        engine.player.hygiene = 0;
        engine.updateUI();

        assert.equal(elements.get('p-hunger-bar').value, 0);
        assert.equal(elements.get('p-hunger').innerText, 0);
        assert.equal(elements.get('p-hunger-bar').style.accentColor, 'hsl(0, 75%, 45%)');
        assert.equal(elements.get('p-hygiene-bar').value, 0);
        assert.equal(elements.get('p-hygiene-bar').style.accentColor, 'hsl(0, 75%, 45%)');
    });
});

describe('Vestuário por ID e Flags de Ação', () => {
    test('Academia exige roupa "esporte" possuída e vestida', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        engine.time.hour = 10;

        engine.player.setClothes('casual');
        engine.changeLocation('academia');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.match(elements.get('toast-container').innerHTML, /ENTRADA PROIBIDA/);

        elements.get('toast-container').innerHTML = '';
        engine.player.setClothes('esporte');
        engine.changeLocation('academia');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.match(elements.get('toast-container').innerHTML, /ENTRADA PROIBIDA/);

        engine.player.buyOutfit('esporte');
        engine.changeLocation('academia');
        assert.equal(engine.currentEnvironment, 'academia');
    });

    test('Trabalho aceita apenas IDs "casual", "terno" e "trabalho_pesado"', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        engine.time.hour = 10;

        for (const blocked of ['pijama', 'esporte']) {
            elements.get('toast-container').innerHTML = '';
            engine.changeLocation('casa', 'quarto');
            engine.player.setClothes(blocked);
            engine.changeLocation('trabalho');
            assert.equal(engine.currentEnvironment, 'casa');
            assert.match(elements.get('toast-container').innerHTML, /DRESS CODE RECUSADO/);
        }

        for (const allowed of ['casual', 'terno', 'trabalho_pesado']) {
            engine.changeLocation('casa', 'quarto');
            engine.player.setClothes(allowed);
            engine.changeLocation('trabalho');
            assert.equal(engine.currentEnvironment, 'trabalho');
        }
    });

    test('renderActions no Trabalho desabilita ação com requiresPendingTasks quando taskQueue === 0', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        engine.time.hour = 10;
        engine.player.setClothes('casual');
        engine.player.isEmployed = true;
        engine.player.taskQueue = 0;

        engine.changeLocation('trabalho', 'escritorio');
        const actionsWhenEmpty = elements.get('actions').children;
        const taskBtnEmpty = actionsWhenEmpty.find(b => b.innerText.includes('Executar Tarefa'));
        assert.ok(taskBtnEmpty);
        assert.equal(taskBtnEmpty.disabled, true);
        assert.match(taskBtnEmpty.innerText, /\[Sem Tarefas\]/);

        engine.player.taskQueue = 2;
        engine.renderActions();
        const actionsWhenPending = elements.get('actions').children;
        const taskBtnPending = actionsWhenPending.find(b => b.innerText.includes('Executar Tarefa'));
        assert.ok(taskBtnPending);
        assert.equal(taskBtnPending.disabled, false);
        assert.doesNotMatch(taskBtnPending.innerText, /\[Sem Tarefas\]/);
    });
});

describe('Higiene do Personagem', () => {
    test('Player inicializa higiene em 100, limita entre 0-100 e index.html possui barra p-hygiene-bar', () => {
        const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
        assert.match(html, /id="p-hygiene-bar"/);
        assert.match(html, /class="bar-hygiene"/);

        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        assert.equal(engine.player.hygiene, 100);

        engine.player.modifyHygiene(-120);
        assert.equal(engine.player.hygiene, 0);
        engine.player.modifyHygiene(150);
        assert.equal(engine.player.hygiene, 100);

        engine.player.modifyHygiene(-35);
        engine.updateUI();
        assert.equal(elements.get('p-hygiene').innerText, 65);
        assert.equal(elements.get('p-hygiene-bar').value, 65);
    });

    test('passar do tempo reduz higiene e tomar banho restaura higiene', () => {
        const { mainCtx, roomsCtx } = setupGameContext({
            minigame: {
                openBathGame: (cb) => cb(true, false)
            }
        });
        const engine = new mainCtx.GameEngine('Alex');

        engine.time.advanceTime(5, engine);
        assert.equal(engine.player.hygiene, 90);

        const bathAction = roomsCtx.rooms.casa.subRooms.banheiro.actions.find(
            a => a.label === '🚿 Tomar Banho Rápido'
        );
        bathAction.execute(engine);
        assert.equal(engine.player.hygiene, 100);
    });

    test('academia reduz mais higiene em treinos mais intensos e trabalho mantém perda constante', () => {
        const { mainCtx, roomsCtx } = setupGameContext({
            minigame: {
                openGymGame: (_mode, cb) => cb(true, false),
                openWorkGame: (cb) => cb(true, false),
                openSlackerGame: (cb) => cb(true, false)
            }
        });

        const gymActions = roomsCtx.rooms.academia.subRooms.patio.actions;
        const [leve, moderado, intenso] = gymActions;

        const e1 = new mainCtx.GameEngine('Alex');
        leve.execute(e1);
        const lossLeve = 100 - e1.player.hygiene;

        const e2 = new mainCtx.GameEngine('Alex');
        moderado.execute(e2);
        const lossModerado = 100 - e2.player.hygiene;

        const e3 = new mainCtx.GameEngine('Alex');
        intenso.execute(e3);
        const lossIntenso = 100 - e3.player.hygiene;

        assert.ok(lossLeve < lossModerado && lossModerado < lossIntenso);

        // Trabalho: perda constante independente da atividade (Trabalhar vs Vadiar)
        const workActions = roomsCtx.rooms.trabalho.subRooms.escritorio.actions;
        const trabalhar = workActions.find(a => a.label.includes('Executar Tarefa'));
        const vadiar = workActions.find(a => a.label.includes('Vadiar'));

        const w1 = new mainCtx.GameEngine('Alex');
        w1.player.isEmployed = true;
        w1.player.taskQueue = 1;
        trabalhar.execute(w1);

        const w2 = new mainCtx.GameEngine('Alex');
        w2.player.isEmployed = true;
        vadiar.execute(w2);

        assert.equal(100 - w1.player.hygiene, 10);
        assert.equal(100 - w2.player.hygiene, 10);
    });

    test('Save/Load preserva player.hygiene e aplica fallback 100 em saves antigos', () => {
        const saveCtx = loadScript(path.resolve('scripts/save.js'), { btoa, atob });
        const { mainCtx } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        engine.player.modifyHygiene(-42);

        const serialized = saveCtx.exportSaveState(engine, [], { comida: [] });
        const parsed = saveCtx.importSaveState(serialized);
        const restored = mainCtx.GameEngine.fromSave(parsed);
        assert.equal(restored.player.hygiene, 58);

        delete parsed.player.hygiene;
        const legacyRestored = mainCtx.GameEngine.fromSave(parsed);
        assert.equal(legacyRestored.player.hygiene, 100);
    });
});
