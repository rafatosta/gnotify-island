// Run with node --test tests/island.mjs
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {test} from 'node:test';

const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const stripComments = text => text.replace(/\/\*[\s\S]*?\*\//g, '');

test('no JavaScript hooks, extra modules or custom notification handling', () => {
    const scripts = readdirSync(root).filter(name => name.endsWith('.js'));
    assert.deepEqual(scripts, ['extension.js']);
    const source = read('extension.js').replace(/^\s*\/\/.*$/gm, '').replace(/\s/g, '');
    assert.equal(source,
        "import{Extension}from'resource:///org/gnome/shell/extensions/extension.js';" +
        'exportdefaultclassGNotifyIslandextendsExtension{enable(){}disable(){}}');
});

test('only paint the native on-screen banner, without changing layout or input', () => {
    const styles = readdirSync(root).filter(name => name.endsWith('.css')).sort();
    assert.deepEqual(styles, ['stylesheet-dark.css', 'stylesheet-light.css', 'stylesheet.css']);
    for (const name of styles) {
        const css = stripComments(read(name));
        const rules = [...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)];
        assert.equal(rules.length, name === 'stylesheet.css' ? 1 : 2);
        assert.equal(rules.map(rule => rule[0]).join('').trim(), css.trim());
        for (const [, selector, body] of rules) {
            assert.match(selector.trim(), /^#notification-container(?: \.notification-banner)?$/);
            const declarations = body.split(';').map(s => s.trim()).filter(Boolean);
            assert.ok(declarations.length);
            for (const declaration of declarations) {
                assert.match(declaration,
                    /^(?:background-color:\s*(?:#[0-9a-f]{6}|transparent)|border-radius:\s*[\d.em ]+)$/);
            }
        }
    }
});
