import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadScript, setupGameContext } from './helpers.js';

describe('HTML Integrity', () => {
    test('sem IDs duplicados no index.html', () => {
        const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
        const ids = [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
        const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
        assert.deepEqual(duplicates, []);
    });

    test('presença dos IDs do menu inicial e criação de personagem', () => {
        const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
        const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
        const requiredIds = [
            'start-screen',
            'start-menu-step',
            'character-creation-step',
            'input-name',
            'input-gender',
            'creation-error',
            'game-container',
            'p-gender'
        ];

        requiredIds.forEach(id => {
            assert.equal(ids.has(id), true, `ID ausente no index.html: ${id}`);
        });
    });

    test('presença dos IDs de exportar e importar save', () => {
        const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
        const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
        const saveIds = [
            'settings-btn',
            'settings-modal',
            'export-code',
            'import-game-step',
            'import-code',
            'import-file',
            'import-error'
        ];

        saveIds.forEach(id => {
            assert.equal(ids.has(id), true, `ID ausente no index.html: ${id}`);
        });
    });

    test('presença do botão btn-exit-to-menu no index.html', () => {
        const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
        const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
        assert.equal(ids.has('btn-exit-to-menu'), true, 'ID ausente no index.html: btn-exit-to-menu');
    });

    test('presença do botão da imobiliária no index.html', () => {
        const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
        assert.match(html, /onclick="game\.changeLocation\('imobiliaria'\)"/);
    });

    test('presença do botão do Pet Shop no index.html', () => {
        const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
        assert.match(html, /onclick="game\.changeLocation\('petshop'\)"/);
    });

    test('presença do botão do Cabeleireiro no index.html', () => {
        const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
        assert.match(html, /onclick="game\.changeLocation\('cabeleireiro'\)"/);
    });

    test('presença do ID t-rent-cost no index.html', () => {
        const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
        const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
        assert.equal(ids.has('t-rent-cost'), true, 'ID ausente no index.html: t-rent-cost');
    });

    test('presença dos IDs do painel de status do pet no index.html', () => {
        const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
        const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
        const petIds = [
            'pet-status-panel',
            'pet-name',
            'pet-settings-btn',
            'pet-settings-menu',
            'pet-rename-btn',
            'pet-abandon-btn',
            'pet-energy-bar',
            'pet-hunger-bar',
            'pet-hygiene-bar',
            'pet-happiness-bar',
            'pet-petting-btn',
            'pet-feed-btn'
        ];

        petIds.forEach(id => {
            assert.equal(ids.has(id), true, `ID ausente no index.html: ${id}`);
        });
        assert.doesNotMatch(html, /class="[^"]*\bpet-actions\b[^"]*"/, 'Classe .pet-actions não deve existir no header do pet');
    });

    test('presença dos IDs de aparência no index.html e ausência de hair-modal', () => {
        const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
        const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
        const appearanceIds = [
            'input-skin-tone',
            'input-height',
            'input-hair-style',
            'input-hair-color',
            'p-skin-tone',
            'p-height',
            'p-hair'
        ];

        appearanceIds.forEach(id => {
            assert.equal(ids.has(id), true, `ID ausente no index.html: ${id}`);
        });
        assert.equal(ids.has('hair-modal'), false, 'ID hair-modal não deve existir no index.html');
    });

    test('presença dos IDs e classes das barras de status do jogador no index.html', () => {
        const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
        const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
        const barIds = ['p-energy-bar', 'p-hunger-bar', 'p-muscle-bar', 'p-fat-bar'];
        barIds.forEach(id => {
            assert.equal(ids.has(id), true, `ID ausente no index.html: ${id}`);
        });

        const barClasses = ['bar-energy', 'bar-hunger', 'bar-muscle', 'bar-fat'];
        barClasses.forEach(cls => {
            assert.match(html, new RegExp(`class="[^"]*\\b${cls}\\b[^"]*"`), `Classe ausente no index.html: ${cls}`);
        });
    });
});

describe('Save System', () => {
    function loadSaveScript() {
        return loadScript(path.resolve('scripts/save.js'), { btoa, atob });
    }

    test('exportSaveState e importSaveState preservam estado completo e UTF-8', () => {
        const saveCtx = loadSaveScript();
        const game = {
            player: {
                name: 'João Conceição',
                gender: 'masculino',
                energy: 65,
                maxEnergy: 100,
                hunger: 30,
                money: 420,
                clothes: 'Terno Social 🤵',
                fat: 45,
                muscle: 55,
                isEmployed: true,
                taskQueue: 3,
                houseUpgrades: { patio: true },
                pet: null,
                petShopBanUntilDay: 0
            },
            time: { day: 5, hour: 14, minute: 30 },
            currentEnvironment: 'trabalho',
            currentSubRoom: 'escritorio'
        };
        const wardrobeList = [
            { id: 'pijama', owned: true },
            { id: 'casual', owned: true },
            { id: 'terno', owned: true },
            { id: 'esporte', owned: false }
        ];
        const marketData = {
            comida: [
                { id: 'agua', stock: 2 },
                { id: 'maca', stock: 4 }
            ]
        };

        const code = saveCtx.exportSaveState(game, wardrobeList, marketData);
        assert.ok(code.startsWith('LS1:'));

        const imported = structuredClone(saveCtx.importSaveState(code));
        assert.deepEqual(imported.player, game.player);
        assert.deepEqual(imported.time, game.time);
        assert.deepEqual(imported.ownedOutfits, ['pijama', 'casual', 'terno']);
        assert.deepEqual(imported.foodStock, { agua: 2, maca: 4 });
        assert.deepEqual(imported.location, {
            currentEnvironment: 'trabalho',
            currentSubRoom: 'escritorio'
        });
    });

    test('importSaveState rejeita string vazia, prefixo errado, checksum adulterado e JSON corrompido', () => {
        const saveCtx = loadSaveScript();
        const validCode = saveCtx.exportSaveState(
            {
                player: { name: 'Alex' },
                time: { day: 1, hour: 8, minute: 0 },
                currentEnvironment: 'casa',
                currentSubRoom: 'quarto'
            },
            [],
            { comida: [] }
        );
        const [, validChecksum, validBase64] = validCode.split(':');

        assert.throws(() => saveCtx.importSaveState(''), /inválido ou corrompido/);
        assert.throws(() => saveCtx.importSaveState('   '), /inválido ou corrompido/);
        assert.throws(() => saveCtx.importSaveState(`LS2:${validChecksum}:${validBase64}`), /inválido ou corrompido/);

        const tamperedChecksum = String(Number(validChecksum) + 1);
        assert.throws(() => saveCtx.importSaveState(`LS1:${tamperedChecksum}:${validBase64}`), /inválido ou corrompido/);

        const corruptedBase64 = btoa('{json_invalido');
        const corruptedChecksum = saveCtx.computeSaveChecksum(corruptedBase64);
        assert.throws(() => saveCtx.importSaveState(`LS1:${corruptedChecksum}:${corruptedBase64}`), /inválido ou corrompido/);
    });

    test('GameEngine.fromSave restaura player, time, roupas, estoque de comida e localização', () => {
        const playerCtx = loadScript(path.resolve('scripts/player.js'), {});
        const timeCtx = loadScript(path.resolve('scripts/time.js'), {});
        const marketCtx = loadScript(path.resolve('scripts/market.js'), {
            wardrobeOptions: playerCtx.wardrobeOptions
        });

        const elements = new Map();
        const getEl = (id) => {
            if (!elements.has(id)) {
                elements.set(id, {
                    id,
                    innerText: '',
                    innerHTML: '',
                    style: {},
                    scrollTop: 0,
                    scrollHeight: 0,
                    appendChild: () => {}
                });
            }
            return elements.get(id);
        };

        const rooms = {
            casa: {
                isEnvironment: true,
                subRooms: {
                    quarto: { name: 'Quarto', actions: [] },
                    cozinha: { name: 'Cozinha', actions: [] }
                }
            }
        };

        const mainCtx = loadScript(path.resolve('scripts/main.js'), {
            Player: playerCtx.Player,
            TimeSystem: timeCtx.TimeSystem,
            wardrobeOptions: playerCtx.wardrobeOptions,
            market: marketCtx.market,
            rooms,
            document: {
                getElementById: getEl,
                createElement: () => ({
                    className: '',
                    innerText: '',
                    innerHTML: '',
                    style: {},
                    disabled: false,
                    onclick: null,
                    children: [],
                    appendChild(child) {
                        this.children.push(child);
                    }
                })
            }
        });

        const saveData = {
            player: {
                name: 'Maria Clara',
                gender: 'feminino',
                energy: 42,
                maxEnergy: 100,
                hunger: 18,
                money: 310,
                clothes: 'esporte',
                fat: 35,
                muscle: 60,
                isEmployed: true,
                taskQueue: 2,
                houseUpgrades: { patio: true }
            },
            time: { day: 4, hour: 16, minute: 0 },
            ownedOutfits: ['pijama', 'esporte'],
            foodStock: { agua: 3, lanche: 1 },
            location: { currentEnvironment: 'casa', currentSubRoom: 'cozinha' }
        };

        const engine = mainCtx.GameEngine.fromSave(saveData);

        assert.equal(engine.player.name, 'Maria Clara');
        assert.equal(engine.player.gender, 'feminino');
        assert.equal(engine.player.energy, 42);
        assert.equal(engine.player.hunger, 18);
        assert.equal(engine.player.money, 310);
        assert.equal(engine.player.clothes, 'esporte');
        assert.equal(engine.player.getClothesName(), 'Roupa Esportiva 🏃');
        assert.equal(engine.player.isEmployed, true);
        assert.equal(engine.player.taskQueue, 2);
        assert.deepEqual(structuredClone(engine.player.houseUpgrades), { patio: true, piscina: false });
        assert.equal(engine.player.hasHouseUpgrade('patio'), true);

        assert.equal(engine.time.day, 4);
        assert.equal(engine.time.hour, 16);
        assert.equal(engine.time.minute, 0);

        assert.equal(playerCtx.wardrobeOptions.find(o => o.id === 'pijama').owned, true);
        assert.equal(playerCtx.wardrobeOptions.find(o => o.id === 'esporte').owned, true);
        assert.equal(playerCtx.wardrobeOptions.find(o => o.id === 'casual').owned, false);

        assert.equal(marketCtx.market.catalog.comida.find(i => i.id === 'agua').stock, 3);
        assert.equal(marketCtx.market.catalog.comida.find(i => i.id === 'lanche').stock, 1);

        assert.equal(engine.currentEnvironment, 'casa');
        assert.equal(engine.currentSubRoom, 'cozinha');
        assert.equal(getEl('room-title').innerText, '🏠 Casa - Cozinha');
    });

    test('GameEngine.fromSave normaliza roupa legada ("Roupa Esportiva 🏃" -> "esporte")', () => {
        const playerCtx = loadScript(path.resolve('scripts/player.js'), {});
        const timeCtx = loadScript(path.resolve('scripts/time.js'), {});
        const marketCtx = loadScript(path.resolve('scripts/market.js'), {
            wardrobeOptions: playerCtx.wardrobeOptions
        });

        const elements = new Map();
        const getEl = (id) => {
            if (!elements.has(id)) {
                elements.set(id, {
                    id,
                    innerText: '',
                    innerHTML: '',
                    style: {},
                    scrollTop: 0,
                    scrollHeight: 0,
                    appendChild: () => {}
                });
            }
            return elements.get(id);
        };

        const rooms = {
            casa: {
                isEnvironment: true,
                subRooms: {
                    quarto: { name: 'Quarto', actions: [] }
                }
            }
        };

        const mainCtx = loadScript(path.resolve('scripts/main.js'), {
            Player: playerCtx.Player,
            TimeSystem: timeCtx.TimeSystem,
            wardrobeOptions: playerCtx.wardrobeOptions,
            market: marketCtx.market,
            rooms,
            document: {
                getElementById: getEl,
                createElement: () => ({
                    className: '',
                    innerText: '',
                    innerHTML: '',
                    style: {},
                    disabled: false,
                    onclick: null,
                    children: [],
                    appendChild(child) {
                        this.children.push(child);
                    }
                })
            }
        });

        const engine = mainCtx.GameEngine.fromSave({
            player: { name: 'Alex', clothes: 'Roupa Esportiva 🏃' },
            time: { day: 1, hour: 10, minute: 0 },
            ownedOutfits: ['pijama', 'esporte']
        });

        assert.equal(engine.player.clothes, 'esporte');
        assert.equal(engine.player.getClothesName(), 'Roupa Esportiva 🏃');
    });

    test('exportSaveState e GameEngine.fromSave preservam aparência e aplicam fallbacks em saves antigos', () => {
        const saveCtx = loadSaveScript();
        const { mainCtx } = setupGameContext();

        const original = new mainCtx.GameEngine('Lara', 'feminino', null, {
            skinTone: 'claro',
            height: 'baixo',
            hairStyle: 'crespo',
            hairColor: 'colorido'
        });
        const code = saveCtx.exportSaveState(original, [], { comida: [] });
        const restored = mainCtx.GameEngine.fromSave(saveCtx.importSaveState(code));

        assert.equal(restored.player.skinTone, 'claro');
        assert.equal(restored.player.height, 'baixo');
        assert.equal(restored.player.hairStyle, 'crespo');
        assert.equal(restored.player.hairColor, 'colorido');

        const legacyEngine = mainCtx.GameEngine.fromSave({
            player: { name: 'Legacy' },
            time: { day: 1, hour: 8, minute: 0 }
        });
        assert.equal(legacyEngine.player.skinTone, 'medio');
        assert.equal(legacyEngine.player.height, 'medio');
        assert.equal(legacyEngine.player.hairStyle, 'curto');
        assert.equal(legacyEngine.player.hairColor, 'castanho');
    });
});

describe('Exit to Start Screen', () => {
    function setupExitContext(confirmResult) {
        const playerCtx = loadScript(path.resolve('scripts/player.js'), {});
        const marketCtx = loadScript(path.resolve('scripts/market.js'), {
            wardrobeOptions: playerCtx.wardrobeOptions
        });

        playerCtx.wardrobeOptions.forEach(item => {
            item.owned = true;
        });
        marketCtx.market.catalog.comida.forEach(item => {
            item.stock = 3;
        });

        const elements = {
            'toast-container': { innerHTML: '<p>Evento</p>' },
            'input-name': { value: 'Alex' },
            'input-gender': { value: 'outro' },
            'input-skin-tone': { value: 'escuro' },
            'input-height': { value: 'alto' },
            'input-hair-style': { value: 'longo' },
            'input-hair-color': { value: 'colorido' },
            'import-code': { value: 'LS1:123:abc' },
            'import-file': { value: 'save.txt' },
            'settings-modal': { style: { display: 'flex' } },
            'wardrobe-modal': { style: { display: 'flex' } },
            'gameover-modal': { style: { display: 'flex' } },
            'game-container': { style: { display: 'block' } },
            'start-screen': { style: { display: 'none' } },
            'character-creation-step': { style: { display: 'block' } },
            'import-game-step': { style: { display: 'block' } },
            'start-menu-step': { style: { display: 'none' } },
            'creation-error': { style: { display: 'block' } },
            'import-error': { style: { display: 'block' } }
        };

        const mainCtx = loadScript(path.resolve('scripts/main.js'), {
            confirm: () => confirmResult,
            wardrobeOptions: playerCtx.wardrobeOptions,
            market: marketCtx.market,
            document: {
                getElementById: (id) => elements[id]
            }
        });

        return { mainCtx, playerCtx, marketCtx, elements };
    }

    test('não reseta estado nem oculta #game-container quando confirm() retorna false', () => {
        const { mainCtx, playerCtx, marketCtx, elements } = setupExitContext(false);

        mainCtx.exitToStartScreen();

        assert.equal(playerCtx.wardrobeOptions.every(item => item.owned === true), true);
        assert.equal(marketCtx.market.catalog.comida.every(item => item.stock === 3), true);
        assert.equal(elements['toast-container'].innerHTML, '<p>Evento</p>');
        assert.equal(elements['input-name'].value, 'Alex');
        assert.equal(elements['import-code'].value, 'LS1:123:abc');
        assert.equal(elements['import-file'].value, 'save.txt');
        assert.equal(elements['settings-modal'].style.display, 'flex');
        assert.equal(elements['game-container'].style.display, 'block');
        assert.equal(elements['start-screen'].style.display, 'none');
    });

    test('reseta estado, limpa log e formulários, fecha modais e exibe #start-screen quando confirm() retorna true', () => {
        const { mainCtx, playerCtx, marketCtx, elements } = setupExitContext(true);

        mainCtx.exitToStartScreen();

        playerCtx.wardrobeOptions.forEach(item => {
            assert.equal(item.owned, item.price === 0);
        });
        assert.equal(marketCtx.market.catalog.comida.every(item => item.stock === 0), true);
        assert.equal(elements['toast-container'].innerHTML, '');
        assert.equal(elements['input-name'].value, '');
        assert.equal(elements['import-code'].value, '');
        assert.equal(elements['import-file'].value, '');
        assert.equal(elements['settings-modal'].style.display, 'none');
        assert.equal(elements['wardrobe-modal'].style.display, 'none');
        assert.equal(elements['gameover-modal'].style.display, 'none');
        assert.equal(elements['input-gender'].value, 'masculino');
        assert.equal(elements['input-skin-tone'].value, 'medio');
        assert.equal(elements['input-height'].value, 'medio');
        assert.equal(elements['input-hair-style'].value, 'curto');
        assert.equal(elements['input-hair-color'].value, 'castanho');
        assert.equal(elements['game-container'].style.display, 'none');
        assert.equal(elements['start-screen'].style.display, 'block');
        assert.equal(elements['start-menu-step'].style.display, 'block');
        assert.equal(elements['character-creation-step'].style.display, 'none');
        assert.equal(elements['import-game-step'].style.display, 'none');
    });
});

describe('Proteção contra F5 e Zoom (Desktop e Mobile)', () => {
    test('index.html e style.css configuram viewport sem zoom, touch-action e overscroll-behavior-y', () => {
        const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
        const css = fs.readFileSync(path.resolve('style.css'), 'utf8');

        assert.match(html, /maximum-scale=1\.0,\s*user-scalable=no/);
        assert.match(css, /touch-action:\s*manipulation/);
        assert.match(css, /overscroll-behavior-y:\s*contain/);
    });

    test('previne F5, Ctrl+R, atalhos de zoom, wheel com Ctrl e pinça mobile, exibindo alerta ao tentar F5', () => {
        const winListeners = {};
        const docListeners = {};
        const alerts = [];

        const { mainCtx } = setupGameContext({
            alert: (msg) => alerts.push(msg),
            window: {
                addEventListener: (ev, fn) => { winListeners[ev] = fn; }
            },
            document: undefined
        });

        // Re-carrega main.js com window e document.addEventListener completos
        const playerCtx = loadScript(path.resolve('scripts/player.js'));
        const timeCtx = loadScript(path.resolve('scripts/time.js'));
        const marketCtx = loadScript(path.resolve('scripts/market.js'), { wardrobeOptions: playerCtx.wardrobeOptions });
        const roomsCtx = loadScript(path.resolve('scripts/rooms.js'));

        const fullMain = loadScript(path.resolve('scripts/main.js'), {
            Player: playerCtx.Player,
            TimeSystem: timeCtx.TimeSystem,
            wardrobeOptions: playerCtx.wardrobeOptions,
            market: marketCtx.market,
            rooms: roomsCtx.rooms,
            alert: (msg) => alerts.push(msg),
            window: {
                addEventListener: (ev, fn) => { winListeners[ev] = fn; }
            },
            document: {
                getElementById: () => ({ innerText: '', innerHTML: '', style: {} }),
                createElement: () => ({ style: {} }),
                addEventListener: (ev, fn) => { docListeners[ev] = fn; }
            }
        });

        // F5 -> preventDefault + alert
        let prevented = false;
        winListeners.keydown({ key: 'F5', keyCode: 116, preventDefault: () => { prevented = true; } });
        assert.equal(prevented, true);
        assert.equal(alerts.length, 1);
        assert.match(alerts[0], /Salve o seu jogo/i);

        // Ctrl+R -> preventDefault + alert
        prevented = false;
        winListeners.keydown({ key: 'r', ctrlKey: true, preventDefault: () => { prevented = true; } });
        assert.equal(prevented, true);
        assert.equal(alerts.length, 2);

        // Zoom Ctrl++ / Ctrl+- / Ctrl+0 -> preventDefault sem alert extra
        for (const key of ['+', '-', '=', '0']) {
            prevented = false;
            winListeners.keydown({ key, ctrlKey: true, preventDefault: () => { prevented = true; } });
            assert.equal(prevented, true);
        }
        assert.equal(alerts.length, 2);

        // Wheel com Ctrl -> preventDefault
        prevented = false;
        winListeners.wheel({ ctrlKey: true, preventDefault: () => { prevented = true; } });
        assert.equal(prevented, true);

        // Pinça mobile (2 dedos) e gesturestart -> preventDefault
        prevented = false;
        docListeners.touchmove({ touches: [{}, {}], preventDefault: () => { prevented = true; } });
        assert.equal(prevented, true);

        prevented = false;
        docListeners.gesturestart({ preventDefault: () => { prevented = true; } });
        assert.equal(prevented, true);

        // beforeunload com jogo ativo
        fullMain.GameEngine; // sanity
        assert.ok(winListeners.beforeunload);
    });
});
