import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Soup from 'gi://Soup';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import { BingProvider } from './providers/bing.js';
import { WikimediaProvider } from './providers/wikimedia.js';
import { WindowsSpotlightProvider } from './providers/spotlight.js';
import { getDownloadDir, fileExists, isCancelled } from './providers/provider.js';
import { Overlay } from './overlay.js';

const REFRESH_INTERVAL = 3600;
const PROVIDERS = {
    bing: BingProvider,
    wikimedia: WikimediaProvider,
    spotlight: WindowsSpotlightProvider,
};

export default class PotdExtension extends Extension {
    enable() {
        this._overlay = new Overlay();
        this._settings = this.getSettings();
        this._bgSettings = new Gio.Settings({ schema_id: 'org.gnome.desktop.background' });
        this._session = new Soup.Session({ user_agent: 'PictureOfTheDay/1.0', timeout: 30 });
        this._cancellable = null;
        this._lastSuccessKey = null;

        this._indicator = new PanelMenu.Button(0.5, this.metadata.name, false);
        this._indicator.add_style_class_name('potd-indicator');

        this._icon = new St.Icon({
            gicon: Gio.icon_new_for_string(`${this.path}/icons/daily-symbolic.svg`),
            style_class: 'system-status-icon',
        });
        this._indicator.add_child(this._icon);

        const titleItem = new PopupMenu.PopupMenuItem(this.metadata.name, { reactive: false });
        titleItem.label.add_style_class_name('potd-menu-title');
        this._indicator.menu.addMenuItem(titleItem);

        this._statusItem = new PopupMenu.PopupMenuItem('Loading...', { reactive: false });
        this._statusItem.label.add_style_class_name('potd-menu-sub');
        this._indicator.menu.addMenuItem(this._statusItem);

        this._nextUpdateItem = new PopupMenu.PopupMenuItem('', { reactive: false });
        this._nextUpdateItem.label.add_style_class_name('potd-menu-sub');
        this._indicator.menu.addMenuItem(this._nextUpdateItem);

        this._indicator.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this._indicator.menu.addAction('Settings', () => this.openPreferences());
        Main.panel.addToStatusArea(this.uuid, this._indicator);

        this._settings.connectObject('changed', (_settings, key) => {
            if (key === 'picture-options') {
                this._bgSettings?.set_string('picture-options', this._settings.get_string('picture-options') || 'zoom');
            } else {
                this._lastSuccessKey = null;
                this._refresh();
            }
        }, this);

        this._refresh();
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, REFRESH_INTERVAL, () => {
            this._refresh();
            return GLib.SOURCE_CONTINUE;
        });
    }

    disable() {
        if (this._timer) {
            GLib.source_remove(this._timer);
            this._timer = null;
        }

        this._cancellable?.cancel();
        this._cancellable = null;

        this._settings?.disconnectObject(this);

        this._nextUpdateItem?.destroy();
        this._nextUpdateItem = null;
        this._statusItem?.destroy();
        this._statusItem = null;
        this._icon?.destroy();
        this._icon = null;
        this._indicator?.destroy();
        this._indicator = null;

        this._session?.abort();
        this._session = null;

        this._overlay?.hide();
        this._overlay = null;
        this._settings = null;
        this._bgSettings = null;
    }

    _getSlotState() {
        const enabled = Object.keys(PROVIDERS).filter(p => this._settings.get_boolean(`enable-${p}`));
        const providers = enabled.length ? enabled : ['bing'];
        const changesPerDay = this._settings.get_int('changes-per-day') || 3;
        const now = new Date();
        const slotIndex = Math.floor(now.getHours() * changesPerDay / 24);
        return { providers, changesPerDay, now, slotIndex };
    }

    _updateNextUpdateLabel({ providers, changesPerDay, now, slotIndex }) {
        if (!this._nextUpdateItem)
            return;
        const nextDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, Math.round((slotIndex + 1) * 1440 / changesPerDay));
        const nextTime = nextDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const nextProvider = providers[(slotIndex + 1) % providers.length];
        this._nextUpdateItem.label.text = `Next update: ${nextTime} (${nextProvider})`;
    }

    async _refresh() {
        if (!this._settings)
            return;

        const state = this._getSlotState();
        this._updateNextUpdateLabel(state);

        const { providers, now, slotIndex } = state;
        const index = slotIndex % providers.length;
        const sliceKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}-slot${slotIndex}-${providers[index]}`;
        if (this._lastSuccessKey === sliceKey)
            return;

        this._cancellable?.cancel();
        const cancellable = new Gio.Cancellable();
        this._cancellable = cancellable;

        try {
            const sequence = [...providers.slice(index), ...providers.slice(0, index)];
            const width = Main.layoutManager.primaryMonitor?.width || 3840;

            let metadata = null;
            let usedProvider = '';
            for (const name of sequence) {
                try {
                    metadata = await new PROVIDERS[name](this._settings, this._session).fetchMetadata(width, cancellable);
                    usedProvider = name;
                    break;
                } catch (e) {
                    if (isCancelled(e))
                        return;
                }
            }

            if (!metadata?.imageUrl)
                throw new Error('All image providers failed');

            await this._updateWallpaper(metadata.imageUrl, metadata, usedProvider, cancellable);
            if (cancellable.is_cancelled() || !this._settings)
                return;

            this._overlay?.show(metadata);
            this._lastSuccessKey = sliceKey;
            const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            this._setStatus(`Updated: ${time} (${usedProvider})`, false);
        } catch (e) {
            if (isCancelled(e) || !this._settings)
                return;
            console.error(`[POTD] Refresh error: ${e.message}`);
            this._setStatus(`Error: ${e.message}`, true);
        }
    }

    _setStatus(text, isError) {
        if (this._statusItem)
            this._statusItem.label.text = text;
        if (this._icon)
            this._icon.opacity = isError ? 140 : 255;
    }

    async _saveMetadata(destDir, hash, metadata, provider, cancellable) {
        if (!metadata)
            return;
        try {
            const metaFile = Gio.File.new_for_path(GLib.build_filenamev([destDir, `${hash}.json`]));
            const payload = JSON.stringify({ provider, savedAt: new Date().toISOString(), ...metadata }, null, 2);
            const bytes = new GLib.Bytes(new TextEncoder().encode(payload));
            await metaFile.replace_contents_bytes_async(bytes, null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, cancellable);
        } catch (e) {
            if (!isCancelled(e))
                console.warn(`[POTD] Metadata write error: ${e.message}`);
        }
    }

    async _updateWallpaper(url, metadata, provider, cancellable) {
        const cacheDir = getDownloadDir(this._settings);
        GLib.mkdir_with_parents(cacheDir, 0o755);

        const hash = GLib.compute_checksum_for_string(GLib.ChecksumType.MD5, url, -1);
        const destPath = GLib.build_filenamev([cacheDir, `${hash}.jpg`]);
        const destFile = Gio.File.new_for_path(destPath);

        if (!(await fileExists(destFile, cancellable))) {
            const message = Soup.Message.new('GET', url);
            const bytes = await this._session.send_and_read_async(message, GLib.PRIORITY_DEFAULT, cancellable);
            if (message.status_code !== Soup.Status.OK || bytes.get_size() < 1000)
                throw new Error(`HTTP ${message.status_code}`);

            await destFile.replace_contents_bytes_async(bytes, null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, cancellable);
            await this._saveMetadata(cacheDir, hash, metadata, provider, cancellable);
        }

        if (this._bgSettings && this._settings) {
            const uri = destFile.get_uri();
            this._bgSettings.set_string('picture-options', this._settings.get_string('picture-options') || 'zoom');
            this._bgSettings.set_string('picture-uri', uri);
            this._bgSettings.set_string('picture-uri-dark', uri);
        }
    }
}
