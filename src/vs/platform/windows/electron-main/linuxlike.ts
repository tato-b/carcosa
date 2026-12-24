/*---------------------------------------------------------------------------------------------
 *  Copyright (c) the Tuxedit contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import electron from 'electron';
import { existsSync } from 'fs';
import { createRequire } from 'module';
import { Color } from '../../../base/common/color.js';
import { join } from '../../../base/common/path.js';
import { isMacintoshHost } from '../../../base/common/platform.js';
import { IConfigurationService } from '../../configuration/common/configuration.js';
import { ILogService } from '../../log/common/log.js';

/** The native module in tuxedit/native, which does what the window manager and the toolkit do on Linux. */
interface ILinuxLikeModule {
	decorate(handle: Buffer, options: { dark?: boolean; fullscreen?: boolean }): void;
	getWorkArea(handle: Buffer): electron.Rectangle;
	setKeyboard(options: { commandIsControl: boolean; leftOptionIsAlt: boolean; rightOptionIsAlt: boolean }): void;
}

export const enum KeyboardSetting {
	CommandKey = 'keyboard.commandKey',
	OptionKey = 'keyboard.optionKey'
}

let nativeModule: ILinuxLikeModule | undefined;

/**
 * Has to be called before the first window opens.
 */
export function initializeLinuxLike(appRoot: string, configurationService: IConfigurationService, logService: ILogService): void {
	if (!isMacintoshHost) {
		return;
	}

	// Text is what the keyboard says: no accents when a key is held, no typographic quotes
	const booleans: { [key: string]: boolean } = {
		ApplePressAndHoldEnabled: false,
		NSAutomaticCapitalizationEnabled: false,
		NSAutomaticDashSubstitutionEnabled: false,
		NSAutomaticPeriodSubstitutionEnabled: false,
		NSAutomaticQuoteSubstitutionEnabled: false,
		NSAutomaticSpellingCorrectionEnabled: false,
		NSAutomaticTextCompletionEnabled: false,
		AppleEnableSwipeNavigateWithScrolls: false,
		NSQuitAlwaysKeepsWindows: false
	};
	for (const key in booleans) {
		electron.systemPreferences.setUserDefault(key, 'boolean', booleans[key]);
	}
	electron.systemPreferences.setUserDefault('AppleShowScrollBars', 'string', 'Always');
	electron.systemPreferences.setUserDefault('AppleActionOnDoubleClick', 'string', 'Maximize'); // on the title bar

	const path = [join(appRoot, 'linuxlike.node'), join(appRoot, '.build', 'tuxedit', 'linuxlike.node')].find(candidate => existsSync(candidate));
	try {
		if (!path) {
			throw new Error('linuxlike.node not found');
		}
		nativeModule = createRequire(import.meta.url)(path) as ILinuxLikeModule;
	} catch (error) {
		logService.error('[linuxlike] windows and keys are not like on Linux', error);
		return;
	}

	const updateKeyboard = () => {
		const option = configurationService.getValue<string>(KeyboardSetting.OptionKey);
		nativeModule?.setKeyboard({
			commandIsControl: configurationService.getValue(KeyboardSetting.CommandKey) !== 'super',
			leftOptionIsAlt: option !== 'right' && option !== 'none',
			rightOptionIsAlt: option !== 'left' && option !== 'none'
		});
	};
	updateKeyboard();
	configurationService.onDidChangeConfiguration(e => {
		if (e.affectsConfiguration('keyboard')) {
			updateKeyboard();
		}
	});
}

export function isDarkColor(color: string | undefined): boolean {
	return !color || Color.fromHex(color).isDarker();
}

/** Gives a window without a native frame the corners and the shadow it has on Linux. */
export function decorateWindow(win: electron.BrowserWindow, options: { dark?: boolean; fullscreen?: boolean }): void {
	if (!win.isDestroyed()) {
		nativeModule?.decorate(win.getNativeWindowHandle(), options);
	}
}
