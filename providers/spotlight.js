import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import { ImageProvider, getDownloadDir, fileExists } from './provider.js';

const SPOTLIGHT_API = 'https://fd.api.iris.microsoft.com/v4/api/selection?placement=88000820&bcnt=4&fmt=json';

export class WindowsSpotlightProvider extends ImageProvider {
    async fetchMetadata(_width, cancellable = null) {
        const isFr = this.getSystemLanguage() === 'fr';
        const url = `${SPOTLIGHT_API}&country=${isFr ? 'FR' : 'US'}&locale=${isFr ? 'fr-FR' : 'en-US'}`;
        const candidates = this._parseCandidates(await this.fetchJson(url, cancellable));

        for (const candidate of candidates) {
            if (!(await this._isCached(candidate.imageUrl, cancellable)))
                return candidate;
        }
        return candidates[0];
    }

    _isCached(imageUrl, cancellable) {
        const hash = GLib.compute_checksum_for_string(GLib.ChecksumType.MD5, imageUrl, -1);
        const path = GLib.build_filenamev([getDownloadDir(this._settings), `${hash}.jpg`]);
        return fileExists(Gio.File.new_for_path(path), cancellable);
    }

    _parseCandidates(json) {
        const items = json?.batchrsp?.items;
        if (!items?.length)
            throw new Error('Empty Spotlight response');

        const candidates = [];
        for (const entry of items) {
            try {
                if (entry?.item)
                    candidates.push(this._parseItem(entry.item));
            } catch (_e) { }
        }
        if (!candidates.length)
            throw new Error('No valid Spotlight items');
        return candidates;
    }

    _parseItem(rawItem) {
        const ad = JSON.parse(rawItem)?.ad;
        const imageUrl = ad?.landscapeImage?.asset || ad?.portraitImage?.asset || '';
        if (!imageUrl)
            throw new Error('Missing Spotlight image URL');

        const title = ad.title?.trim() || 'Windows Spotlight';
        const firstLine = ad.iconHoverText?.split(/\r?\n/)[0]?.trim() || '';
        const location = firstLine && !firstLine.startsWith('©') ? firstLine : '';

        let description = ad.description?.trim() || '';
        if (location && !description.includes(location) && !title.includes(location))
            description = description ? `${location}. ${description}` : location;

        const copyright = ad.copyright?.trim() || '';
        return {
            title,
            author: copyright.replace(/^©\s*/, '').trim(),
            copyright,
            description,
            imageUrl,
            infoUrl: ad.ctaUri || 'https://www.bing.com/spotlight',
        };
    }
}
