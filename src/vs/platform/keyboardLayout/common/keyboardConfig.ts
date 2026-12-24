/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as nls from '../../../nls.js';
import { IConfigurationService } from '../../configuration/common/configuration.js';
import { isLinuxHost, isMacintoshHost, isNative, OS, OperatingSystem } from '../../../base/common/platform.js';
import { ConfigurationScope, Extensions as ConfigExtensions, IConfigurationNode, IConfigurationRegistry } from '../../configuration/common/configurationRegistry.js';
import { Registry } from '../../registry/common/platform.js';
import { WAYLAND_KEYMAP_SETTING_ID } from './keyboardLayoutService.js';

export const enum DispatchConfig {
	Code,
	KeyCode
}

export interface IKeyboardConfig {
	dispatch: DispatchConfig;
	mapAltGrToCtrlAlt: boolean;
}

export function readKeyboardConfig(configurationService: IConfigurationService): IKeyboardConfig {
	const keyboard = configurationService.getValue<{ dispatch: string; mapAltGrToCtrlAlt: boolean } | undefined>('keyboard');
	const dispatch = (keyboard?.dispatch === 'keyCode' ? DispatchConfig.KeyCode : DispatchConfig.Code);
	const mapAltGrToCtrlAlt = Boolean(keyboard?.mapAltGrToCtrlAlt);
	return { dispatch, mapAltGrToCtrlAlt };
}

const configurationRegistry = Registry.as<IConfigurationRegistry>(ConfigExtensions.Configuration);
const keyboardConfiguration: IConfigurationNode = {
	'id': 'keyboard',
	'order': 15,
	'type': 'object',
	'title': nls.localize('keyboardConfigurationTitle', "Keyboard"),
	'properties': {
		'keyboard.dispatch': {
			scope: ConfigurationScope.APPLICATION,
			type: 'string',
			enum: ['code', 'keyCode'],
			default: 'code',
			markdownDescription: nls.localize('dispatch', "Controls the dispatching logic for key presses to use either `code` (recommended) or `keyCode`."),
			included: OS === OperatingSystem.Macintosh || OS === OperatingSystem.Linux
		},
		'keyboard.mapAltGrToCtrlAlt': {
			scope: ConfigurationScope.APPLICATION,
			type: 'boolean',
			default: false,
			markdownDescription: nls.localize('mapAltGrToCtrlAlt', "Controls if the AltGraph+ modifier should be treated as Ctrl+Alt+."),
			included: OS === OperatingSystem.Windows
		},
		'keyboard.commandKey': {
			scope: ConfigurationScope.APPLICATION,
			type: 'string',
			enum: ['ctrl', 'super'],
			enumDescriptions: [
				nls.localize('commandKey.ctrl', "The Command key works like Ctrl."),
				nls.localize('commandKey.super', "The Command key is the Super key.")
			],
			default: 'ctrl',
			markdownDescription: nls.localize('commandKey', "Controls what the Command key does. The Ctrl key always works as Ctrl."),
			included: isNative && isMacintoshHost
		},
		'keyboard.optionKey': {
			scope: ConfigurationScope.APPLICATION,
			type: 'string',
			enum: ['both', 'left', 'right', 'none'],
			enumDescriptions: [
				nls.localize('optionKey.both', "Both Option keys work as Alt."),
				nls.localize('optionKey.left', "The left Option key works as Alt, the right one types special characters."),
				nls.localize('optionKey.right', "The right Option key works as Alt, the left one types special characters."),
				nls.localize('optionKey.none', "Both Option keys type special characters.")
			],
			default: 'both',
			markdownDescription: nls.localize('optionKey', "Controls which Option keys work as the Alt key."),
			included: isNative && isMacintoshHost
		},
		[WAYLAND_KEYMAP_SETTING_ID]: {
			scope: ConfigurationScope.APPLICATION,
			type: 'boolean',
			default: true,
			tags: ['experimental'],
			experiment: {
				mode: 'startup'
			},
			markdownDescription: nls.localize('waylandKeymap', "Controls whether the keyboard layout is read from the Wayland compositor, when one is available, instead of from the X server. When the keymap has several layouts, the active one is told from the keys you press. Changes take effect after a restart."),
			included: isLinuxHost
		}
	}
};

configurationRegistry.registerConfiguration(keyboardConfiguration);
