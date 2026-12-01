import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadScript, setupGameContext } from './helpers.js';

describe('Market System', () => {
    test('compra de roupas e comida respeita saldo', () => {
        const playerCtx = loadScript(path.resolve('scripts/player.js'), {});
        const timeCtx = loadScript(path.resolve('scripts/time.js'), {});
        const marketCtx = loadScript(path.resolve('scripts/market.js'), {
            wardrobeOptions: playerCtx.wardrobeOptions
        });

        const player = new playerCtx.Player('Alex');
        const time = new timeCtx.TimeSystem();
        player.money = 10;

        const fakeGame = {
            player,
            time,
            checkStatusConditions: () => {},
            log: () => {},
            updateUI: () => {},
            renderActions: () => {}
        };

        const clothingActions = marketCtx.market.getClothingActions(fakeGame);
        const buyFancyClothes = clothingActions.find(a => a.label.includes('Roupa Esportiva'));
        buyFancyClothes.execute(fakeGame);
        assert.equal(player.hasOutfit('esporte'), false);
        assert.equal(player.money, 10);

        const foodActions = marketCtx.market.getFoodActions();
        const buyWater = foodActions.find(a => a.label.includes('Garrafa de Água'));
        buyWater.execute(fakeGame);
        assert.equal(player.money, 5);
        assert.equal(marketCtx.market.catalog.comida[0].stock, 1);
    });
});

describe('Imobiliária & Bloqueio do Pátio', () => {

    test('Imobiliária bloqueia compra com saldo < R$ 200 e realiza compra com saldo >= R$ 200', () => {
        const { mainCtx, roomsCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        const buyPatio = roomsCtx.rooms.imobiliaria.subRooms.reformas.actions[0];

        engine.player.money = 199;
        buyPatio.execute(engine);

        assert.equal(engine.player.money, 199);
        assert.equal(engine.player.hasHouseUpgrade('patio'), false);
        assert.match(elements.get('toast-container').innerHTML, /Dinheiro insuficiente/);

        engine.player.money = 250;
        const initialHour = engine.time.hour;
        buyPatio.execute(engine);

        assert.equal(engine.player.money, 50);
        assert.equal(engine.player.hasHouseUpgrade('patio'), true);
        assert.equal(engine.player.energy, 95);
        assert.equal(engine.time.hour, initialHour + 1);
    });

    test('changeLocation("casa", "patio") bloqueia acesso enquanto bloqueado e permite após desbloqueio', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');

        engine.changeLocation('casa', 'patio');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.equal(engine.currentSubRoom, 'quarto');
        assert.match(elements.get('toast-container').innerHTML, /CÔMODO BLOQUEADO/);

        engine.player.unlockHouseUpgrade('patio');
        engine.changeLocation('casa', 'patio');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.equal(engine.currentSubRoom, 'patio');
        assert.equal(elements.get('room-title').innerText, '🏠 Casa - Pátio');
    });

    test('changeLocation("imobiliaria") bloqueia às 08h e às 18h (fora do horário 09h-18h)', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        engine.player.setClothes('casual');

        engine.time.hour = 8;
        engine.changeLocation('imobiliaria');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.match(elements.get('toast-container').innerHTML, /IMOBILIÁRIA FECHADA/);

        elements.get('toast-container').innerHTML = '';
        engine.time.hour = 18;
        engine.changeLocation('imobiliaria');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.match(elements.get('toast-container').innerHTML, /IMOBILIÁRIA FECHADA/);
    });

    test('changeLocation("imobiliaria") bloqueia às 10h vestindo "pijama"', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');

        engine.time.hour = 10;
        engine.player.setClothes('pijama');
        engine.changeLocation('imobiliaria');

        assert.equal(engine.currentEnvironment, 'casa');
        assert.match(elements.get('toast-container').innerHTML, /ENTRADA PROIBIDA/);
    });

    test('changeLocation("imobiliaria") permite às 09h vestindo "casual"', () => {
        const { mainCtx } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');

        engine.time.hour = 9;
        engine.player.setClothes('casual');
        engine.changeLocation('imobiliaria');

        assert.equal(engine.currentEnvironment, 'imobiliaria');
    });

    test('Imobiliária bloqueia compra da Piscina com saldo < R$ 1000 e conclui com saldo >= R$ 1000', () => {
        const { mainCtx, roomsCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        const buyPiscina = roomsCtx.rooms.imobiliaria.subRooms.reformas.actions.find(
            a => a.upgradeId === 'piscina'
        );

        engine.player.money = 999;
        buyPiscina.execute(engine);

        assert.equal(engine.player.money, 999);
        assert.equal(engine.player.hasHouseUpgrade('piscina'), false);
        assert.match(elements.get('toast-container').innerHTML, /Dinheiro insuficiente/);

        engine.player.money = 1200;
        const initialHour = engine.time.hour;
        buyPiscina.execute(engine);

        assert.equal(engine.player.money, 200);
        assert.equal(engine.player.hasHouseUpgrade('piscina'), true);
        assert.equal(engine.player.energy, 95);
        assert.equal(engine.time.hour, initialHour + 1);
    });

    test('changeLocation("casa", "piscina") bloqueado antes da compra e liberado após desbloqueio', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');

        engine.changeLocation('casa', 'piscina');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.equal(engine.currentSubRoom, 'quarto');
        assert.match(elements.get('toast-container').innerHTML, /CÔMODO BLOQUEADO/);

        engine.player.unlockHouseUpgrade('piscina');
        engine.changeLocation('casa', 'piscina');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.equal(engine.currentSubRoom, 'piscina');
        assert.equal(elements.get('room-title').innerText, '🏠 Casa - Piscina');
    });

    test('Ação "🏊 Nadar na Piscina" consome 20 de energia, avança 1h, soma +2 músculo e reduz -2 gordura', () => {
        const { mainCtx, roomsCtx } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        const swimAction = roomsCtx.rooms.casa.subRooms.piscina.actions.find(
            a => a.label === '🏊 Nadar na Piscina'
        );

        const initialEnergy = engine.player.energy;
        const initialHour = engine.time.hour;
        const initialMuscle = engine.player.muscle;
        const initialFat = engine.player.fat;

        swimAction.execute(engine);

        assert.equal(engine.player.energy, initialEnergy - 20);
        assert.equal(engine.time.hour, initialHour + 1);
        assert.equal(engine.player.muscle, initialMuscle + 2);
        assert.equal(engine.player.fat, initialFat - 2);
    });
});

