import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadScript, setupGameContext } from './helpers.js';

describe('Pet Shop', () => {
    test('changeLocation("petshop") bloqueia às 08h e às 18h (fora do horário 09h-18h)', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        engine.player.setClothes('casual');

        engine.time.hour = 8;
        engine.changeLocation('petshop');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.match(elements.get('toast-container').innerHTML, /PET SHOP FECHADO/);

        elements.get('toast-container').innerHTML = '';
        engine.time.hour = 18;
        engine.changeLocation('petshop');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.match(elements.get('toast-container').innerHTML, /PET SHOP FECHADO/);
    });

    test('changeLocation("petshop") bloqueia às 10h vestindo roupa inadequada ("pijama")', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');

        engine.time.hour = 10;
        engine.player.setClothes('pijama');
        engine.changeLocation('petshop');

        assert.equal(engine.currentEnvironment, 'casa');
        assert.match(elements.get('toast-container').innerHTML, /ENTRADA PROIBIDA/);
    });

    test('changeLocation("petshop") permite entrar entre 09h e 17h59 vestindo "casual" e atualiza #room-title', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');

        engine.time.hour = 9;
        engine.player.setClothes('casual');
        engine.changeLocation('petshop');

        assert.equal(engine.currentEnvironment, 'petshop');
        assert.equal(elements.get('room-title').innerText, '🐾 Pet Shop - Balcão');
    });

    test('petshop possui os 4 sub-ambientes: balcao, vitrine, loja e banho_tosa', () => {
        const { roomsCtx } = setupGameContext();
        assert.deepEqual(
            Object.keys(roomsCtx.rooms.petshop.subRooms),
            ['balcao', 'vitrine', 'loja', 'banho_tosa']
        );
    });

    test('balcao: brincar com os filhotinhos recupera 5 de energia e avança 0.5h', () => {
        const { mainCtx, roomsCtx } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        const playAction = roomsCtx.rooms.petshop.subRooms.balcao.actions[0];

        engine.player.energy = 0;
        engine.time.hour = 10;
        engine.time.minute = 0;

        playAction.execute(engine);

        assert.equal(engine.player.energy, 5);
        assert.equal(engine.time.hour, 10);
        assert.equal(engine.time.minute, 30);

        engine.player.energy = 98;
        playAction.execute(engine);
        assert.equal(engine.player.energy, 100);
        assert.equal(engine.time.hour, 11);
        assert.equal(engine.time.minute, 0);
    });

    test('vitrine: adota cachorro ou gato com nome personalizado, bloqueia sem saldo e bloqueia segundo pet', () => {
        const promptNames = ['Thor', 'Luna'];
        const { mainCtx, roomsCtx, elements } = setupGameContext({
            prompt: () => promptNames.shift() || ''
        });
        const engine = new mainCtx.GameEngine('Alex');
        const [adoptDog, adoptCat] = roomsCtx.rooms.petshop.subRooms.vitrine.actions;

        engine.player.money = 200;
        adoptDog.execute(engine);
        assert.equal(engine.player.pet, null);
        assert.match(elements.get('toast-container').innerHTML, /Dinheiro insuficiente/);

        engine.player.money = 600;
        adoptDog.execute(engine);
        assert.equal(engine.player.money, 300);
        assert.equal(engine.player.pet.type, 'Cachorro');
        assert.equal(engine.player.pet.name, 'Thor');

        adoptCat.execute(engine);
        assert.equal(engine.player.money, 300);
        assert.equal(engine.player.pet.type, 'Cachorro');
        assert.match(elements.get('toast-container').innerHTML, /já possui um pet/);

        const catContext = setupGameContext({ prompt: () => 'Mimi' });
        const catEngine = new catContext.mainCtx.GameEngine('Alex');
        catEngine.player.money = 300;
        catContext.roomsCtx.rooms.petshop.subRooms.vitrine.actions[1].execute(catEngine);
        assert.equal(catEngine.player.money, 50);
        assert.equal(catEngine.player.pet.type, 'Gato');
        assert.equal(catEngine.player.pet.name, 'Mimi');
    });

    test('loja: bloqueia sem pet e permite comprar ração, roupa e acessório após adoção', () => {
        const { mainCtx, roomsCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        const [buyFood, buyOutfit, buyAccessory] = roomsCtx.rooms.petshop.subRooms.loja.actions;

        engine.player.money = 200;
        buyFood.execute(engine);
        assert.equal(engine.player.money, 200);
        assert.match(elements.get('toast-container').innerHTML, /precisa adotar um pet/);

        engine.player.adoptPet('Cachorro', 'Rex');
        buyFood.execute(engine);
        buyOutfit.execute(engine);
        buyAccessory.execute(engine);

        assert.equal(engine.player.money, 75);
        assert.equal(engine.player.pet.foodStock, 1);
        assert.equal(engine.player.pet.outfit, 'Colete Pet');
        assert.equal(engine.player.pet.accessory, 'Coleira Estilosa');
    });

    test('banho_tosa: bloqueia sem pet e aumenta higiene e felicidade (clamped 0-100) com pet adotado', () => {
        const { mainCtx, roomsCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        const bathAction = roomsCtx.rooms.petshop.subRooms.banho_tosa.actions[0];

        engine.player.money = 100;
        bathAction.execute(engine);
        assert.equal(engine.player.money, 100);
        assert.match(elements.get('toast-container').innerHTML, /precisa ter um pet/);

        engine.player.adoptPet('Gato', 'Mimi');
        engine.player.pet.hygiene = 80;
        engine.player.pet.happiness = 95;
        const initialHour = engine.time.hour;

        bathAction.execute(engine);

        assert.equal(engine.player.money, 60);
        assert.equal(engine.time.hour, initialHour + 1);
        assert.equal(engine.player.pet.hygiene, 100);
        assert.equal(engine.player.pet.happiness, 100);
    });

    test('painel #pet-status-panel, renamePet, feedPet e desgaste proporcional em advanceTime', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');

        assert.equal(elements.get('pet-status-panel').style.display, 'none');

        engine.player.adoptPet('Cachorro', 'Bolinha');
        engine.updateUI();

        assert.equal(elements.get('pet-status-panel').style.display, 'block');
        assert.equal(elements.get('pet-name').innerText, 'Cachorro - Bolinha');
        assert.equal(elements.get('pet-energy-bar').value, 100);
        assert.equal(elements.get('pet-energy-bar').style.accentColor, 'hsl(120, 75%, 45%)');
        assert.equal(elements.get('pet-energy-val').innerText, 100);
        assert.equal(elements.get('pet-hunger-bar').value, 100);
        assert.equal(elements.get('pet-hunger-bar').style.accentColor, 'hsl(120, 75%, 45%)');
        assert.equal(elements.get('pet-hunger-val').innerText, 100);
        assert.equal(elements.get('pet-hygiene-bar').value, 100);
        assert.equal(elements.get('pet-hygiene-bar').style.accentColor, 'hsl(120, 75%, 45%)');
        assert.equal(elements.get('pet-hygiene-val').innerText, 100);
        assert.equal(elements.get('pet-happiness-bar').value, 100);
        assert.equal(elements.get('pet-happiness-bar').style.accentColor, 'hsl(120, 75%, 45%)');
        assert.equal(elements.get('pet-happiness-val').innerText, 100);

        engine.renamePet('Thor');
        assert.equal(engine.player.pet.name, 'Thor');
        assert.equal(elements.get('pet-name').innerText, 'Cachorro - Thor');

        engine.time.advanceTime(5, engine);
        assert.equal(engine.player.pet.hunger, 10);
        assert.equal(engine.player.pet.energy, 95);
        assert.equal(engine.player.pet.hygiene, 95);
        assert.equal(engine.player.pet.happiness, 95);

        engine.feedPet();
        assert.match(elements.get('toast-container').innerHTML, /não tem ração/);

        engine.player.pet.foodStock = 2;
        engine.player.pet.hunger = 40;
        engine.player.pet.happiness = 80;
        engine.feedPet();

        assert.equal(engine.player.pet.foodStock, 1);
        assert.equal(engine.player.pet.hunger, 10);
        assert.equal(engine.player.pet.happiness, 85);
        assert.equal(elements.get('pet-hunger-bar').value, 90);
        assert.equal(elements.get('pet-hunger-val').innerText, 90);
        assert.equal(elements.get('pet-hunger-bar').style.accentColor, 'hsl(108, 75%, 45%)');
        assert.equal(elements.get('pet-happiness-val').innerText, 85);

        engine.player.pet.energy = 0;
        engine.player.pet.hunger = 100;
        engine.player.pet.hygiene = 0;
        engine.player.pet.happiness = 0;
        engine.updateUI();

        assert.equal(elements.get('pet-energy-bar').style.accentColor, 'hsl(0, 75%, 45%)');
        assert.equal(elements.get('pet-hunger-bar').value, 0);
        assert.equal(elements.get('pet-hunger-val').innerText, 0);
        assert.equal(elements.get('pet-hunger-bar').style.accentColor, 'hsl(0, 75%, 45%)');
        assert.equal(elements.get('pet-hygiene-bar').style.accentColor, 'hsl(0, 75%, 45%)');
        assert.equal(elements.get('pet-happiness-bar').style.accentColor, 'hsl(0, 75%, 45%)');
    });

    test('Save/Load (exportSaveState e GameEngine.fromSave) preserva player.pet e petShopBanUntilDay', () => {
        const saveCtx = loadScript(path.resolve('scripts/save.js'), { btoa, atob });
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');

        engine.player.adoptPet('Gato', 'Mimi');
        engine.player.pet.energy = 72;
        engine.player.pet.hunger = 28;
        engine.player.pet.hygiene = 64;
        engine.player.pet.happiness = 88;
        engine.player.pet.foodStock = 3;
        engine.player.pet.outfit = 'Colete Pet';
        engine.player.pet.accessory = 'Coleira Estilosa';
        engine.player.petShopBanUntilDay = 12;

        const code = saveCtx.exportSaveState(engine, [], { comida: [] });
        const saveData = saveCtx.importSaveState(code);
        const restored = mainCtx.GameEngine.fromSave(saveData);

        const validColors = ['Amarelo Escuro', 'Castanho', 'Laranja', 'Marrom', 'Preto', 'Branco', 'Cinza'];
        assert.equal(validColors.includes(engine.player.pet.color), true);

        assert.deepEqual(structuredClone(restored.player.pet), {
            type: 'Gato',
            name: 'Mimi',
            color: engine.player.pet.color,
            energy: 72,
            hunger: 28,
            hygiene: 64,
            happiness: 88,
            foodStock: 3,
            outfit: 'Colete Pet',
            accessory: 'Coleira Estilosa'
        });
        assert.equal(restored.player.petShopBanUntilDay, 12);
        assert.equal(elements.get('pet-status-panel').style.display, 'block');
        assert.equal(elements.get('pet-name').innerText, 'Gato - Mimi');

        // Save antigo sem petShopBanUntilDay aplica fallback 0
        delete saveData.player.petShopBanUntilDay;
        const legacyRestored = mainCtx.GameEngine.fromSave(saveData);
        assert.equal(legacyRestored.player.petShopBanUntilDay, 0);
    });
});

