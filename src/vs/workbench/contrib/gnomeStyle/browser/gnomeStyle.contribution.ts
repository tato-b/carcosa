/*---------------------------------------------------------------------------------------------
 *  Copyright (c) the Tuxedit contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import './media/gnomeStyle.css';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { localize } from '../../../../nls.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { ConfigurationScope, Extensions, IConfigurationRegistry } from '../../../../platform/configuration/common/configurationRegistry.js';
import { Registry } from '../../../../platform/registry/common/platform.js';
import { workbenchConfigurationNodeBase } from '../../../common/configuration.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { GNOME_STYLE_CLASS, GNOME_STYLE_SETTING, isGnomeStyle } from '../../../services/layout/browser/gnomeStyle.js';
import { IWorkbenchLayoutService } from '../../../services/layout/browser/layoutService.js';

Registry.as<IConfigurationRegistry>(Extensions.Configuration).registerConfiguration({
	...workbenchConfigurationNodeBase,
	properties: {
		[GNOME_STYLE_SETTING]: {
			type: 'boolean',
			default: true,
			scope: ConfigurationScope.APPLICATION,
			description: localize('gnomeStyle', "Controls whether the title bar, tabs, menus, buttons and scroll bars have the shapes and sizes of GNOME applications on Ubuntu. The colors come from the color theme.")
		}
	}
});

/** Turns the style sheet of GNOME on for every window. */
class GnomeStyleContribution extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.gnomeStyle';

	constructor(
		@IConfigurationService private readonly configurationService: IConfigurationService,
		@IWorkbenchLayoutService private readonly layoutService: IWorkbenchLayoutService
	) {
		super();

		this.update();
		this._register(this.layoutService.onDidAddContainer(({ container }) => this.updateContainer(container)));
		this._register(this.configurationService.onDidChangeConfiguration(e => {
			if (e.affectsConfiguration(GNOME_STYLE_SETTING)) {
				this.update();
				this.layoutService.layout();
			}
		}));
	}

	private update(): void {
		for (const container of this.layoutService.containers) {
			this.updateContainer(container);
		}
	}

	private updateContainer(container: HTMLElement): void {
		container.classList.toggle(GNOME_STYLE_CLASS, isGnomeStyle(this.configurationService));
	}
}

registerWorkbenchContribution2(GnomeStyleContribution.ID, GnomeStyleContribution, WorkbenchPhase.BlockStartup);