describe('Aumento de Aluguel por Reformas', () => {
    test('comprar patio e piscina na Imobiliária aumenta rentCost de 150 para 200 e 300', () => {
        const { mainCtx, roomsCtx } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        const reformas = roomsCtx.rooms.imobiliaria.subRooms.reformas.actions;
        const buyPatio = reformas.find(a => a.upgradeId === 'patio');
        const buyPiscina = reformas.find(a => a.upgradeId === 'piscina');

        assert.equal(engine.time.rentCost, 150);

        engine.player.money = 1500;
        buyPatio.execute(engine);
        assert.equal(engine.time.rentCost, 200);

        buyPiscina.execute(engine);
        assert.equal(engine.time.rentCost, 300);
    });

    test('dia do aluguel (day % 7 === 0) cobra o rentCost atualizado e aplica Game Over quando insuficiente', () => {
        const { mainCtx, roomsCtx, elements } = setupGameContext();
        const buyPatio = roomsCtx.rooms.imobiliaria.subRooms.reformas.actions.find(
            a => a.upgradeId === 'patio'
        );

        const evictedEngine = new mainCtx.GameEngine('Alex');
        evictedEngine.player.money = 500;
        buyPatio.execute(evictedEngine);
        evictedEngine.time.day = 6;
        evictedEngine.time.hour = 23;
        evictedEngine.player.money = 199;
        evictedEngine.time.advanceTime(1, evictedEngine);

        assert.equal(evictedEngine.isGameOver, true);
        assert.equal(evictedEngine.player.money, 199);
        assert.match(elements.get('gameover-reason').innerText, /R\$ 200.*Dia 7/);

        elements.get('toast-container').innerHTML = '';
        const paidEngine = new mainCtx.GameEngine('Alex');
        paidEngine.player.money = 500;
        buyPatio.execute(paidEngine);
        paidEngine.time.day = 6;
        paidEngine.time.hour = 23;
        paidEngine.player.money = 200;
        paidEngine.time.advanceTime(1, paidEngine);

        assert.equal(paidEngine.isGameOver, false);
        assert.equal(paidEngine.player.money, 0);
        assert.match(elements.get('toast-container').innerHTML, /ALUGUEL PAGO!.*R\$ 200/);
    });

    test('GameEngine.fromSave recalcula rentCost a partir de player.houseUpgrades', () => {
        const { mainCtx } = setupGameContext();
        const engine = mainCtx.GameEngine.fromSave({
            player: {
                name: 'Alex',
                gender: 'masculino',
                energy: 80,
                maxEnergy: 100,
                hunger: 10,
                money: 500,
                clothes: 'casual',
                fat: 30,
                muscle: 40,
                isEmployed: false,
                taskQueue: 0,
                houseUpgrades: { patio: true, piscina: true }
            },
            time: { day: 3, hour: 12, minute: 0 },
            ownedOutfits: ['pijama', 'casual'],
            foodStock: {},
            location: { currentEnvironment: 'casa', currentSubRoom: 'quarto' }
        });

        assert.equal(engine.time.rentCost, 300);
    });

    test('updateUI atualiza #t-rent-cost com o valor de rentCost', () => {
        const { mainCtx, roomsCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        const buyPatio = roomsCtx.rooms.imobiliaria.subRooms.reformas.actions.find(
            a => a.upgradeId === 'patio'
        );

        engine.updateUI();
        assert.equal(elements.get('t-rent-cost').innerText, 150);

        engine.player.money = 300;
        buyPatio.execute(engine);
        assert.equal(elements.get('t-rent-cost').innerText, 200);
    });
});

describe('Cabeleireiro', () => {
    test('banheiro não possui mais a ação "🪞 Mudar Cabelo"', () => {
        const { roomsCtx } = setupGameContext();
        const hairAction = roomsCtx.rooms.casa.subRooms.banheiro.actions.find(
            a => a.label === '🪞 Mudar Cabelo'
        );
        assert.equal(hairAction, undefined);
    });

    test('changeLocation("cabeleireiro") bloqueia fora do horário (08h e 18h)', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        engine.player.clothes = 'casual';

        engine.time.hour = 8;
        engine.changeLocation('cabeleireiro');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.match(elements.get('toast-container').innerHTML, /CABELEIREIRO FECHADO/);

        engine.time.hour = 18;
        engine.changeLocation('cabeleireiro');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.match(elements.get('toast-container').innerHTML, /CABELEIREIRO FECHADO/);
    });

    test('changeLocation("cabeleireiro") bloqueia às 10h vestindo roupa inadequada ("pijama")', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        engine.time.hour = 10;
        engine.player.clothes = 'pijama';

        engine.changeLocation('cabeleireiro');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.match(elements.get('toast-container').innerHTML, /ENTRADA PROIBIDA/);
    });

    test('estabelecimentos comerciais bloqueiam "pijama" e "praia" (cabeleireiro, mercado, imobiliaria, petshop)', () => {
        for (const env of ['cabeleireiro', 'mercado', 'imobiliaria', 'petshop']) {
            for (const outfit of ['pijama', 'praia']) {
                const { mainCtx, elements } = setupGameContext();
                const engine = new mainCtx.GameEngine('Alex');
                engine.time.hour = 10;
                engine.player.clothes = outfit;

                engine.changeLocation(env);
                assert.equal(engine.currentEnvironment, 'casa', `${env} deveria bloquear ${outfit}`);
                assert.match(elements.get('toast-container').innerHTML, /ENTRADA PROIBIDA/);
            }
        }
    });

    test('changeLocation("cabeleireiro") permite entrar entre 09h e 17h59 vestindo "casual" e atualiza #room-title', () => {
        const { mainCtx, roomsCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        engine.player.clothes = 'casual';
        engine.time.hour = 9;

        engine.changeLocation('cabeleireiro');
        assert.equal(engine.currentEnvironment, 'cabeleireiro');
        assert.equal(engine.currentSubRoom, 'corte');
        assert.equal(elements.get('room-title').innerText, '💇 Cabeleireiro - Corte de Cabelo');
        assert.deepEqual(Object.keys(roomsCtx.rooms.cabeleireiro.subRooms), ['corte', 'tintura']);
    });

    test('sub-ambiente corte bloqueia estilo atual, saldo < R$ 40, trata desistência e aplica corte no sucesso mantendo hairColor', () => {
        let nextResult = [true, false];
        const calls = [];
        const { mainCtx, roomsCtx, elements } = setupGameContext({
            minigame: {
                openHaircutGame(targetStyle, hairColor, cb) {
                    calls.push({ targetStyle, hairColor });
                    cb(...nextResult);
                }
            }
        });
        const engine = new mainCtx.GameEngine('Alex', 'masculino', null, {
            hairStyle: 'curto',
            hairColor: 'castanho'
        });
        engine.time.hour = 10;

        const sameCut = roomsCtx.rooms.cabeleireiro.subRooms.corte.actions.find(
            a => a.label.includes('Curto')
        );
        const longCut = roomsCtx.rooms.cabeleireiro.subRooms.corte.actions.find(
            a => a.label.includes('Longo')
        );
        assert.ok(sameCut);
        assert.ok(longCut);

        engine.player.money = 100;
        sameCut.execute(engine);
        assert.equal(calls.length, 0);
        assert.equal(engine.player.money, 100);
        assert.equal(engine.time.hour, 10);
        assert.equal(engine.player.hairStyle, 'curto');
        assert.match(elements.get('toast-container').innerHTML, /já está com esse visual/);

        engine.player.money = 39;
        longCut.execute(engine);
        assert.equal(calls.length, 0);
        assert.equal(engine.player.money, 39);
        assert.equal(engine.time.hour, 10);
        assert.equal(engine.player.hairStyle, 'curto');
        assert.match(elements.get('toast-container').innerHTML, /Dinheiro insuficiente/);

        engine.player.money = 40;
        nextResult = [false, true];
        longCut.execute(engine);
        assert.equal(calls.length, 1);
        assert.deepEqual(calls[0], { targetStyle: 'longo', hairColor: 'castanho' });
        assert.equal(engine.player.money, 40);
        assert.equal(engine.time.hour, 10);
        assert.equal(engine.player.hairStyle, 'curto');
        assert.match(elements.get('toast-container').innerHTML, /desistiu do corte/);

        nextResult = [true, false];
        longCut.execute(engine);
        assert.equal(calls.length, 2);
        assert.deepEqual(calls[1], { targetStyle: 'longo', hairColor: 'castanho' });
        assert.equal(engine.player.money, 0);
        assert.equal(engine.time.hour, 11);
        assert.equal(engine.player.hairStyle, 'longo');
        assert.equal(engine.player.hairColor, 'castanho');
    });

    test('sub-ambiente tintura bloqueia cor atual, saldo < R$ 50, e aplica cor com saldo >= R$ 50 mantendo hairStyle', () => {
        const { mainCtx, roomsCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex', 'masculino', null, {
            hairStyle: 'longo',
            hairColor: 'castanho'
        });
        engine.time.hour = 11;

        const sameColor = roomsCtx.rooms.cabeleireiro.subRooms.tintura.actions.find(
            a => a.label.includes('Castanho')
        );
        const blondeColor = roomsCtx.rooms.cabeleireiro.subRooms.tintura.actions.find(
            a => a.label.includes('Loiro')
        );
        assert.ok(sameColor);
        assert.ok(blondeColor);

        engine.player.money = 100;
        sameColor.execute(engine);
        assert.equal(engine.player.money, 100);
        assert.equal(engine.time.hour, 11);
        assert.equal(engine.player.hairColor, 'castanho');
        assert.match(elements.get('toast-container').innerHTML, /já está com esse visual/);

        engine.player.money = 49;
        blondeColor.execute(engine);
        assert.equal(engine.player.money, 49);
        assert.equal(engine.time.hour, 11);
        assert.equal(engine.player.hairColor, 'castanho');
        assert.match(elements.get('toast-container').innerHTML, /Dinheiro insuficiente/);

        engine.player.money = 50;
        blondeColor.execute(engine);
        assert.equal(engine.player.money, 0);
        assert.equal(engine.time.hour, 12);
        assert.equal(engine.player.hairColor, 'loiro');
        assert.equal(engine.player.hairStyle, 'longo');
    });
});

