// Run with node --test tests/island.mjs. These actors simulate GNOME's
// banner lifecycle, not the compositor or actual pointer events.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../extension.js', import.meta.url), 'utf8')
    .replace(/^import .*;$/gm, '').replace('export default class', 'class');

class Actor {
    constructor(props = {}) {
        this.children = [];
        this.listeners = new Map();
        this.clutter_text = {};
        this.visible = true;
        Object.assign(this, props);
        this.classes = new Set([this.style_class]);
    }
    connect(name, callback) {
        const id = Symbol(name);
        this.listeners.set(id, {name, callback});
        return id;
    }
    disconnect(id) { assert.ok(this.listeners.delete(id)); }
    emit(event, ...args) {
        for (const {name, callback} of this.listeners.values()) {
            if (event === name)
                callback(this, ...args);
        }
    }
    insert(child, index) {
        assert.ok(!child.parent);
        this.children.splice(index, 0, child);
        child.parent = this;
        this.emit('child-added', child);
        return child;
    }
    append(style, props) {
        return this.insert(new Actor({style_class: style, ...props}), this.children.length);
    }
    insert_child_above(child, sibling) { this.insert(child, this.children.indexOf(sibling) + 1); }
    insert_child_below(child, sibling) { this.insert(child, this.children.indexOf(sibling)); }
    get_child() { return this.children[0]; }
    get_children() { return this.children.slice(); }
    has_style_class_name(style) { return this.classes.has(style); }
    add_style_class_name(style) { this.classes.add(style); }
    remove_style_class_name(style) { this.classes.delete(style); }
    get_theme_node() {
        return {get_foreground_color: () => ({red: 255, green: 255, blue: 255})};
    }
    show() { this.visible = true; }
    hide() { this.visible = false; }
    destroy() {
        this.emit('destroy');
        this.listeners.clear();
        for (const child of this.get_children())
            child.destroy();
        if (this.parent)
            this.parent.children.splice(this.parent.children.indexOf(this), 1);
        this.parent = null;
    }
}

function session() {
    const bin = new Actor({hover: false});
    bin.setHover = hover => {
        if (bin.hover === hover)
            return;
        bin.hover = hover;
        bin.emit('notify::hover');
    };
    const panel = new Actor();
    const tray = {_bannerBin: bin};
    const env = {
        Main: {messageTray: tray, panel}, Extension: class {}, Urgency: {CRITICAL: 3},
        St: {DrawingArea: Actor, Label: Actor},
        Clutter: {ActorAlign: {CENTER: 2, FILL: 0}}, Pango: {EllipsizeMode: {END: 3}},
        console: {error: (message, error) => { throw error; }},
    };
    const extension = vm.runInNewContext(source + '\nnew GNotifyIsland()', env);
    extension.enable();
    function notify({unknown = false, expanded = false} = {}) {
        const banner = new Actor({title: 'Reunião\n em 10 minutos', expanded,
            notification: {urgency: 1, source: {title: 'Calendário', policy: {forceExpanded: false}}}});
        const box = banner.append('box');
        const header = box.append('message-header');
        const icon = header.append('message-source-icon');
        const metadata = header.append('message-header-content');
        header.append('message-expand-button', {visible: false});
        const close = header.append('message-close-button');
        const body = box.append(unknown ? 'other' : 'message-box');
        const actions = box.append('message-action-bin', {visible: expanded});
        banner.expand = () => {
            if (banner.expanded)
                return;
            banner.expanded = true;
            actions.show();
            banner.emit('expanded');
        };
        banner.unexpand = animate => {
            assert.equal(animate, false);
            actions.hide();
            banner.expanded = false;
            banner.emit('unexpanded');
        };
        tray._banner = banner;
        bin.insert(banner, 0);
        return {banner, header, icon, metadata, close, body, actions};
    }
    return {bin, panel, extension, notify};
}

test('one-line summary keeps the original icon and close button; Shell expands it', () => {
    const {bin, extension, notify} = session();
    const {banner, header, icon, metadata, close, body, actions} = notify();
    const visible = () => header.get_children().filter(c => c.visible);
    const label = visible()[1];
    assert.deepEqual(visible(), [icon, label, close]);
    assert.equal(label.text, 'Reunião em 10 minutos');
    assert.equal(label.clutter_text.ellipsize, 3);
    assert.equal(label.reactive, false);
    assert.ok(!body.visible && !actions.visible);
    assert.equal(bin.children[1], banner);
    assert.equal(bin.children[0].reactive, false);
    assert.equal(bin.children[0].can_focus, false);
    banner.title = 'Novo <título>';
    banner.emit('notify::title');
    assert.equal(label.text, banner.title);
    banner.title = '';
    banner.emit('notify::title');
    assert.equal(label.text, 'Calendário');
    bin.setHover(true);
    banner.expand();
    assert.deepEqual(visible(), [icon, metadata, close]);
    assert.ok(body.visible && actions.visible && !label.visible);
    assert.equal(close.listeners.size, 0);
    extension.disable();
    assert.ok(!label.parent && body.visible && actions.visible && metadata.visible);
    assert.deepEqual(bin.children, [banner]);
    assert.equal(banner.listeners.size, 0);
});

