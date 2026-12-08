import St from 'gi://St';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const BOX_WIDTH = 450;
const BOX_MARGIN = 20;
const LABEL_WIDTH = BOX_WIDTH - 48;

export class Overlay {
    constructor() {
        this._container = null;
        this._idleId = 0;
    }

    show(metadata) {
        this.hide();

        const bgGroup = Main.layoutManager.backgroundGroup ?? Main.layoutManager._backgroundGroup;
        if (!bgGroup)
            return;

        this._container = new St.BoxLayout({
            vertical: true,
            style_class: 'potd-overlay',
            opacity: 0,
            width: BOX_WIDTH,
        });

        if (metadata.title)
            this._addLabel(metadata.title, 'potd-overlay-title');

        const parts = [];
        if (metadata.description)
            parts.push(metadata.description.trim());
        if (metadata.author)
            parts.push(`© ${metadata.author.replace(/[©()]/g, '').trim()}`);
        if (parts.length)
            this._addLabel(parts.join('\n'), 'potd-overlay-subtitle');

        bgGroup.add_child(this._container);

        const monitor = Main.layoutManager.primaryMonitor ?? Main.layoutManager.monitors?.[0];
        this._container.set_position(
            (monitor?.x ?? 0) + BOX_MARGIN,
            (Main.panel ? Main.panel.y + Main.panel.height : 0) + BOX_MARGIN
        );

        this._idleId = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._idleId = 0;
            if (this._container) {
                const [, natHeight] = this._container.get_preferred_height(BOX_WIDTH);
                this._container.set_height(natHeight);
            }
            return GLib.SOURCE_REMOVE;
        });

        this._container.ease({
            opacity: 255,
            duration: 800,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
    }

    _addLabel(text, styleClass) {
        const label = new St.Label({ text, style_class: styleClass, width: LABEL_WIDTH });
        label.clutter_text.line_wrap = true;
        label.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
        this._container.add_child(label);
    }

    hide() {
        if (this._idleId) {
            GLib.source_remove(this._idleId);
            this._idleId = 0;
        }
        this._container?.destroy();
        this._container = null;
    }
}
