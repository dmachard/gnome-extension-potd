import GLib from 'gi://GLib';
import { ImageProvider, isCancelled } from './provider.js';

const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';

export class WikimediaProvider extends ImageProvider {
    async fetchMetadata(width = 3840, cancellable = null) {
        const date = GLib.DateTime.new_now_local().format('%Y-%m-%d');
        const isFr = this.getSystemLanguage() === 'fr';
        const lang = isFr ? 'fr' : 'en';

        const filename = await this._expandTemplate(`{{Potd/${date}}}`, true, cancellable);
        let description = await this._expandTemplate(`{{Potd/${date} (${lang})}}`, false, cancellable);
        if (!description && isFr)
            description = await this._expandTemplate(`{{Potd/${date} (en)}}`, false, cancellable);

        const details = await this._getImageDetails(filename, lang, width, cancellable);
        return {
            ...details,
            title: isFr ? 'Image du jour (Wikimedia)' : 'Picture of the Day (Wikimedia)',
            description: description || details.description,
        };
    }

    async _expandTemplate(template, required, cancellable) {
        const url = `${COMMONS_API}?action=expandtemplates&format=json&prop=wikitext&origin=*&text=${encodeURIComponent(template)}`;
        try {
            const json = await this.fetchJson(url, cancellable);
            const text = json?.expandtemplates?.wikitext ?? '';
            if (!text || text.startsWith('Template:') || text.startsWith('[[:Template:')) {
                if (required)
                    throw new Error('Wikimedia template not found');
                return '';
            }
            return text.replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1').trim();
        } catch (e) {
            if (required || isCancelled(e))
                throw e;
            return '';
        }
    }

    async _getImageDetails(filename, lang, width, cancellable) {
        const cleanName = filename.replace(/^(File|Fichier):/i, '').trim();
        if (!cleanName)
            throw new Error('Empty Wikimedia filename');

        const iiprop = width ? `url|extmetadata|size|thumburl&iiurlwidth=${width}` : 'url|extmetadata|size';
        const url = `${COMMONS_API}?action=query&titles=File:${encodeURIComponent(cleanName)}&prop=imageinfo&iiprop=${iiprop}&format=json&origin=*&uselang=${lang}`;

        const json = await this.fetchJson(url, cancellable);
        const pages = json?.query?.pages;
        const pageId = pages ? Object.keys(pages)[0] : '-1';
        const info = pageId !== '-1' ? pages[pageId]?.imageinfo?.[0] : null;
        if (!info?.url)
            throw new Error(`Wikimedia file not found: ${cleanName}`);

        const meta = info.extmetadata ?? {};
        const strip = s => (s || '').replace(/<[^>]*>/g, '').trim();

        return {
            title: meta.ObjectName?.value || cleanName,
            author: strip(meta.Artist?.value) || 'Wikimedia Commons',
            copyright: meta.LicenseShortName?.value || '',
            description: strip(meta.ImageDescription?.value),
            imageUrl: (width && info.thumburl) ? info.thumburl : info.url,
            infoUrl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(cleanName)}`,
        };
    }
}