describe('Níveis dos Cômodos da Casa e Evolução na Imobiliária', () => {
    test('todos os 6 cômodos da casa começam no nível 1 e navegação exibe (Nv. 1)', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');

        for (const roomId of ['sala', 'quarto', 'cozinha', 'banheiro', 'patio', 'piscina']) {
            assert.equal(engine.player.getRoomLevel(roomId), 1);
        }

        engine.renderSubRoomsNavigation();
        const navChildren = elements.get('subroom-nav-container').children;
        const salaBtn = navChildren.find(b => b.innerText.includes('Sala'));
        const patioBtn = navChildren.find(b => b.innerText.includes('Pátio'));
        assert.equal(salaBtn.innerText, 'Sala (Nv. 1)');
        assert.equal(patioBtn.innerText, '🔒 Pátio');
    });

    test('evoluir cômodo na Imobiliária custa R$ 200 (Nv. 2) e R$ 500 (Nv. 3), sobe aluguel e bloqueia nível máximo/cômodo bloqueado', () => {
        const { mainCtx, roomsCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        engine.time.hour = 10;
        engine.player.setClothes('casual');
        engine.player.money = 100;

        engine.changeLocation('imobiliaria', 'evolucao');
        const actionsBefore = elements.get('actions').children;
        const patioUpgradeBtn = actionsBefore.find(b => b.innerText.includes('Pátio'));
        assert.equal(patioUpgradeBtn.disabled, true);
        assert.match(patioUpgradeBtn.innerText, /\[Cômodo Bloqueado\]$/);

        // Sem dinheiro para evoluir Sala para Nv. 2 (R$ 200)
        roomsCtx.upgradeHouseRoom(engine, 'sala', 'Sala');
        assert.equal(engine.player.getRoomLevel('sala'), 1);
        assert.equal(engine.time.rentCost, 150);
        assert.match(elements.get('toast-container').innerHTML, /Dinheiro insuficiente/);

        // Com R$ 700, evolui Sala Nv. 1 -> 2 (R$ 200) e Nv. 2 -> 3 (R$ 500)
        engine.player.money = 700;
        roomsCtx.upgradeHouseRoom(engine, 'sala', 'Sala');
        assert.equal(engine.player.getRoomLevel('sala'), 2);
        assert.equal(engine.player.money, 500);
        assert.equal(engine.time.rentCost, 175);

        roomsCtx.upgradeHouseRoom(engine, 'sala', 'Sala');
        assert.equal(engine.player.getRoomLevel('sala'), 3);
        assert.equal(engine.player.money, 0);
        assert.equal(engine.time.rentCost, 200);

        engine.renderActions();
        const salaMaxBtn = elements.get('actions').children.find(b => b.innerText.includes('Sala'));
        assert.equal(salaMaxBtn.disabled, true);
        assert.match(salaMaxBtn.innerText, /\[Nível Máximo\]$/);
    });

    test('Save/Load preserva roomLevels e recalcula rentCost', () => {
        const saveCtx = loadScript(path.resolve('scripts/save.js'), { btoa, atob });
        const { mainCtx } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        engine.player.unlockHouseUpgrade('patio');
        engine.player.upgradeRoom('sala');
        engine.player.upgradeRoom('patio');
        engine.player.upgradeRoom('patio');
        engine.time.updateRentCost(engine.player);

        // base 150 + patio unlock 50 + sala nv2 (25) + patio nv3 (50) = 275
        assert.equal(engine.time.rentCost, 275);

        const serialized = saveCtx.exportSaveState(engine, [], { comida: [] });
        const parsed = saveCtx.importSaveState(serialized);
        const restored = mainCtx.GameEngine.fromSave(parsed);

        assert.equal(restored.player.getRoomLevel('sala'), 2);
        assert.equal(restored.player.getRoomLevel('patio'), 3);
        assert.equal(restored.player.getRoomLevel('quarto'), 1);
        assert.equal(restored.time.rentCost, 275);
    });
});

