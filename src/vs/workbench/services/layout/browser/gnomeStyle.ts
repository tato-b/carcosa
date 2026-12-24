/*---------------------------------------------------------------------------------------------
 *  Copyright (c) the Tuxedit contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';

export const GNOME_STYLE_SETTING = 'workbench.gnomeStyle';

/** The header bar of a GTK application with the Yaru theme, with its bottom border */
export const GNOME_TITLEBAR_HEIGHT = 47;

export function isGnomeStyle(configurationService: IConfigurationService): boolean {
	return configurationService.getValue(GNOME_STYLE_SETTING) === true;
}
