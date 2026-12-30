// SPDX-License-Identifier: GPL-3.0-or-later
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {Urgency} from 'resource:///org/gnome/shell/ui/messageTray.js';

import {NotificationIsland} from './island.js';

function canCompact(banner) {
    const notification = banner.notification;
    if (!notification?.source || banner.expanded ||
        notification.urgency === Urgency.CRITICAL ||
        notification.source.policy?.forceExpanded ||
        !banner.has_style_class_name?.('notification-banner'))
        return false;

    // Leave unfamiliar layouts, including other banner replacements, alone.
    const content = banner.get_child?.();
    if (!content?.visible)
        return false;
    const visible = content.get_children().filter(child => child.visible);
    return visible.length === 2 &&
        visible[0].has_style_class_name?.('message-header') &&
        visible[1].has_style_class_name?.('message-box');
}

export default class GNotifyIsland extends Extension {
    enable() {
        // Only watch banners accepted by Shell, never the notification history.
        const bin = Main.messageTray?._bannerBin;
        if (!bin)
            throw new Error('GNotify Island: área de notificações indisponível.');

        this._bin = bin;
        this._active = new Map();
        this._added = bin.connect('child-added', (_bin, banner) => {
            try {
                if (!this._active.has(banner) && canCompact(banner))
                    this._attach(banner);
            } catch (error) {
                this._fallback(banner, error);
            }
        });
    }

    _attach(banner) {
        const island = new NotificationIsland(banner);
        const ids = [];
        this._active.set(banner, {island, ids});
        ids.push(banner.connect('destroy', () => this._active.delete(banner)));
        ids.push(banner.connect('notify::title', () => island.updateTitle()));
        // Shell expands on intentional hover and keyboard focus. It also handles
        // a notification that becomes critical while its banner is visible.
        ids.push(banner.connect('expanded', () => {
            try {
                if (banner.notification?.urgency === Urgency.CRITICAL)
                    this._detach(banner);
                else
                    island.expand();
            } catch (error) {
                this._fallback(banner, error);
            }
        }));
        island.attach();
    }

    _fallback(banner, error) {
        console.error('GNotify Island: restaurando a notificação original.', error);
        this._detach(banner);
    }

    _detach(banner) {
        const state = this._active.get(banner);
        if (!state)
            return;
        this._active.delete(banner);
        for (const id of state.ids)
            banner.disconnect(id);
        state.island.detach();
    }

    disable() {
        if (!this._bin)
            return;
        this._bin.disconnect(this._added);
        for (const banner of this._active.keys())
            this._detach(banner);
        this._active = null;
        this._bin = null;
        this._added = null;
    }
}
