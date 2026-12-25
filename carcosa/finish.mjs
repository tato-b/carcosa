// The last steps for the packaged application, before it gets signed:
//   node finish.mjs <path of the .app>
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const app = process.argv[2];
const contents = join(app, 'Contents');
const resources = join(contents, 'Resources');
const root = join(resources, 'app');
const product = JSON.parse(readFileSync(join(root, 'product.json'), 'utf8'));

// 1. A third of the size are source maps
for (const file of readdirSync(join(root, 'out'), { recursive: true })) {
	if (file.endsWith('.map')) {
		rmSync(join(root, 'out', file));
	}
}

// 2. The texts call the application by its own name. "VS Code" stays where it is about something else, such as an
//    extension for VS Code. Extensions don't come from Microsoft.
const other = String.raw`(?! (?:Insiders|Speech|Server|[Ee]xtensions?|Extensions? Marketplace|Marketplace|for the Web|for Web|API)\b)`;
const names = new RegExp(`(?<!Remote )(?:Visual Studio Code|VS Code)${other}`, 'g');
const rename = value => typeof value === 'string' ? value.replace(names, product.nameLong).replace('are fetched from a Microsoft online service', 'are fetched from an online service')
	: Array.isArray(value) ? value.map(rename)
		: value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, rename(entry)]))
			: value;
const texts = [join(root, 'out', 'nls.messages.json')];
for (const extension of readdirSync(join(root, 'extensions'))) {
	texts.push(join(root, 'extensions', extension, 'package.nls.json'));
}
let changed = 0;
for (const file of texts.filter(existsSync)) {
	const before = JSON.parse(readFileSync(file, 'utf8'));
	const after = rename(before);
	if (JSON.stringify(before) !== JSON.stringify(after)) {
		writeFileSync(file, JSON.stringify(after));
		changed++;
	}
}
console.log(`Names: ${changed} files changed`);

// 3. Properties of the bundles
const plist = (file, ...commands) => {
	for (const command of commands) {
		try {
			execFileSync('/usr/libexec/PlistBuddy', ['-c', command, file], { stdio: 'pipe' });
		} catch (error) {
			if (!command.startsWith('Delete')) { throw error; }
		}
	}
};
const fonts = readdirSync(join(root, 'resources', 'fonts')).filter(file => file.endsWith('.ttf'));
const addFonts = bundle => {
	// The pages of extensions are in processes of their own, and don't see the fonts that the workbench loads
	const folder = join(bundle, 'Contents', 'Resources', 'fonts');
	mkdirSync(folder, { recursive: true });
	for (const font of fonts) {
		copyFileSync(join(root, 'resources', 'fonts', font), join(folder, font));
	}
	plist(join(bundle, 'Contents', 'Info.plist'), 'Delete :ATSApplicationFontsPath', 'Add :ATSApplicationFontsPath string fonts');
};
addFonts(app);
for (const helper of readdirSync(join(contents, 'Frameworks')).filter(file => file.endsWith('(Renderer).app'))) {
	addFonts(join(contents, 'Frameworks', helper));
}

const info = join(contents, 'Info.plist');
const types = JSON.parse(execFileSync('/usr/bin/plutil', ['-extract', 'CFBundleDocumentTypes', 'json', '-o', '-', info]).toString());
for (let i = 0; i < types.length; i++) {
	// Can open these files, but must not become the default for them without being asked
	plist(info, `Delete :CFBundleDocumentTypes:${i}:LSHandlerRank`, `Add :CFBundleDocumentTypes:${i}:LSHandlerRank string Alternate`);
}
console.log(`Fonts: ${fonts.length}, document types: ${types.length}`);
