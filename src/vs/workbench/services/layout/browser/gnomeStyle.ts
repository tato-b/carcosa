/*---------------------------------------------------------------------------------------------
 *  Copyright (c) the Carcosa contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';

export const GNOME_STYLE_SETTING = 'workbench.gnomeStyle';

/** The header bar of a GTK application with the Yaru theme, with its bottom border */
export const GNOME_TITLEBAR_HEIGHT = 47;

/** The class of a window that has the style */
export const GNOME_STYLE_CLASS = 'gnome-style';

/** A row of editor tabs: the 34px that gnomeStyle.css gives a tab, and the padding of 4px above and below it */
export const GNOME_TAB_ROW_HEIGHT = 42;

export function isGnomeStyle(configurationService: IConfigurationService): boolean {
	return configurationService.getValue(GNOME_STYLE_SETTING) === true;
}
