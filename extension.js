// SPDX-License-Identifier: GPL-3.0-or-later
import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Urgency} from 'resource:///org/gnome/shell/ui/messageTray.js';

// Draw the DriveSync-style shoulders and rounded base at the actual allocation.
// No stretched texture or border slices can overlap on a short, scaled banner.
function outline(cr, width, height, scale) {
    const ear = Math.min(14 * scale, height / 3, width / 6);
    const radius = Math.min(20 * scale, height / 2, (width - 2 * ear) / 2);
    const right = width - ear;
    const base = height - radius;
    cr.moveTo(0, 0);
    cr.lineTo(width, 0);
    cr.arcNegative(width, ear, ear, -Math.PI / 2, -Math.PI);
    cr.lineTo(right, base);
    cr.arc(right - radius, base, radius, 0, Math.PI / 2);
    cr.lineTo(ear + radius, height);
    cr.arc(ear + radius, base, radius, Math.PI / 2, Math.PI);
    cr.lineTo(ear, ear);
    cr.arcNegative(0, ear, ear, 0, -Math.PI / 2);
    cr.closePath();
}

function paint(area) {
    const cr = area.get_context();
    try {
        const [width, height] = area.get_surface_size();
        if (width <= 0 || height <= 0)
            return;
        const scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
        outline(cr, width, height, scale);
        const color = Main.panel.get_theme_node().get_background_color();
        if (color.alpha >= 192)
            cr.setSourceRGBA(color.red / 255, color.green / 255, color.blue / 255, color.alpha / 255);
        else if (Main.getStyleVariant?.() === 'light')
            cr.setSourceRGBA(250 / 255, 250 / 255, 251 / 255, 1);
        else
            cr.setSourceRGBA(0, 0, 0, 1);
        cr.fill();
    } finally {
        cr.$dispose();
    }
}

function findChild(parent, style) {
    return parent?.get_children().find(c => c.has_style_class_name?.(style));
}

// The banner is a native St.Button. Never replace its children or its close
// button. The one extra label is plain text, non-reactive and temporary.
function attachSummary(bin, banner, header, metadata, body) {
    const label = new St.Label({
        style_class: 'gni-title',
        x_expand: true,
        x_align: Clutter.ActorAlign.CENTER,
        y_align: Clutter.ActorAlign.CENTER,
        reactive: false,
    });
    const {red, green, blue} = banner.get_theme_node().get_foreground_color();
    label.style = `color: rgb(${red}, ${green}, ${blue});`;
    label.clutter_text.single_line_mode = true;
    label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
    const update = () => {
        label.text = banner.title?.replace(/\s+/gu, ' ').trim() ||
            banner.notification?.source?.title || '…';
    };
    update();
    header.insert_child_above(label, metadata);
    const changed = banner.connect('notify::title', update);
    let openedByHover = false;
    function showSummary() {
        openedByHover = false;
        metadata.hide();
        body.hide();
        label.show();
    }
    const expanded = banner.connect('expanded', () => {
        openedByHover = bin.hover;
        label.hide();
        metadata.show();
        body.show();
    });
    const unexpanded = banner.connect('unexpanded', showSummary);
    showSummary();

    return {
        leave() {
            const notification = banner.notification;
            if (!openedByHover || !banner.expanded || !notification ||
                notification.urgency === Urgency.CRITICAL ||
                notification.source?.policy?.forceExpanded)
                return;
            // Finish synchronously so a quick re-entry can expand again.
            // Shell still handles hover, focus, timeouts and dismissal.
            banner.unexpand(false);
        },
        restore() {
            banner.disconnect(changed);
            banner.disconnect(expanded);
            banner.disconnect(unexpanded);
            metadata.show();
            body.show();
            label.destroy();
        },
    };
}

export default class GNotifyIsland extends Extension {
    enable() {
        const bin = Main.messageTray?._bannerBin;
        if (!bin)
            throw new Error('GNotify Island: área de notificações indisponível.');
        this._bin = bin;
        // Track the whole banner so crossing a button never collapses it.
        this._hover = bin.connect('notify::hover', () => {
            if (!bin.hover)
                this._active?.summary?.leave();
        });
        this._added = bin.connect('child-added', (_bin, child) => {
            if (child !== Main.messageTray._banner)
                return;
            try {
                this._decorate(child);
            } catch (error) {
                this._clear();
                console.error('GNotify Island', error);
            }
        });
        this._panelChanged = Main.panel.connect('style-changed',
            () => this._active?.surface.queue_repaint());
    }

    _decorate(banner) {
        const box = banner.get_child?.();
        const header = findChild(box, 'message-header');
        const metadata = findChild(header, 'message-header-content');
        const body = findChild(box, 'message-box');
        if (!header?.visible || !metadata?.visible || !body?.visible ||
            !findChild(header, 'message-source-icon')?.visible ||
            !findChild(header, 'message-close-button')?.visible || this._active)
            return;

        // The bin already positions and animates the native banner. A decorative
        // sibling fills that allocation without adding an input or focus target.
        const surface = new St.DrawingArea({
            reactive: false, can_focus: false, x_expand: true, y_expand: true,
            x_align: Clutter.ActorAlign.FILL, y_align: Clutter.ActorAlign.FILL,
        });
        this._active = {surface, banner};
        surface.connect('repaint', paint);
        this._bin.insert_child_below(surface, banner);
        banner.add_style_class_name('gni-banner');
        this._active.destroyId = banner.connect('destroy', () => this._clear(true));
        if (!banner.expanded)
            this._active.summary = attachSummary(this._bin, banner, header, metadata, body);
    }

    _clear(destroying = false) {
        const active = this._active;
        if (!active)
            return;
        this._active = null;
        const {banner, surface, destroyId, summary} = active;
        if (!destroying) {
            if (destroyId)
                banner.disconnect(destroyId);
            summary?.restore();
            banner.remove_style_class_name('gni-banner');
        }
        surface.destroy();
    }

    disable() {
        if (!this._bin)
            return;
        this._bin.disconnect(this._added);
        this._bin.disconnect(this._hover);
        Main.panel.disconnect(this._panelChanged);
        this._clear();
        this._bin = null;
    }
}
