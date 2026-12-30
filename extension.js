// SPDX-License-Identifier: GPL-3.0-or-later
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

// GNOME Shell loads and unloads the stylesheet with the extension.
// Keep the native banner, its contents and its entire lifecycle in Shell.
export default class GNotifyIsland extends Extension {
    enable() {}
    disable() {}
}
