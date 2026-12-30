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
                    /^(?:background-color:\s*(?:#[0-9a-f]{6}|transparent)|border-image:\s*url\("island-(?:light|dark)\.svg"\) 36|box-shadow:\s*none|border-radius:\s*[\d.em ]+)$/);
            }
        }
    }
});

test('both themes use the same scalable shoulders, with a matching fallback', () => {
    const paths = [];
    for (const theme of ['dark', 'light']) {
        const css = read('stylesheet-' + theme + '.css');
        const file = 'island-' + theme + '.svg';
        assert.ok(css.includes('border-image: url("' + file + '") 36;'));
        const svg = read(file);
        assert.ok(svg.includes('viewBox="0 0 80 80"'));
        const color = css.match(/background-color: (#[0-9a-f]{6});/)[1];
        assert.ok(svg.includes('fill="' + color + '"'));
        const path = svg.match(/ d="([^"]+)"/)[1].replace(/\s+/g, ' ');
        assert.match(path, /^M0 0 H80 C73 0 71 7 71 14 /);
        assert.match(path, /V14 C9 7 7 0 0 0 Z$/);
        paths.push(path);
    }
    assert.equal(paths[0], paths[1]);
});
