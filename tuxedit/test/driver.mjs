/**
 * Starts the app in a separate instance with its own data, away from the
 * installed one, and drives it over the DevTools protocol.
 *
 *   import { launch } from './driver.mjs';
 *   const app = await launch({ args: ['/some/folder'], settings: {...} });
 *   await app.page.keyboard.press('Control+Shift+P');
 *   await app.main('app.getName()');        // runs in the main process
 *   await app.close();
 */

import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, openSync, existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(root, 'package.json'));
const { chromium } = require('playwright-core');

const freePort = () => new Promise((resolve, reject) => {
	const server = createServer();
	server.once('error', reject);
	server.listen(0, '127.0.0.1', () => { const { port } = server.address(); server.close(() => resolve(port)); });
});

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function until(what, check, timeout = 30000) {
	const end = Date.now() + timeout;
	let last;
	while (Date.now() < end) {
		try { const value = await check(); if (value) { return value; } } catch (error) { last = error; }
		await sleep(100);
	}
	throw new Error(`Timed out waiting for ${what}${last ? `: ${last.message}` : ''}`);
}

/** The app to test: TUXEDIT_TEST_APP, or the development build */
export function appCommand() {
	const app = process.env.TUXEDIT_TEST_APP;
	const product = require('./product.json');
	if (app) {
		return { command: join(app, 'Contents', 'MacOS', product.nameShort), args: [], env: {} };
	}
	return {
		command: join(root, '.build', 'electron', `${product.nameLong}.app`, 'Contents', 'MacOS', product.nameShort),
		args: [root, '--disable-extension=vscode.vscode-api-tests'],
		env: { NODE_ENV: 'development', VSCODE_DEV: '1', VSCODE_CLI: '1' }
	};
}

export async function launch({ args = [], settings = {}, env = {}, dir = mkdtempSync(join(tmpdir(), 'tux-')), log = process.env.TUXEDIT_TEST_LOG } = {}) {
	const userDir = join(dir, 'data', 'User');
	mkdirSync(userDir, { recursive: true });
	if (!existsSync(join(userDir, 'settings.json'))) {
		writeFileSync(join(userDir, 'settings.json'), JSON.stringify({
			'workbench.startupEditor': 'none',
			'security.workspace.trust.enabled': false,
			'telemetry.telemetryLevel': 'off',
			'update.mode': 'none',
			'extensions.autoUpdate': false,
			...settings
		}, undefined, '\t'));
	}

	const [cdp, inspect] = [await freePort(), await freePort()];
	const app = appCommand();
	const childEnv = { ...process.env, ...app.env, TUXEDIT_TEST_BACKGROUND: '1', ...env };
	delete childEnv.ELECTRON_RUN_AS_NODE;
	for (const key of Object.keys(childEnv)) {
		if (key.startsWith('VSCODE_') && !(key in app.env) && !(key in env)) {
			delete childEnv[key]; // the tests may run in a terminal of an editor
		}
	}
	const output = log ? openSync(log, 'a') : 'ignore';
	const child = spawn(app.command, [
		...app.args, ...args,
		`--user-data-dir=${join(dir, 'data')}`, `--extensions-dir=${join(dir, 'extensions')}`, `--shared-data-dir=${join(dir, 'shared')}`,
		`--remote-debugging-port=${cdp}`, `--inspect=127.0.0.1:${inspect}`,
		'--use-mock-keychain', '--skip-welcome', '--skip-release-notes', '--disable-updates',
		'--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'
	], { cwd: dir, env: childEnv, stdio: ['ignore', output, output] });

	let exited = false;
	const exit = new Promise(resolve => child.once('exit', (code, signal) => { exited = true; resolve({ code, signal }); }));

	try {
		const browser = await until('the DevTools port', () => {
			if (exited) { throw new Error('the app has exited'); }
			return chromium.connectOverCDP(`http://127.0.0.1:${cdp}`);
		}, 60000);
		const context = browser.contexts()[0];
		const pages = () => context.pages().filter(page => /workbench(-dev)?\.html/.test(page.url()));
		const page = await until('the window', () => pages()[0], 60000);
		await page.waitForSelector('.monaco-workbench', { timeout: 60000 });

		const main = await inspector(inspect);
		return {
			dir, child, exit, browser, context, page, pages,
			exited: () => exited,
			/** Evaluates an expression in the main process, with everything of the electron module in scope */
			main: main.evaluate,
			async close() {
				main.close();
				if (!exited) { child.kill('SIGTERM'); }
				await Promise.race([exit, sleep(8000)]);
				if (!exited) { child.kill('SIGKILL'); await exit; }
				if (!process.env.TUXEDIT_TEST_KEEP) { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
			}
		};
	} catch (error) {
		child.kill('SIGKILL');
		throw error;
	}
}

async function inspector(port) {
	const [target] = await until('the inspector', async () => (await fetch(`http://127.0.0.1:${port}/json/list`)).json());
	const socket = new WebSocket(target.webSocketDebuggerUrl);
	await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
	let id = 0;
	const pending = new Map();
	socket.onmessage = event => {
		const message = JSON.parse(event.data);
		pending.get(message.id)?.(message);
		pending.delete(message.id);
	};
	const send = (method, params) => new Promise(resolve => { pending.set(++id, resolve); socket.send(JSON.stringify({ id, method, params })); });
	return {
		async evaluate(expression) {
			const { result, error } = await send('Runtime.evaluate', {
				expression: `(async () => { const require = process.mainModule?.require ?? process.getBuiltinModule('module').createRequire(process.resourcesPath + '/x.js'); const electron = process.getBuiltinModule('module').createRequire('${root}/x.js')('electron'); const { app, BrowserWindow, Menu, screen, systemPreferences } = electron; return (${expression}); })()`,
				awaitPromise: true, returnByValue: true
			});
			if (error || result.exceptionDetails) {
				throw new Error(error?.message ?? result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
			}
			return result.result.value;
		},
		close: () => socket.close()
	};
}

/** Processes that were started from a directory, to find what a test left behind */
export function leftovers(dir) {
	return execFileSync('/bin/ps', ['-axo', 'pid=,command=']).toString().split('\n').filter(line => line.includes(dir));
}