describe('Interações com o Pet (Painel e Pátio)', () => {
    test('sala não possui "🐾 Fazer Carinho no Pet", patio oculta ação sem pet e desabilita #pet-petting-btn / patio quando pet sem energia', () => {
        const { mainCtx, roomsCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        engine.player.unlockHouseUpgrade('patio');

        assert.equal(
            roomsCtx.rooms.casa.subRooms.sala.actions.some(a => a.label.includes('Fazer Carinho')),
            false
        );

        // Sem pet na sala
        engine.changeLocation('casa', 'sala');
        let buttons = elements.get('actions').children;
        assert.equal(buttons.some(b => b.innerText.includes('🐾 Fazer Carinho no Pet')), false);

        // Sem pet no patio
        engine.changeLocation('casa', 'patio');
        buttons = elements.get('actions').children;
        assert.equal(buttons.some(b => b.innerText.includes('🎾 Brincar com o Pet')), false);

        // Com pet adotado e energia suficiente
        engine.player.adoptPet('Cachorro', 'Rex');
        engine.changeLocation('casa', 'sala');
        assert.equal(
            elements.get('actions').children.some(b => b.innerText.includes('🐾 Fazer Carinho no Pet')),
            false
        );
        assert.equal(elements.get('pet-petting-btn').disabled, false);

        engine.changeLocation('casa', 'patio');
        let playBtn = elements.get('actions').children.find(b => b.innerText.includes('🎾 Brincar com o Pet'));
        assert.ok(playBtn);
        assert.equal(playBtn.disabled, false);

        // Com pet.energy < 5, #pet-petting-btn fica desabilitado
        engine.player.pet.energy = 4;
        engine.updateUI();
        assert.equal(elements.get('pet-petting-btn').disabled, true);

        // Com pet.energy < 15 no patio
        engine.player.pet.energy = 14;
        engine.changeLocation('casa', 'patio');
        playBtn = elements.get('actions').children.find(b => b.innerText.includes('🎾 Brincar com o Pet'));
        assert.ok(playBtn);
        assert.equal(playBtn.disabled, true);
        assert.match(playBtn.innerText, / - \[Pet Sem Energia\]$/);
    });

    test('togglePetMenu e closePetMenu controlam visibilidade de #pet-settings-menu', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        const menu = elements.get('pet-settings-menu');
        menu.style.display = 'none';

        // Sem pet não abre
        engine.togglePetMenu();
        assert.equal(menu.style.display, 'none');

        engine.player.adoptPet('Cachorro', 'Rex');
        engine.togglePetMenu();
        assert.equal(menu.style.display, 'flex');

        engine.togglePetMenu();
        assert.equal(menu.style.display, 'none');

        engine.togglePetMenu();
        assert.equal(menu.style.display, 'flex');
        engine.closePetMenu();
        assert.equal(menu.style.display, 'none');
    });

    test('game.petPet() abre minigame, recupera energia, avança 0.5h, aumenta felicidade e bloqueia sem energia do pet', () => {
        const { mainCtx, elements } = setupGameContext({
            minigame: {
                openPettingGame: (_pet, cb) => cb(true, false)
            }
        });
        const engine = new mainCtx.GameEngine('Alex');

        engine.player.adoptPet('Gato', 'Mimi');
        engine.player.energy = 80;
        engine.player.pet.energy = 60;
        engine.player.pet.happiness = 50;
        engine.time.hour = 9;
        engine.time.minute = 0;

        engine.petPet();

        assert.equal(engine.player.energy, 85);
        assert.equal(engine.time.hour, 9);
        assert.equal(engine.time.minute, 30);
        // advanceTime(0.5): pet.energy -0.5 e pet.happiness -0.5; interação: -5 energia, +15 felicidade
        assert.equal(engine.player.pet.energy, 54.5);
        assert.equal(engine.player.pet.happiness, 64.5);

        // Permite fazer carinho mesmo com energia do jogador baixa (< 5)
        engine.player.energy = 4;
        engine.petPet();
        assert.equal(engine.player.energy, 9);
        assert.equal(engine.time.hour, 10);
        assert.equal(engine.time.minute, 0);
        assert.equal(engine.player.pet.energy, 49);
        assert.equal(engine.player.pet.happiness, 79);

        // Bloqueia sem alteração de estado se pet não tiver energia suficiente
        engine.player.energy = 50;
        engine.player.pet.energy = 4;
        engine.petPet();
        assert.equal(engine.player.energy, 50);
        assert.equal(engine.time.hour, 10);
        assert.equal(engine.time.minute, 0);
        assert.equal(engine.player.pet.energy, 4);
        assert.equal(engine.player.pet.happiness, 79);
        assert.match(elements.get('toast-container').innerHTML, /está sem energia/);
    });

    test('🎾 Brincar com o Pet no patio exige patio desbloqueado e pet adotado, consome energia, avança 1h e aumenta felicidade', () => {
        const { mainCtx, roomsCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');
        const playAction = roomsCtx.rooms.casa.subRooms.patio.actions.find(
            a => a.label === '🎾 Brincar com o Pet'
        );
        assert.ok(playAction);

        // Sem patio desbloqueado: acesso ao pátio bloqueado
        engine.changeLocation('casa', 'patio');
        assert.equal(engine.currentSubRoom, 'quarto');

        // Com patio desbloqueado, mas sem pet: bloqueia execução
        engine.player.unlockHouseUpgrade('patio');
        engine.changeLocation('casa', 'patio');
        assert.equal(engine.currentSubRoom, 'patio');
        engine.player.energy = 80;
        engine.time.hour = 10;
        playAction.execute(engine);
        assert.equal(engine.player.energy, 80);
        assert.equal(engine.time.hour, 10);
        assert.match(elements.get('toast-container').innerHTML, /precisa adotar um pet/);

        // Com patio desbloqueado e pet adotado
        engine.player.adoptPet('Cachorro', 'Thor');
        engine.player.pet.energy = 70;
        engine.player.pet.happiness = 50;

        playAction.execute(engine);

        assert.equal(engine.player.energy, 65);
        assert.equal(engine.time.hour, 11);
        assert.equal(engine.time.minute, 0);
        // advanceTime(1): pet.energy -1 e pet.happiness -1; interação: -15 energia, +25 felicidade
        assert.equal(engine.player.pet.energy, 54);
        assert.equal(engine.player.pet.happiness, 74);
    });

    test('passagem de dia restaura a energia do pet', () => {
        const { mainCtx } = setupGameContext();
        const engine = new mainCtx.GameEngine('Ana', 'feminino');

        engine.player.adoptPet('Cachorro', 'Rex');
        engine.player.pet.energy = 0;
        engine.time.hour = 23;
        engine.time.minute = 0;

        engine.time.advanceTime(2, engine);

        assert.equal(engine.time.day, 2);
        assert.equal(engine.player.pet.energy, 98);
    });

    test('log converte **texto** em <strong>texto</strong> sem manter asteriscos', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Ana', 'feminino');

        engine.log('🍖 Você alimentou **Rex**! (**Bônus**)');

        const html = elements.get('toast-container').innerHTML;
        assert.match(html, /<strong>Rex<\/strong>/);
        assert.match(html, /<strong>Bônus<\/strong>/);
        assert.doesNotMatch(html, /\*\*/);
    });

    test('log cria notificações toast empilhadas no topo, permite fechar e fecha após 3s (sem #log)', () => {
        const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
        const css = fs.readFileSync(path.resolve('style.css'), 'utf8');
        assert.doesNotMatch(html, /id="log"/);
        assert.match(html, /id="toast-container"/);
        assert.match(css, /\.toast-container\s*\{[^}]*position:\s*fixed;\s*top:\s*0;\s*left:\s*0;\s*width:\s*100%/);
        assert.match(css, /\.toast\s*\{[^}]*position:\s*absolute;\s*top:\s*0;\s*left:\s*0;\s*width:\s*100%/);

        const scheduled = [];
        const cleared = [];
        const { mainCtx, elements } = setupGameContext({
            setTimeout: (fn, delay) => {
                const id = scheduled.length + 1;
                scheduled.push({ id, fn, delay });
                return id;
            },
            clearTimeout: (id) => cleared.push(id)
        });
        const engine = new mainCtx.GameEngine('Ana', 'feminino');
        const container = elements.get('toast-container');
        container.innerHTML = '';
        scheduled.length = 0;

        engine.log('Primeira mensagem');
        engine.log('Segunda mensagem');

        assert.equal(container.children.length, 2);
        assert.equal(scheduled.length, 2);
        assert.equal(scheduled[0].delay, 3000);
        assert.equal(scheduled[1].delay, 3000);

        // Fecha manualmente a segunda notificação (topo da pilha)
        const secondToast = container.children[1];
        const closeBtn = secondToast.children.find(c => c.className === 'toast-close');
        assert.ok(closeBtn);
        closeBtn.onclick();
        assert.equal(container.children.length, 1);
        assert.equal(cleared.includes(2), true);

        // Primeira notificação fecha automaticamente após 3s
        scheduled[0].fn();
        assert.equal(container.children.length, 0);
    });
});

