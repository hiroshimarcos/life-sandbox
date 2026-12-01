import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

export function loadScript(filePath, sandbox = {}) {
    const code = fs.readFileSync(filePath, 'utf8');
    const topLevelIdentifiers = [...code.matchAll(/^(?:class|const|function)\s+([a-zA-Z0-9_$]+)/gm)].map(m => m[1]);
    const unique = [...new Set(topLevelIdentifiers)].join(', ');
    const wrapped = `(function() {\n${code}\nreturn { ${unique} };\n})()`;
    return vm.runInNewContext(wrapped, sandbox);
}

export function setupGameContext(extraGlobals = {}) {
    const playerCtx = loadScript(path.resolve('scripts/player.js'), {});
    const timeCtx = loadScript(path.resolve('scripts/time.js'), {});
    const marketCtx = loadScript(path.resolve('scripts/market.js'), {
        wardrobeOptions: playerCtx.wardrobeOptions
    });
    const roomsCtx = loadScript(path.resolve('scripts/rooms.js'), { ...extraGlobals });

    const elements = new Map();
    const getEl = (id) => {
        if (!elements.has(id)) {
            elements.set(id, {
                id,
                innerText: '',
                _innerHTML: '',
                get innerHTML() {
                    if (this._innerHTML) return this._innerHTML;
                    return this.children.map(c => c.innerHTML).join('\n');
                },
                set innerHTML(val) {
                    this._innerHTML = val;
                    if (val === '') this.children = [];
                },
                style: {},
                scrollTop: 0,
                scrollHeight: 0,
                children: [],
                appendChild(child) {
                    this.children.push(child);
                }
            });
        }
        return elements.get(id);
    };

    const mainCtx = loadScript(path.resolve('scripts/main.js'), {
        Player: playerCtx.Player,
        TimeSystem: timeCtx.TimeSystem,
        wardrobeOptions: playerCtx.wardrobeOptions,
        market: marketCtx.market,
        rooms: roomsCtx.rooms,
        interactWithPet: roomsCtx.interactWithPet,
        document: {
            getElementById: getEl,
            createElement: () => ({
                className: '',
                innerText: '',
                _innerHTML: '',
                get innerHTML() {
                    return this._innerHTML || this.children.map(c => c.innerHTML).join('');
                },
                set innerHTML(val) {
                    this._innerHTML = val;
                },
                style: {},
                disabled: false,
                onclick: null,
                children: [],
                appendChild(child) {
                    this.children.push(child);
                }
            })
        },
        ...extraGlobals
    });

    return { mainCtx, roomsCtx, elements };
}
