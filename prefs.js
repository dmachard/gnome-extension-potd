import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class PotdPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage();
        window.add(page);

        const sourcesGroup = new Adw.PreferencesGroup({
            title: 'Image Sources',
            description: 'The extension rotates between enabled sources throughout the day. If only one is enabled, it stays fixed.',
        });
        page.add(sourcesGroup);

        for (const [key, title] of [
            ['enable-bing', 'Bing'],
            ['enable-wikimedia', 'Wikimedia Commons'],
            ['enable-spotlight', 'Windows Spotlight'],
        ]) {
            const row = new Adw.SwitchRow({ title, subtitle: `Include new images from ${title}` });
            settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
            sourcesGroup.add(row);
        }

        const changesValues = [1, 2, 3, 4, 6, 8, 12, 24];
        const changesRow = new Adw.ComboRow({
            title: 'Changes per day',
            model: Gtk.StringList.new(changesValues.map(n => `${n} (Every ${24 / n}h)`)),
        });
        const changesIdx = changesValues.indexOf(settings.get_int('changes-per-day'));
        changesRow.selected = changesIdx !== -1 ? changesIdx : 2;
        changesRow.connect('notify::selected', () => {
            settings.set_int('changes-per-day', changesValues[changesRow.selected]);
        });
        sourcesGroup.add(changesRow);

        const displayGroup = new Adw.PreferencesGroup({
            title: 'Display',
            description: 'Configure how the image is displayed on your desktop',
        });
        page.add(displayGroup);

        const placementValues = ['zoom', 'centered', 'wallpaper', 'scaled', 'stretched', 'spanned', 'none'];
        const placementRow = new Adw.ComboRow({
            title: 'Image placement',
            model: Gtk.StringList.new(placementValues.map(v => v[0].toUpperCase() + v.slice(1))),
        });
        const placementIdx = placementValues.indexOf(settings.get_string('picture-options'));
        if (placementIdx !== -1)
            placementRow.selected = placementIdx;
        placementRow.connect('notify::selected', () => {
            settings.set_string('picture-options', placementValues[placementRow.selected]);
        });
        displayGroup.add(placementRow);

        const downloadsGroup = new Adw.PreferencesGroup({ title: 'Downloads' });
        page.add(downloadsGroup);

        const defaultDir = GLib.build_filenamev([GLib.get_user_cache_dir(), 'potd']);
        const getActiveDir = () => settings.get_string('download-folder') || defaultDir;

        const folderRow = new Adw.ActionRow({
            title: 'Download folder',
            subtitle: getActiveDir(),
        });

        const openButton = new Gtk.Button({ label: 'Open folder', valign: Gtk.Align.CENTER });
        openButton.connect('clicked', () => {
            const dirPath = getActiveDir();
            GLib.mkdir_with_parents(dirPath, 0o755);
            Gtk.FileLauncher.new(Gio.File.new_for_path(dirPath)).launch(window, null, null);
        });

        const changeButton = new Gtk.Button({ label: 'Change folder', valign: Gtk.Align.CENTER });
        changeButton.connect('clicked', () => {
            const dialog = new Gtk.FileDialog({
                title: 'Select Download Folder',
                initial_folder: Gio.File.new_for_path(getActiveDir()),
            });
            dialog.select_folder(window, null, (dlg, res) => {
                try {
                    const path = dlg.select_folder_finish(res)?.get_path();
                    if (path) {
                        settings.set_string('download-folder', path);
                        folderRow.subtitle = path;
                    }
                } catch (_e) { }
            });
        });

        folderRow.add_suffix(openButton);
        folderRow.add_suffix(changeButton);
        downloadsGroup.add(folderRow);
    }
}