describe('Loja de Informática (Renda Passiva e Melhorias)', () => {
    test('Imobiliária vende Loja de Informática por R$ 2000, inicia com 1 PC Nível 1 e bloqueia sem saldo', () => {
        const { mainCtx, roomsCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');

        engine.changeLocation('loja_info');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.match(elements.get('toast-container').innerHTML, /LOJA NÃO ADQUIRIDA/);

        const buyStoreAction = roomsCtx.rooms.imobiliaria.subRooms.reformas.actions.find(
            a => a.isTechStorePurchase
        );
        assert.ok(buyStoreAction);

        engine.player.money = 1999;
        buyStoreAction.execute(engine);
        assert.equal(engine.player.techStore, null);
        assert.match(elements.get('toast-container').innerHTML, /Dinheiro insuficiente/);

        engine.player.money = 2000;
        buyStoreAction.execute(engine);
        assert.equal(engine.player.money, 0);
        assert.deepEqual(structuredClone(engine.player.techStore), { computers: 1, computerLevel: 1 });
        assert.equal(engine.player.getTechStoreDailyIncome(), 50);
        assert.equal(elements.get('nav-loja-info').style.display, 'inline-block');

        engine.time.hour = 10;
        engine.player.setClothes('casual');
        engine.changeLocation('imobiliaria', 'reformas');
        const storeBtn = elements.get('actions').children.find(b => b.innerText.includes('Loja de Informática'));
        assert.equal(storeBtn.disabled, true);
        assert.match(storeBtn.innerText, /\[Já Adquirida\]$/);
    });

    test('na própria Loja é possível comprar mais computadores, evoluir (Nv. 1->3) e gerar renda passiva diária', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        engine.player.buyTechStore();
        engine.player.money = 2500;

        engine.changeLocation('loja_info');
        assert.equal(engine.currentEnvironment, 'loja_info');

        // Comprar +1 computador (R$ 500) -> 2 PCs Nv. 1 = R$ 100/dia
        let actions = elements.get('actions').children;
        const buyPcBtn = actions.find(b => b.innerText.includes('Comprar Novo Computador'));
        buyPcBtn.onclick();
        assert.equal(engine.player.money, 2000);
        assert.equal(engine.player.techStore.computers, 2);
        assert.equal(engine.player.getTechStoreDailyIncome(), 100);

        // Evoluir computadores Nv. 1 -> 2 (R$ 600) -> 2 PCs Nv. 2 = R$ 200/dia
        actions = elements.get('actions').children;
        const upgradeBtn1 = actions.find(b => b.innerText.includes('Evoluir Computadores'));
        upgradeBtn1.onclick();
        assert.equal(engine.player.money, 1400);
        assert.equal(engine.player.techStore.computerLevel, 2);
        assert.equal(engine.player.getTechStoreDailyIncome(), 200);

        // Evoluir computadores Nv. 2 -> 3 (R$ 1200) -> 2 PCs Nv. 3 = R$ 300/dia
        actions = elements.get('actions').children;
        const upgradeBtn2 = actions.find(b => b.innerText.includes('Evoluir Computadores'));
        upgradeBtn2.onclick();
        assert.equal(engine.player.money, 200);
        assert.equal(engine.player.techStore.computerLevel, 3);
        assert.equal(engine.player.getTechStoreDailyIncome(), 300);

        actions = elements.get('actions').children;
        const maxBtn = actions.find(b => b.innerText.includes('Nível Máximo'));
        assert.equal(maxBtn.disabled, true);

        // Virada de dia credita renda passiva diária
        engine.time.day = 1;
        engine.time.hour = 23;
        engine.time.advanceTime(1, engine);
        assert.equal(engine.time.day, 2);
        assert.equal(engine.player.money, 500);
    });

    test('Save/Load preserva techStore', () => {
        const saveCtx = loadScript(path.resolve('scripts/save.js'), { btoa, atob });
        const { mainCtx } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        engine.player.buyTechStore();
        engine.player.addTechStoreComputer();
        engine.player.upgradeTechStoreComputers();

        const serialized = saveCtx.exportSaveState(engine, [], { comida: [] });
        const parsed = saveCtx.importSaveState(serialized);
        const restored = mainCtx.GameEngine.fromSave(parsed);

        assert.deepEqual(structuredClone(restored.player.techStore), {
            computers: 2,
            computerLevel: 2
        });
        assert.equal(restored.player.getTechStoreDailyIncome(), 200);
    });
});