describe('Abandono, Recolhimento e Banimento do Pet Shop', () => {
    test('abandonPet(false) cancela e mantém o pet sem banimento', () => {
        const { mainCtx } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');

        engine.player.adoptPet('Cachorro', 'Rex');
        engine.time.day = 3;
        engine.abandonPet(false);

        assert.ok(engine.player.pet);
        assert.equal(engine.player.pet.name, 'Rex');
        assert.equal(engine.player.petShopBanUntilDay, 0);
    });

    test('abandonPet(true) remove pet, aplica banimento de 7 dias, exibe mensagem triste e expulsa do petshop', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');

        engine.time.day = 4;
        engine.time.hour = 10;
        engine.player.setClothes('casual');
        engine.changeLocation('petshop');
        assert.equal(engine.currentEnvironment, 'petshop');

        engine.player.adoptPet('Gato', 'Mimi');
        elements.get('toast-container').innerHTML = '';
        engine.abandonPet(true);

        assert.equal(engine.player.pet, null);
        assert.equal(engine.player.petShopBanUntilDay, 11);
        assert.equal(engine.currentEnvironment, 'casa');
        assert.equal(engine.currentSubRoom, 'sala');
        assert.match(elements.get('toast-container').innerHTML, /Você abandonou <strong>Mimi<\/strong>/);
    });

    test('pet com hunger >= 100 após advanceTime é recolhido pelo Pet Shop e bane jogador por 7 dias', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');

        engine.time.day = 2;
        engine.player.adoptPet('Cachorro', 'Thor');
        engine.player.pet.hunger = 98;
        elements.get('toast-container').innerHTML = '';

        // advanceTime(1) aumenta hunger do pet em +2 (atinge 100) e chama checkStatusConditions
        engine.time.advanceTime(1, engine);

        assert.equal(engine.player.pet, null);
        assert.equal(engine.player.petShopBanUntilDay, 9);
        assert.match(elements.get('toast-container').innerHTML, /PET RECOLHIDO/);
        assert.match(elements.get('toast-container').innerHTML, /desmaiou de fome/);
    });

    test('pet com hygiene <= 0 após advanceTime é recolhido pelo Pet Shop e bane jogador por 7 dias', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');

        engine.time.day = 5;
        engine.player.adoptPet('Gato', 'Luna');
        engine.player.pet.hygiene = 1;
        elements.get('toast-container').innerHTML = '';

        // advanceTime(1) reduz hygiene do pet em -1 (atinge 0) e chama checkStatusConditions
        engine.time.advanceTime(1, engine);

        assert.equal(engine.player.pet, null);
        assert.equal(engine.player.petShopBanUntilDay, 12);
        assert.match(elements.get('toast-container').innerHTML, /PET RECOLHIDO/);
        assert.match(elements.get('toast-container').innerHTML, /falta de higiene/);
    });

    test('changeLocation("petshop") bloqueia enquanto time.day < petShopBanUntilDay e libera após 7 dias', () => {
        const { mainCtx, elements } = setupGameContext();
        const engine = new mainCtx.GameEngine('Alex');

        engine.player.setClothes('casual');
        engine.time.hour = 10;
        engine.time.day = 3;
        engine.player.petShopBanUntilDay = 10;

        engine.changeLocation('petshop');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.match(elements.get('toast-container').innerHTML, /ENTRADA BLOQUEADA/);

        elements.get('toast-container').innerHTML = '';
        engine.time.day = 9;
        engine.changeLocation('petshop');
        assert.equal(engine.currentEnvironment, 'casa');
        assert.match(elements.get('toast-container').innerHTML, /ENTRADA BLOQUEADA/);

        engine.time.day = 10;
        engine.changeLocation('petshop');
        assert.equal(engine.currentEnvironment, 'petshop');
    });
});
