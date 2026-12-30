// SPDX-License-Identifier: GPL-3.0-or-later
// Adapted from DriveSync GNOME Shell, downloads/island.js and downloads/row.js.
// https://github.com/drivesync-org/gnome-shell/tree/397c3d290b8c1799d5b0b347ade7dea795f4a2d5
// Changes: mount the island on the Shell banner and keep its original content.

import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const EAR_SIZE = 14;
const OVERLAP = 1;
const READABLE_ALPHA = 128;
const SLIDE_TIME = 300;

// The concave corner that makes the island look like part of the top bar.
const Ear = GObject.registerClass(
class GNotifyIslandEar extends St.DrawingArea {
    _init(left) {
        const {scaleFactor} = St.ThemeContext.get_for_stage(global.stage);
        super._init({
            width: EAR_SIZE * scaleFactor,
            height: EAR_SIZE * scaleFactor + OVERLAP,
            y_align: Clutter.ActorAlign.START,
        });
        this._left = left;
        this._color = null;
    }

    setColor(color) {
        this._color = color;
        this.queue_repaint();
    }

    vfunc_repaint() {
        const cr = this.get_context();
        const [width, height] = this.get_surface_size();
        if (this._color) {
            if (!this._left) {
                cr.translate(width, 0);
                cr.scale(-1, 1);
            }
            cr.moveTo(0, 0);
            cr.lineTo(width, 0);
            cr.lineTo(width, height);
            cr.arcNegative(0, height, width, 0, -Math.PI / 2);
            cr.closePath();
            cr.setSourceColor(this._color);
            cr.fill();
        }
        cr.$dispose();
    }
});

export class NotificationIsland {
    constructor(banner) {
        this._banner = banner;
        this._content = banner.get_child();
        this._slider = new St.BoxLayout({
            text_direction: Clutter.TextDirection.LTR,
        });
        this._body = new St.BoxLayout({
            style_class: 'gni-island',
            orientation: Clutter.Orientation.VERTICAL,
            clip_to_allocation: true,
            text_direction: Clutter.get_default_text_direction(),
        });
        this._ears = [new Ear(true), new Ear(false)];
        this._slider.add_child(this._ears[0]);
        this._slider.add_child(this._body);
        this._slider.add_child(this._ears[1]);

        this._pill = new St.BoxLayout({style_class: 'gni-pill'});
        const center = Clutter.ActorAlign.CENTER;
        const icon = banner.notification.source.icon ?? banner.icon;
        this._pill.add_child(new St.Icon({
            style_class: 'gni-icon',
            ...(icon ? {gicon: icon} : {icon_name: 'preferences-system-notifications-symbolic'}),
            y_align: center,
        }));
        this._title = new St.Label({x_expand: true, y_align: center});
        this._title.clutter_text.single_line_mode = true;
        this._title.clutter_text.ellipsize = Pango.EllipsizeMode.END;
        this._pill.add_child(this._title);
        this._pill.add_child(new St.Icon({
            style_class: 'gni-arrow',
            icon_name: 'pan-down-symbolic',
            y_align: center,
        }));
        this._body.add_child(this._pill);
    }

    attach() {
        this._matchPanel();
        this.updateTitle();
        // Keep the native button: Shell still controls hover, activation,
        // accessibility, lifetime, focus and entry/exit animations.
        this._banner.set_child(this._slider);
        this._banner.add_style_class_name('gni-host');
        this._body.add_child(this._content);
        this._content.add_style_class_name('gni-details');
        this._content.hide();
    }

    updateTitle() {
        const text = this._banner.title?.replace(/\s+/gu, ' ').trim() ||
            this._banner.notification?.source.title || '…';
        if (text !== this._title.text)
            this._title.text = text;
    }

    expand() {
        if (!this._pill.visible)
            return;
        this._resize(() => {
            this._pill.hide();
            this._content.show();
        });
    }

    // The island continues the top bar with its color and transparency. A bar that is too
    // transparent to read on, as with blur extensions, gives way to the menus of the theme.
    _matchPanel() {
        const {dateMenu} = Main.panel.statusArea;
        const panel = Main.panel.get_theme_node();
        const menu = dateMenu?.menu?.box?.get_theme_node();
        const own = !menu || panel.get_background_color().alpha >= READABLE_ALPHA;
        const background = (own ? panel : menu).get_background_color();
        const foreground = (own ? dateMenu?.get_theme_node() ?? panel : menu).get_foreground_color();
        background.alpha = Math.max(background.alpha, READABLE_ALPHA);
        const color = css(background);
        this._body.style = `background-color: ${color}; color: ${css(foreground)};`;
        this._ears.forEach(ear => ear.setColor(background));
        const {red, green, blue} = background;
        if (0.299 * red + 0.587 * green + 0.114 * blue > 128)
            this._body.add_style_class_name('gni-light');
        else
            this._body.remove_style_class_name('gni-light');
    }

    // Animates the island from its current size to the one it has after change().
    _resize(change) {
        const body = this._body;
        const {width, height} = body;
        change();
        body.remove_all_transitions();
        body.set_size(-1, -1);
        if (!body.mapped || width <= 0 || height <= 0)
            return;
        const [, naturalWidth] = body.get_preferred_width(-1);
        const [, naturalHeight] = body.get_preferred_height(naturalWidth);
        body.set_size(width, height);
        body.ease({
            width: naturalWidth,
            height: naturalHeight,
            duration: SLIDE_TIME,
            mode: Clutter.AnimationMode.EASE_OUT_CUBIC,
            onComplete: () => body.set_size(-1, -1),
        });
    }

    detach() {
        const banner = this._banner;
        this._body.remove_all_transitions();
        if (banner.get_child() === this._slider) {
            if (this._content.get_parent() === this._body)
                this._body.remove_child(this._content);
            this._content.remove_style_class_name('gni-details');
            this._content.show();
            banner.set_child(this._content);
        }
        banner.remove_style_class_name('gni-host');
        this._slider.destroy();
    }
}

function css({red, green, blue, alpha}) {
    return `rgba(${red}, ${green}, ${blue}, ${alpha / 255})`;
}