test('leaving returns to one line and rapid re-entry uses the same controls', () => {
    const {bin, extension, notify} = session();
    const {banner, header, icon, close, metadata, body, actions} = notify();
    const label = header.get_children().find(c => c.has_style_class_name('gni-title'));
    const listeners = banner.listeners.size;
    for (let n = 0; n < 20; n++) {
        bin.setHover(true);
        assert.ok(label.visible); // Wait for GNOME to expand.
        banner.expand();
        banner.title = 'Minutos restantes ' + (20 - n);
        banner.emit('notify::title');
        close.emit('notify::hover');
        assert.ok(body.visible && metadata.visible && actions.visible && !label.visible);
        bin.setHover(false);
        assert.ok(!banner.expanded && !body.visible && !metadata.visible && !actions.visible);
        assert.deepEqual(header.get_children().filter(c => c.visible), [icon, label, close]);
        assert.equal(label.text, banner.title);
        assert.equal(banner.listeners.size, listeners);
    }
    extension.disable();
    assert.ok(body.visible && metadata.visible && !actions.visible);
    assert.equal(bin.listeners.size, 0);
});

test('keyboard, critical and forced expansions survive pointer exit', () => {
    const {bin, extension, notify} = session();
    for (const mode of ['keyboard', 'critical', 'forced']) {
        const {banner, body, actions} = notify();
        if (mode === 'critical')
            banner.notification.urgency = 3;
        if (mode === 'forced')
            banner.notification.source.policy.forceExpanded = true;
        if (mode !== 'keyboard')
            bin.setHover(true);
        banner.expand();
        bin.setHover(true);
        bin.setHover(false);
        assert.ok(banner.expanded && body.visible && actions.visible);
        banner.destroy();
    }
    extension.disable();
});

test('an alert expiring under the pointer leaves no stale hover callback', () => {
    const {bin, extension, notify} = session();
    const first = notify();
    bin.setHover(true);
    first.banner.expand();
    first.banner.destroy();
    bin.setHover(false);
    assert.equal(bin.children.length, 0);
    const next = notify();
    bin.setHover(true);
    bin.setHover(false);
    assert.ok(!next.body.visible && !next.banner.expanded);
    extension.disable();
});

test('disabling while compact restores every native element', () => {
    const {bin, panel, extension, notify} = session();
    const {banner, metadata, body, header} = notify();
    extension.disable();
    assert.ok(metadata.visible && body.visible);
    assert.equal(header.children.length, 4);
    assert.ok(!banner.has_style_class_name('gni-banner'));
    assert.equal(banner.listeners.size + bin.listeners.size + panel.listeners.size, 0);
    assert.deepEqual(bin.children, [banner]);
});

test('unknown layouts, already expanded and immediately expanded alerts', () => {
    const {bin, extension, notify} = session();
    const other = notify({unknown: true});
    assert.deepEqual(bin.children, [other.banner]);
    assert.ok(other.body.visible);
    other.banner.destroy();
    const open = notify({expanded: true});
    assert.ok(open.body.visible && open.metadata.visible);
    open.banner.destroy();
    const critical = notify();
    critical.banner.expanded = true;
    critical.banner.emit('expanded');
    assert.ok(critical.body.visible && critical.metadata.visible);
    critical.banner.destroy();
    assert.equal(bin.children.length, 0);
    extension.disable();
});

test('expiring banners leave no decoration or retained banner', () => {
    const {bin, extension, notify} = session();
    for (let n = 0; n < 1000; n++)
        notify().banner.destroy();
    assert.equal(bin.children.length, 0);
    assert.equal(extension._active, null);
    extension.disable();
});

test('the two concave shoulders and rounded base fit the allocated banner', () => {
    const outline = vm.runInNewContext(source + '\noutline', {Extension: class {}});
    for (const scale of [1, 1.25, 1.5, 2]) {
        for (const h of [46, 98, 138]) {
            const w = 379 * scale;
            const arcs = [];
            const cr = {moveTo() {}, lineTo() {}, closePath() {},
                arcNegative: (...args) => arcs.push(args), arc: (...args) => arcs.push(args)};
            outline(cr, w, h * scale, scale);
            assert.equal(arcs.length, 4);
            assert.equal(arcs[0][2], 14 * scale);
            assert.equal(arcs[0][2], arcs[3][2]);
            assert.equal(arcs[1][2], arcs[2][2]);
            assert.equal(arcs[1][1] + arcs[1][2], h * scale);
            assert.ok(arcs[1][1] >= arcs[0][1]);
            assert.equal(arcs[1][0] + arcs[2][0], w);
        }
    }
});

test('the island follows the panel and falls back to the Shell theme', () => {
    const panel = new Actor();
    let background = {red: 51, green: 102, blue: 153, alpha: 255};
    let variant = 'light';
    panel.get_theme_node = () => ({get_background_color: () => background});
    const paint = vm.runInNewContext(source + '\npaint', {
        Extension: class {}, global: {stage: {}},
        Main: {panel, getStyleVariant: () => variant},
        St: {ThemeContext: {get_for_stage: () => ({scale_factor: 1})}},
    });
    let rgba, fills = 0, disposed = 0;
    const cr = {
        moveTo() {}, lineTo() {}, arc() {}, arcNegative() {}, closePath() {},
        setSourceRGBA(...channels) { rgba = channels; },
        fill() { fills++; }, $dispose() { disposed++; },
    };
    const area = {get_context: () => cr, get_surface_size: () => [379, 46]};
    paint(area);
    assert.deepEqual(rgba, [0.2, 0.4, 0.6, 1]);
    background = {alpha: 0};
    paint(area);
    assert.deepEqual(rgba, [250 / 255, 250 / 255, 251 / 255, 1]);
    variant = 'dark';
    paint(area);
    assert.deepEqual(rgba, [0, 0, 0, 1]);
    paint({...area, get_surface_size: () => [0, 0]});
    assert.equal(fills, 3);
    assert.equal(disposed, 4);
});
