import Soup from 'gi://Soup';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import { ImageProvider, getDownloadDir } from './provider.js';

const SPOTLIGHT_API = 'https://fd.api.iris.microsoft.com/v4/api/selection';
const SPOTLIGHT_PLACEMENT = '88000820';

const LOCALES = {
    fr: { country: 'FR', locale: 'fr-FR' },
    en: { country: 'US', locale: 'en-US' },
    de: { country: 'DE', locale: 'de-DE' },
    it: { country: 'IT', locale: 'it-IT' },
    es: { country: 'ES', locale: 'es-ES' },
};

export class WindowsSpotlightProvider extends ImageProvider {
    constructor(settings, session) {
        super();
        this._settings = settings;
        this._session = session;
    }

    async fetchMetadata(_width) {
        const lang = this.getSystemLanguage();
        const { country, locale } = LOCALES[lang] || LOCALES.en;
        const url = `${SPOTLIGHT_API}?&placement=${SPOTLIGHT_PLACEMENT}&bcnt=4&country=${country}&locale=${locale}&fmt=json`;
        const message = Soup.Message.new('GET', url);

        return new Promise((resolve, reject) => {
            this._session.send_and_read_async(
                message,
                GLib.PRIORITY_DEFAULT,
                null,
                (session, result) => {
                    try {
                        const bytes = session.send_and_read_finish(result);
                        if (message.status_code !== 200) {
                            throw new Error(`HTTP Error: ${message.status_code}`);
                        }
                        const text = new TextDecoder().decode(bytes.get_data());
                        resolve(this._parseResponse(JSON.parse(text)));
                    } catch (e) {
                        reject(e);
                    }
                }
            );
        });
    }

    _isCached(imageUrl) {
        const baseName = GLib.compute_checksum_for_string(GLib.ChecksumType.MD5, imageUrl, -1);
        const destPath = GLib.build_filenamev([getDownloadDir(this._settings), `${baseName}.jpg`]);
        return Gio.File.new_for_path(destPath).query_exists(null);
    }

    _parseResponse(json) {
        const items = json?.batchrsp?.items;
        if (!Array.isArray(items) || items.length === 0) {
            throw new Error('No items in Spotlight response');
        }

        const candidates = [];
        for (const entry of items) {
            if (typeof entry?.item !== 'string') continue;
            try {
                candidates.push(this._parseItem(entry.item));
            } catch (_e) { }
        }

        if (candidates.length === 0) {
            throw new Error('No valid items in Spotlight response');
        }

        return candidates.find(c => !this._isCached(c.imageUrl)) || candidates[0];
    }

    _parseItem(rawItem) {
        const ad = JSON.parse(rawItem)?.ad;
        const imageUrl = ad?.landscapeImage?.asset || ad?.portraitImage?.asset || '';
        if (!imageUrl) {
            throw new Error('Missing image URL');
        }

        const title = ad.title?.trim() || 'Windows Spotlight';
        const firstLine = ad.iconHoverText?.split(/\r?\n/)[0]?.trim() || '';
        const location = (firstLine && !firstLine.startsWith('©')) ? firstLine : '';

        const rawDesc = ad.description?.trim() || '';
        const description = (location && !rawDesc.includes(location) && !title.includes(location))
            ? (rawDesc ? `${location} — ${rawDesc}` : location)
            : rawDesc;

        const copyright = ad.copyright?.trim() || '';
        const author = copyright.replace(/^©\s*/, '').trim();

        return {
            title,
            author,
            copyright,
            description,
            imageUrl,
            infoUrl: ad.ctaUri || 'https://www.bing.com/spotlight',
        };
    }
}
