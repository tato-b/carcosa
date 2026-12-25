// Finds code that asks for the platform and that nobody has looked at yet, for example after a merge of a new
// version of VS Code. src/vs/base/common/platform.ts says "Linux" on macOS, so new code that needs the real system
// has to import isMacintoshHost instead of isMacintosh. See docs/INVENTORY.md.
//   node check-platform.mjs            lists the lines that are new
//   node check-platform.mjs --accept   takes the present state as the one that was reviewed
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);
const baselineFile = join(here, 'platform-baseline.json');
const pattern = String.raw`isMacintosh|isLinux([^a-zA-Z]|Host|Snap|$)|isMac([^a-zA-Z]|$)|OperatingSystem\.(Macintosh|Linux)|process\.platform|'darwin'|\.mac([^a-zA-Z0-9_-]|$)|IsMacContext|IsLinuxContext|[Pp]latform\.(Mac|Linux)([^a-zA-Z]|$)`;

const output = execFileSync('git', ['grep', '-nE', '--untracked', pattern, '--', 'src/*.ts', 'src/*.css', 'src/*.html', 'extensions/*.ts', ':!*/test/*', ':!*.test.ts', ':!*.d.ts', ':!extensions/copilot'], { cwd: root, maxBuffer: 1 << 28 }).toString();
const found = {};
const places = new Map();
for (const line of output.split('\n').filter(Boolean)) {
	const [, file, number, text] = /^(.*?):(\d+):(.*)$/.exec(line);
	const hash = createHash('sha1').update(text.trim()).digest('hex').slice(0, 8);
	(found[file] ??= new Set()).add(hash);
	places.set(`${file} ${hash}`, `${file}:${number}: ${text.trim().slice(0, 160)}`);
}

if (process.argv.includes('--accept')) {
	const lines = Object.keys(found).sort().map(file => `\t${JSON.stringify(file)}: ${JSON.stringify([...found[file]].sort().join(' '))}`);
	writeFileSync(baselineFile, `{\n${lines.join(',\n')}\n}\n`);
	console.log(`${places.size} lines in ${lines.length} files`);
} else {
	const baseline = existsSync(baselineFile) ? JSON.parse(readFileSync(baselineFile, 'utf8')) : {};
	const news = Object.keys(found).flatMap(file => [...found[file]].filter(hash => !baseline[file]?.split(' ').includes(hash)).map(hash => places.get(`${file} ${hash}`)));
	if (news.length) {
		console.error(`${news.join('\n')}\n\n${news.length} lines ask for the platform and were not reviewed. See tuxedit/docs/INVENTORY.md, then run: node tuxedit/check-platform.mjs --accept`);
		process.exit(1);
	}
	console.log('Platform checks: nothing new');
}
