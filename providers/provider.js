import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup';

Gio._promisify(Soup.Session.prototype, 'send_and_read_async', 'send_and_read_finish');
Gio._promisify(Gio.File.prototype, 'query_info_async', 'query_info_finish');
Gio._promisify(Gio.File.prototype, 'replace_contents_bytes_async', 'replace_contents_finish');

export const isCancelled = e => Boolean(e?.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED));

export function getDownloadDir(settings) {
    return settings?.get_string('download-folder')
        || GLib.build_filenamev([GLib.get_user_cache_dir(), 'potd']);
}

export async function fileExists(file, cancellable = null) {
    try {
        await file.query_info_async('standard::type', Gio.FileQueryInfoFlags.NONE, GLib.PRIORITY_DEFAULT, cancellable);
        return true;
    } catch (e) {
        if (isCancelled(e))
            throw e;
        return false;
    }
}

export class ImageProvider {
    constructor(settings, session) {
        this._settings = settings;
        this._session = session;
    }

    async fetchJson(url, cancellable = null) {
        const message = Soup.Message.new('GET', url);
        const bytes = await this._session.send_and_read_async(message, GLib.PRIORITY_DEFAULT, cancellable);
        if (message.status_code !== Soup.Status.OK)
            throw new Error(`HTTP ${message.status_code}`);
        return JSON.parse(new TextDecoder().decode(bytes.get_data()));
    }

    getSystemLanguage() {
        for (const lang of GLib.get_language_names()) {
            if (lang !== 'C' && lang !== 'POSIX')
                return lang.split('_')[0].split('.')[0];
        }
        return 'en';
    }
}
