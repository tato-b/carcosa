/*---------------------------------------------------------------------------------------------
 *  Copyright (c) the Tuxedit contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Makes a window of Chromium on macOS look like one on Linux to the code in it.
 *
 * - `navigator.platform` says Linux. Libraries, such as the terminal, take the meaning of keys from it.
 * - Ctrl with the left mouse button: Chromium on macOS sends a context menu instead of a click then. So
 *   the native module (tuxedit/native) passes it on as Command, and this turns it into Ctrl again.
 *
 * Webviews have the same code in `webview/browser/pre/index.html`.
 */
export function applyLinuxDom(targetWindow: Window & typeof globalThis): void {
	Object.defineProperty(targetWindow.Navigator.prototype, 'platform', { get: () => 'Linux x86_64', configurable: true });

	const prototype = targetWindow.MouseEvent.prototype;
	const ctrlKey = Object.getOwnPropertyDescriptor(prototype, 'ctrlKey')?.get;
	const metaKey = Object.getOwnPropertyDescriptor(prototype, 'metaKey')?.get;
	if (ctrlKey && metaKey) {
		Object.defineProperty(prototype, 'ctrlKey', { get(this: MouseEvent) { return ctrlKey.call(this) || metaKey.call(this); }, configurable: true, enumerable: true });
		Object.defineProperty(prototype, 'metaKey', { get: () => false, configurable: true, enumerable: true });
	}
}
