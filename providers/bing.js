import { ImageProvider } from './provider.js';

const BING_BASE = 'https://www.bing.com';

export class BingProvider extends ImageProvider {
    async fetchMetadata(_width, cancellable = null) {
        const isFr = this.getSystemLanguage() === 'fr';
        const url = `${BING_BASE}/HPImageArchive.aspx?format=js&idx=0&n=1&mkt=${isFr ? 'fr-FR' : 'en-US'}&setlang=${isFr ? 'fr' : 'en'}`;

        const json = await this.fetchJson(url, cancellable);
        const image = json?.images?.[0];
        if (!image?.url)
            throw new Error('Missing Bing image');

        const raw = image.copyright ?? '';
        const match = raw.match(/^(.*?)\s*\(\s*©\s*(.+?)\s*\)$/);
        const copyright = match?.[1] || raw;
        const author = match?.[2] || '';

        let description = image.title ?? '';
        if (copyright && copyright !== description)
            description = description ? `${description}. ${copyright}` : copyright;

        const link = image.copyrightlink || '';
        return {
            title: isFr ? 'Image du jour (Bing)' : 'Picture of the Day (Bing)',
            author,
            copyright,
            description,
            imageUrl: `${BING_BASE}${image.url}`,
            infoUrl: !link ? BING_BASE : (link.startsWith('http') ? link : `${BING_BASE}${link}`),
        };
    }
}
