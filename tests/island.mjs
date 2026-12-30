// Exercise the extension against a small stand-in for the GNOME 50/51 banner.
// Run with node --test tests/island.mjs. This does not render a desktop.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

class Actor {
    constructor(props) {
        this.handlers = new Map();
        this.children = [];
        this.visible = true;
        this.clutter_text = {};
        this._init(props);
    }

    _init(props) {
        Object.assign(this, props);
        this.classes = new Set(this.style_class?.split(' '));
    }

    connect(name, handler) {
        const id = Symbol(name);
        this.handlers.set(id, {name, handler});
        return id;
    }

    disconnect(id) { assert.ok(this.handlers.delete(id)); }
    emit(signal, ...args) {
        for (const {name, handler} of this.handlers.values()) {
            if (signal === name)
                handler(this, ...args);
        }
    }

    add_child(child) {
        assert.ok(!child.parent);
        child.parent = this;
        this.children.push(child);
        this.emit('child-added', child);
    }

    remove_child(child) {
        assert.equal(child.parent, this);
        this.children.splice(this.children.indexOf(child), 1);
        child.parent = null;
    }

    get_parent() { return this.parent; }
    get_child() { return this.children[0]; }
    get_children() { return this.children.slice(); }
    set_child(child) {
        if (this.get_child())
            this.remove_child(this.get_child());
        this.add_child(child);
    }

    destroy() {
        this.emit('destroy');
        this.handlers.clear();
        this.parent?.remove_child(this);
        for (const child of this.get_children())
            child.destroy();
    }

    hide() { this.visible = false; }
    show() { this.visible = true; }
    add_style_class_name(name) { this.classes.add(name); }
    remove_style_class_name(name) { this.classes.delete(name); }
    has_style_class_name(name) { return this.classes.has(name); }
    queue_repaint() {}
    remove_all_transitions() {}
    get_preferred_width() { return [100, 360]; }
    get_preferred_height() { return [40, 150]; }
    set_size(w, h) { this.width = w; this.height = h; }
    ease(params) { this.animation = params; params.onComplete(); }
}

function load(name) {
    return readFileSync(new URL('../' + name, import.meta.url), 'utf8')
        .replace(/^import .*;$/gm, '').replace(/^export (default )?/gm, '');
}

function session() {
    const bin = new Actor();
    const colors = {
        get_background_color: () => ({red: 4, green: 4, blue: 4, alpha: 255}),
        get_foreground_color: () => ({red: 240, green: 240, blue: 240, alpha: 255}),
    };
    const panel = {statusArea: {}, get_theme_node: () => colors};
    const errors = [];
    const shell = {
        Extension: class {}, Urgency: {CRITICAL: 3}, global: {},
        Main: {messageTray: {_bannerBin: bin}, panel},
        St: {
            BoxLayout: Actor, Label: Actor, Icon: Actor, DrawingArea: Actor,
            ThemeContext: {get_for_stage: () => ({scaleFactor: 1})},
        },
        Clutter: {
            ActorAlign: {}, AnimationMode: {}, Orientation: {}, TextDirection: {},
            get_default_text_direction() {},
        },
        GObject: {registerClass: cls => cls}, Pango: {EllipsizeMode: {}},
        console: {error: (...args) => errors.push(args)},
    };
    const code = load('island.js') + '\n' + load('extension.js');
    const extension = vm.runInNewContext(code + '\nnew GNotifyIsland()', shell);
    extension.enable();
    return {bin, extension, errors, panel};
}

function notify(bin, {urgency = 1, forceExpanded = false, unknown = false} = {}) {
    const source = {title: 'Calendário', policy: {forceExpanded}};
    const banner = new Actor({
        title: 'Reunião\n  em 10 minutos', style_class: 'message notification-banner',
        notification: {source, urgency},
    });
    const content = new Actor();
    content.add_child(new Actor({style_class: 'message-header'}));
    content.add_child(new Actor({style_class: unknown ? 'custom' : 'message-box'}));
    const actions = new Actor({visible: false});
    content.add_child(actions);
    banner.set_child(content);
    bin.add_child(banner);
    return {banner, content, actions};
}

function restored({banner, content}) {
    assert.equal(banner.get_child(), content);
    assert.ok(content.visible);
    assert.equal(banner.classes.size, 2);
    assert.equal(banner.handlers.size, 0);
    assert.equal(content.classes.size, 0);
}

test('expand the original content and leave action buttons intact', () => {
    const {extension, bin, errors} = session();
    const item = notify(bin);
    const {banner, content, actions} = item;
    const {island} = extension._active.get(banner);
    assert.ok(!content.visible);
    assert.equal(island._title.text, 'Reunião em 10 minutos');
    banner.title = '<b>Texto</b>';
    banner.emit('notify::title');
    assert.equal(island._title.text, banner.title);
    banner.title = '';
    banner.emit('notify::title');
    assert.equal(island._title.text, 'Calendário');
    island._body.mapped = true;
    island._body.set_size(160, 36);
    actions.show();
    banner.emit('expanded');
    assert.ok(content.visible && !island._pill.visible);
    assert.equal(island._body.animation.duration, 300);
    assert.equal(island._body.width, -1);
    extension.disable();
    restored(item);
    assert.equal(content.children[2], actions);
    assert.ok(actions.visible);
    assert.equal(bin.handlers.size, 0);
    assert.deepEqual(errors, []);
});

test('preserve critical, always-expanded and unfamiliar notifications', () => {
    const {extension, bin, errors} = session();
    for (const args of [{urgency: 3}, {forceExpanded: true}, {unknown: true}])
        restored(notify(bin, args));
    const item = notify(bin);
    item.banner.notification.urgency = 3;
    item.banner.emit('expanded');
    restored(item);
    extension.disable();
    assert.deepEqual(errors, []);
});

test('release expired banners and restore compact ones on disable', () => {
    const {extension, bin, errors} = session();
    for (let i = 0; i < 1000; i++)
        notify(bin).banner.destroy();
    assert.equal(extension._active.size, 0);
    assert.equal(bin.children.length, 0);
    const item = notify(bin);
    extension.disable();
    restored(item);
    extension.enable();
    assert.equal(bin.handlers.size, 1);
    extension.disable();
    assert.deepEqual(errors, []);
});

test('recover if the theme cannot be read', () => {
    const {extension, bin, panel, errors} = session();
    panel.get_theme_node = () => { throw new Error('theme unavailable'); };
    restored(notify(bin));
    assert.equal(errors.length, 1);
    extension.disable();
});
