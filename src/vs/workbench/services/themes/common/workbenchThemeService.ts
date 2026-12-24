/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { refineServiceDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { Event } from '../../../../base/common/event.js';
import { Color } from '../../../../base/common/color.js';
import { IColorTheme, IThemeService, IFileIconTheme, IProductIconTheme } from '../../../../platform/theme/common/themeService.js';
import { ConfigurationTarget } from '../../../../platform/configuration/common/configuration.js';
import { isBoolean, isString } from '../../../../base/common/types.js';
import { IconContribution, IconDefinition } from '../../../../platform/theme/common/iconRegistry.js';
import { ColorScheme, ThemeTypeSelector } from '../../../../platform/theme/common/theme.js';
import { IDisposable } from '../../../../base/common/lifecycle.js';

export const IWorkbenchThemeService = refineServiceDecorator<IThemeService, IWorkbenchThemeService>(IThemeService);

export const THEME_SCOPE_OPEN_PAREN = '[';
export const THEME_SCOPE_CLOSE_PAREN = ']';
export const THEME_SCOPE_WILDCARD = '*';

export const themeScopeRegex = /\[(.+?)\]/g;

export enum ThemeSettings {
	COLOR_THEME = 'workbench.colorTheme',
	FILE_ICON_THEME = 'workbench.iconTheme',
	PRODUCT_ICON_THEME = 'workbench.productIconTheme',
	COLOR_CUSTOMIZATIONS = 'workbench.colorCustomizations',
	TOKEN_COLOR_CUSTOMIZATIONS = 'editor.tokenColorCustomizations',
	SEMANTIC_TOKEN_COLOR_CUSTOMIZATIONS = 'editor.semanticTokenColorCustomizations',

	PREFERRED_DARK_THEME = 'workbench.preferredDarkColorTheme',
	PREFERRED_LIGHT_THEME = 'workbench.preferredLightColorTheme',
	PREFERRED_HC_DARK_THEME = 'workbench.preferredHighContrastColorTheme', /* id kept for compatibility reasons */
	PREFERRED_HC_LIGHT_THEME = 'workbench.preferredHighContrastLightColorTheme',
	DETECT_COLOR_SCHEME = 'window.autoDetectColorScheme',
	DETECT_HC = 'window.autoDetectHighContrast',

	SYSTEM_COLOR_THEME = 'window.systemColorTheme'
}

export namespace ThemeSettingDefaults {
	export const COLOR_THEME_DARK = 'Yaru Dark';
	export const COLOR_THEME_LIGHT = 'Yaru Light';
	export const COLOR_THEME_HC_DARK = 'Default High Contrast';
	export const COLOR_THEME_HC_LIGHT = 'Default High Contrast Light';

	export const FILE_ICON_THEME = 'vs-seti';
	export const PRODUCT_ICON_THEME = 'Default';
}

/**
 * Migrates legacy theme settings IDs to their current equivalents.
 * Theme IDs were simplified: "Default" prefix was removed from built-in themes,
 * and "Experimental" prefix was replaced when VS Code themes became GA.
 */
export function migrateThemeSettingsId(settingsId: string): string {
	switch (settingsId) {
		case 'Default Dark Modern': return 'Dark Modern';
		case 'Default Light Modern': return 'Light Modern';
		case 'Default Dark+': return 'Dark+';
		case 'Default Light+': return 'Light+';
		case 'Experimental Dark':
		case 'VS Code Dark':
			return 'Dark 2026';
		case 'Experimental Light':
		case 'VS Code Light':
			return 'Light 2026';
	}
	return settingsId;
}

export const COLOR_THEME_DARK_INITIAL_COLORS = {
	'actionBar.toggledBackground': '#383a49',
	'activityBar.activeBorder': '#E95420',
	'activityBar.background': '#222222',
	'activityBar.border': '#181818',
	'activityBar.foreground': '#F7F7F7',
	'activityBar.inactiveForeground': '#B5B5B5',
	'activityBarBadge.background': '#E95420',
	'activityBarBadge.foreground': '#FFFFFF',
	'badge.background': '#E95420',
	'badge.foreground': '#FFFFFF',
	'button.background': '#0D761D',
	'button.border': '#073F0F',
	'button.foreground': '#FFFFFF',
	'button.hoverBackground': '#0F8A22',
	'button.secondaryBackground': '#373737',
	'button.secondaryForeground': '#F7F7F7',
	'button.secondaryHoverBackground': '#3C3C3C',
	'chat.slashCommandBackground': '#26477866',
	'chat.slashCommandForeground': '#85B6FF',
	'chat.editedFileForeground': '#E2C08D',
	'checkbox.background': '#1F1F1F',
	'checkbox.border': '#3D3D3D',
	'debugToolBar.background': '#2C2C2C',
	'descriptionForeground': '#B5B5B5',
	'dropdown.background': '#373737',
	'dropdown.border': '#181818',
	'dropdown.foreground': '#F7F7F7',
	'dropdown.listBackground': '#1D1D1D',
	'editor.background': '#1C1C1F',
	'editor.findMatchBackground': '#F5C21199',
	'editor.foreground': '#FFFFFF',
	'editor.inactiveSelectionBackground': '#E9542040',
	'editor.selectionHighlightBackground': '#E9542033',
	'editorGroup.border': '#181818',
	'editorGroupHeader.tabsBackground': '#222222',
	'editorGroupHeader.tabsBorder': '#181818',
	'editorGutter.addedBackground': '#57E389',
	'editorGutter.deletedBackground': '#F66151',
	'editorGutter.modifiedBackground': '#62A0EA',
	'editorIndentGuide.activeBackground1': '#929292',
	'editorIndentGuide.background1': '#3D3D3D',
	'editorLineNumber.activeForeground': '#F7F7F7',
	'editorLineNumber.foreground': '#929292',
	'editorOverviewRuler.border': '#181818',
	'editorWidget.background': '#2C2C2C',
	'errorForeground': '#F66151',
	'focusBorder': '#EF8661B3',
	'foreground': '#F7F7F7',
	'icon.foreground': '#F7F7F7',
	'input.background': '#1F1F1F',
	'input.border': '#181818',
	'input.foreground': '#F7F7F7',
	'input.placeholderForeground': '#929292',
	'inputOption.activeBackground': '#E9542033',
	'inputOption.activeBorder': '#EF8661B3',
	'keybindingLabel.foreground': '#F7F7F7',
	'list.activeSelectionIconForeground': '#FFFFFF',
	'list.dropBackground': '#E9542033',
	'menu.background': '#1D1D1D',
	'menu.border': '#181818',
	'menu.foreground': '#F7F7F7',
	'menu.selectionBackground': '#E95420',
	'menu.separatorBackground': '#3D3D3D',
	'notificationCenterHeader.background': '#2C2C2C',
	'notificationCenterHeader.foreground': '#F7F7F7',
	'notifications.background': '#2C2C2C',
	'notifications.border': '#181818',
	'notifications.foreground': '#F7F7F7',
	'panel.background': '#1C1C1F',
	'panel.border': '#181818',
	'panelInput.border': '#2B2B2B',
	'panelTitle.activeBorder': '#E95420',
	'panelTitle.activeForeground': '#F7F7F7',
	'panelTitle.inactiveForeground': '#B5B5B5',
	'peekViewEditor.background': '#1C1C1F',
	'peekViewEditor.matchHighlightBackground': '#F5C21140',
	'peekViewResult.background': '#272727',
	'peekViewResult.matchHighlightBackground': '#F5C21140',
	'pickerGroup.border': '#3D3D3D',
	'ports.iconRunningProcessForeground': '#369432',
	'progressBar.background': '#E95420',
	'quickInput.background': '#2C2C2C',
	'quickInput.foreground': '#F7F7F7',
	'settings.dropdownBackground': '#313131',
	'settings.dropdownBorder': '#181818',
	'settings.headerForeground': '#F7F7F7',
	'settings.modifiedItemIndicator': '#BB800966',
	'sideBar.background': '#272727',
	'sideBar.border': '#181818',
	'sideBar.foreground': '#F7F7F7',
	'sideBarSectionHeader.background': '#272727',
	'sideBarSectionHeader.border': '#181818',
	'sideBarSectionHeader.foreground': '#F7F7F7',
	'sideBarTitle.foreground': '#F7F7F7',
	'statusBar.background': '#222222',
	'statusBar.border': '#181818',
	'statusBar.debuggingBackground': '#E95420',
	'statusBar.debuggingForeground': '#FFFFFF',
	'statusBar.focusBorder': '#EF8661B3',
	'statusBar.foreground': '#B5B5B5',
	'statusBar.noFolderBackground': '#222222',
	'statusBarItem.focusBorder': '#EF8661B3',
	'statusBarItem.prominentBackground': '#E95420',
	'statusBarItem.remoteBackground': '#373737',
	'statusBarItem.remoteForeground': '#F7F7F7',
	'tab.activeBackground': '#1C1C1F',
	'tab.activeBorder': '#00000000',
	'tab.activeBorderTop': '#00000000',
	'tab.activeForeground': '#F7F7F7',
	'tab.border': '#00000000',
	'tab.hoverBackground': '#F7F7F712',
	'tab.inactiveBackground': '#222222',
	'tab.inactiveForeground': '#B5B5B5',
	'tab.lastPinnedBorder': '#F7F7F726',
	'tab.selectedBackground': '#37373D',
	'tab.selectedBorderTop': '#6caddf',
	'tab.selectedForeground': '#FFFFFF',
	'tab.unfocusedActiveBorder': '#00000000',
	'tab.unfocusedActiveBorderTop': '#00000000',
	'tab.unfocusedHoverBackground': '#F7F7F712',
	'terminal.foreground': '#FFFFFF',
	'terminal.inactiveSelectionBackground': '#FFFFFF',
	'terminal.tab.activeBorder': '#00000000',
	'textBlockQuote.background': '#2C2C2C',
	'textBlockQuote.border': '#3D3D3D',
	'textCodeBlock.background': '#F7F7F712',
	'textLink.activeForeground': '#F08763',
	'textLink.foreground': '#F08763',
	'textPreformat.background': '#F7F7F712',
	'textPreformat.foreground': '#B5B5B5',
	'textSeparator.foreground': '#3D3D3D',
	'titleBar.activeBackground': '#222222',
	'titleBar.activeForeground': '#F7F7F7',
	'titleBar.border': '#181818',
	'titleBar.inactiveBackground': '#2C2C2C',
	'titleBar.inactiveForeground': '#929292',
	'welcomePage.progress.foreground': '#0078D4',
	'welcomePage.tileBackground': '#2B2B2B',
	'widget.border': '#181818'
};

export const COLOR_THEME_LIGHT_INITIAL_COLORS = {
	'actionBar.toggledBackground': '#dddddd',
	'activityBar.activeBorder': '#E95420',
	'activityBar.background': '#EBEBEB',
	'activityBar.border': '#C7C7C7',
	'activityBar.foreground': '#3D3D3D',
	'activityBar.inactiveForeground': '#5E5E5E',
	'activityBarBadge.background': '#E95420',
	'activityBarBadge.foreground': '#FFFFFF',
	'badge.background': '#E95420',
	'badge.foreground': '#FFFFFF',
	'button.background': '#0E8420',
	'button.border': '#0B6B1A',
	'button.foreground': '#FFFFFF',
	'button.hoverBackground': '#0C731C',
	'button.secondaryBackground': '#FFFFFF',
	'button.secondaryForeground': '#3D3D3D',
	'button.secondaryHoverBackground': '#F2F2F2',
	'chat.slashCommandBackground': '#ADCEFF7A',
	'chat.slashCommandForeground': '#26569E',
	'chat.editedFileForeground': '#895503',
	'checkbox.background': '#FFFFFF',
	'checkbox.border': '#D9D9D9',
	'descriptionForeground': '#5E5E5E',
	'diffEditor.unchangedRegionBackground': '#f8f8f8',
	'dropdown.background': '#FFFFFF',
	'dropdown.border': '#C7C7C7',
	'dropdown.foreground': '#3D3D3D',
	'dropdown.listBackground': '#FFFFFF',
	'editor.background': '#FFFFFF',
	'editor.foreground': '#3D3D3D',
	'editor.inactiveSelectionBackground': '#E954202E',
	'editor.selectionHighlightBackground': '#E9542024',
	'editorGroup.border': '#C7C7C7',
	'editorGroupHeader.tabsBackground': '#EBEBEB',
	'editorGroupHeader.tabsBorder': '#C7C7C7',
	'editorGutter.addedBackground': '#0E8420',
	'editorGutter.deletedBackground': '#C01C28',
	'editorGutter.modifiedBackground': '#1A5FB4',
	'editorIndentGuide.activeBackground1': '#767676',
	'editorIndentGuide.background1': '#D9D9D9',
	'editorLineNumber.activeForeground': '#3D3D3D',
	'editorLineNumber.foreground': '#767676',
	'editorOverviewRuler.border': '#C7C7C7',
	'editorSuggestWidget.background': '#FAFAFA',
	'editorWidget.background': '#FAFAFA',
	'errorForeground': '#C7162B',
	'focusBorder': '#EF8661B3',
	'foreground': '#3D3D3D',
	'icon.foreground': '#3D3D3D',
	'input.background': '#FFFFFF',
	'input.border': '#C7C7C7',
	'input.foreground': '#3D3D3D',
	'input.placeholderForeground': '#767676',
	'inputOption.activeBackground': '#E9542033',
	'inputOption.activeBorder': '#EF8661B3',
	'inputOption.activeForeground': '#3D3D3D',
	'keybindingLabel.foreground': '#3D3D3D',
	'list.activeSelectionBackground': '#E95420',
	'list.activeSelectionForeground': '#FFFFFF',
	'list.activeSelectionIconForeground': '#FFFFFF',
	'list.focusAndSelectionOutline': '#EF8661B3',
	'list.hoverBackground': '#3D3D3D12',
	'menu.border': '#C7C7C7',
	'menu.selectionBackground': '#E95420',
	'menu.selectionForeground': '#FFFFFF',
	'notebook.cellBorderColor': '#E5E5E5',
	'notebook.selectedCellBackground': '#C8DDF150',
	'notificationCenterHeader.background': '#FAFAFA',
	'notificationCenterHeader.foreground': '#3D3D3D',
	'notifications.background': '#FAFAFA',
	'notifications.border': '#C7C7C7',
	'notifications.foreground': '#3D3D3D',
	'panel.background': '#FFFFFF',
	'panel.border': '#C7C7C7',
	'panelInput.border': '#E5E5E5',
	'panelTitle.activeBorder': '#E95420',
	'panelTitle.activeForeground': '#3D3D3D',
	'panelTitle.inactiveForeground': '#5E5E5E',
	'peekViewEditor.matchHighlightBackground': '#F5C21140',
	'peekViewResult.background': '#FAFAFA',
	'peekViewResult.matchHighlightBackground': '#F5C21140',
	'pickerGroup.border': '#D9D9D9',
	'pickerGroup.foreground': '#B83A0E',
	'ports.iconRunningProcessForeground': '#369432',
	'progressBar.background': '#E95420',
	'quickInput.background': '#FAFAFA',
	'quickInput.foreground': '#3D3D3D',
	'searchEditor.textInputBorder': '#CECECE',
	'settings.dropdownBackground': '#FFFFFF',
	'settings.dropdownBorder': '#C7C7C7',
	'settings.headerForeground': '#3D3D3D',
	'settings.modifiedItemIndicator': '#BB800966',
	'settings.numberInputBorder': '#C7C7C7',
	'settings.textInputBorder': '#C7C7C7',
	'sideBar.background': '#FAFAFA',
	'sideBar.border': '#C7C7C7',
	'sideBar.foreground': '#3D3D3D',
	'sideBarSectionHeader.background': '#FAFAFA',
	'sideBarSectionHeader.border': '#C7C7C7',
	'sideBarSectionHeader.foreground': '#3D3D3D',
	'sideBarTitle.foreground': '#3D3D3D',
	'statusBar.background': '#EBEBEB',
	'statusBar.border': '#C7C7C7',
	'statusBar.debuggingBackground': '#E95420',
	'statusBar.debuggingForeground': '#FFFFFF',
	'statusBar.focusBorder': '#EF8661B3',
	'statusBar.foreground': '#5E5E5E',
	'statusBar.noFolderBackground': '#EBEBEB',
	'statusBarItem.compactHoverBackground': '#3D3D3D1A',
	'statusBarItem.errorBackground': '#C7162B',
	'statusBarItem.focusBorder': '#EF8661B3',
	'statusBarItem.hoverBackground': '#3D3D3D1A',
	'statusBarItem.prominentBackground': '#E95420',
	'statusBarItem.remoteBackground': '#FFFFFF',
	'statusBarItem.remoteForeground': '#3D3D3D',
	'tab.activeBackground': '#FFFFFF',
	'tab.activeBorder': '#00000000',
	'tab.activeBorderTop': '#00000000',
	'tab.activeForeground': '#3D3D3D',
	'tab.border': '#00000000',
	'tab.hoverBackground': '#3D3D3D12',
	'tab.inactiveBackground': '#EBEBEB',
	'tab.inactiveForeground': '#5E5E5E',
	'tab.lastPinnedBorder': '#3D3D3D26',
	'tab.selectedBackground': '#E4E6F1',
	'tab.selectedBorderTop': '#68a3da',
	'tab.selectedForeground': '#333333',
	'tab.unfocusedActiveBorder': '#00000000',
	'tab.unfocusedActiveBorderTop': '#00000000',
	'tab.unfocusedHoverBackground': '#3D3D3D12',
	'terminal.foreground': '#000000',
	'terminal.inactiveSelectionBackground': '#000000',
	'terminal.tab.activeBorder': '#00000000',
	'terminalCursor.foreground': '#3D3D3D',
	'textBlockQuote.background': '#FAFAFA',
	'textBlockQuote.border': '#D9D9D9',
	'textCodeBlock.background': '#3D3D3D12',
	'textLink.activeForeground': '#B83A0E',
	'textLink.foreground': '#B83A0E',
	'textPreformat.background': '#3D3D3D12',
	'textPreformat.foreground': '#5E5E5E',
	'textSeparator.foreground': '#D9D9D9',
	'titleBar.activeBackground': '#EBEBEB',
	'titleBar.activeForeground': '#3D3D3D',
	'titleBar.border': '#C7C7C7',
	'titleBar.inactiveBackground': '#FAFAFA',
	'titleBar.inactiveForeground': '#767676',
	'welcomePage.tileBackground': '#F3F3F3',
	'widget.border': '#C7C7C7'
};

export interface IWorkbenchTheme {
	readonly id: string;
	readonly label: string;
	readonly extensionData?: ExtensionData;
	readonly description?: string;
	readonly settingsId: string | null;
}

export interface IWorkbenchColorTheme extends IWorkbenchTheme, IColorTheme {
	readonly settingsId: string;
	readonly tokenColors: ITextMateThemingRule[];
}

export interface IColorMap {
	[id: string]: Color;
}

export interface IWorkbenchFileIconTheme extends IWorkbenchTheme, IFileIconTheme {
}

export interface IWorkbenchProductIconTheme extends IWorkbenchTheme, IProductIconTheme {
	readonly settingsId: string;

	getIcon(icon: IconContribution): IconDefinition | undefined;
}

export type ThemeSettingTarget = ConfigurationTarget | undefined | 'auto' | 'preview';


export interface IWorkbenchThemeService extends IThemeService {
	readonly _serviceBrand: undefined;
	setColorTheme(themeId: string | undefined | IWorkbenchColorTheme, settingsTarget: ThemeSettingTarget): Promise<IWorkbenchColorTheme | null>;
	getColorTheme(): IWorkbenchColorTheme;
	/** Returns the selected theme and user customizations without window-local overlays. */
	getBaseColorTheme(): IWorkbenchColorTheme;
	getColorThemes(): Promise<IWorkbenchColorTheme[]>;
	getMarketplaceColorThemes(publisher: string, name: string, version: string): Promise<IWorkbenchColorTheme[]>;
	readonly onDidColorThemeChange: Event<IWorkbenchColorTheme>;

	/** Applies window-local colors computed from the base theme, without persisting them or changing the selected theme. */
	registerColorThemeOverlay(getColors: (theme: IWorkbenchColorTheme) => IColorMap): IDisposable;

	getPreferredColorScheme(): ColorScheme | undefined;

	setFileIconTheme(iconThemeId: string | undefined | IWorkbenchFileIconTheme, settingsTarget: ThemeSettingTarget): Promise<IWorkbenchFileIconTheme>;
	getFileIconTheme(): IWorkbenchFileIconTheme;
	getFileIconThemes(): Promise<IWorkbenchFileIconTheme[]>;
	getMarketplaceFileIconThemes(publisher: string, name: string, version: string): Promise<IWorkbenchFileIconTheme[]>;
	readonly onDidFileIconThemeChange: Event<IWorkbenchFileIconTheme>;

	setProductIconTheme(iconThemeId: string | undefined | IWorkbenchProductIconTheme, settingsTarget: ThemeSettingTarget): Promise<IWorkbenchProductIconTheme>;
	getProductIconTheme(): IWorkbenchProductIconTheme;
	getProductIconThemes(): Promise<IWorkbenchProductIconTheme[]>;
	getMarketplaceProductIconThemes(publisher: string, name: string, version: string): Promise<IWorkbenchProductIconTheme[]>;
	readonly onDidProductIconThemeChange: Event<IWorkbenchProductIconTheme>;
}

export interface IThemeScopedColorCustomizations {
	[colorId: string]: string;
}

export interface IColorCustomizations {
	[colorIdOrThemeScope: string]: IThemeScopedColorCustomizations | string;
}

export interface IThemeScopedTokenColorCustomizations {
	[groupId: string]: ITextMateThemingRule[] | ITokenColorizationSetting | boolean | string | undefined;
	comments?: string | ITokenColorizationSetting;
	strings?: string | ITokenColorizationSetting;
	numbers?: string | ITokenColorizationSetting;
	keywords?: string | ITokenColorizationSetting;
	types?: string | ITokenColorizationSetting;
	functions?: string | ITokenColorizationSetting;
	variables?: string | ITokenColorizationSetting;
	textMateRules?: ITextMateThemingRule[];
	semanticHighlighting?: boolean; // deprecated, use ISemanticTokenColorCustomizations.enabled instead
}

export interface ITokenColorCustomizations {
	[groupIdOrThemeScope: string]: IThemeScopedTokenColorCustomizations | ITextMateThemingRule[] | ITokenColorizationSetting | boolean | string | undefined;
	comments?: string | ITokenColorizationSetting;
	strings?: string | ITokenColorizationSetting;
	numbers?: string | ITokenColorizationSetting;
	keywords?: string | ITokenColorizationSetting;
	types?: string | ITokenColorizationSetting;
	functions?: string | ITokenColorizationSetting;
	variables?: string | ITokenColorizationSetting;
	textMateRules?: ITextMateThemingRule[];
	semanticHighlighting?: boolean; // deprecated, use ISemanticTokenColorCustomizations.enabled instead
}

export interface IThemeScopedSemanticTokenColorCustomizations {
	[styleRule: string]: ISemanticTokenRules | boolean | undefined;
	enabled?: boolean;
	rules?: ISemanticTokenRules;
}

export interface ISemanticTokenColorCustomizations {
	[styleRuleOrThemeScope: string]: IThemeScopedSemanticTokenColorCustomizations | ISemanticTokenRules | boolean | undefined;
	enabled?: boolean;
	rules?: ISemanticTokenRules;
}

export interface IThemeScopedExperimentalSemanticTokenColorCustomizations {
	[themeScope: string]: ISemanticTokenRules | undefined;
}

export interface IExperimentalSemanticTokenColorCustomizations {
	[styleRuleOrThemeScope: string]: IThemeScopedExperimentalSemanticTokenColorCustomizations | ISemanticTokenRules | undefined;
}

export type IThemeScopedCustomizations =
	IThemeScopedColorCustomizations
	| IThemeScopedTokenColorCustomizations
	| IThemeScopedExperimentalSemanticTokenColorCustomizations
	| IThemeScopedSemanticTokenColorCustomizations;

export type IThemeScopableCustomizations =
	IColorCustomizations
	| ITokenColorCustomizations
	| IExperimentalSemanticTokenColorCustomizations
	| ISemanticTokenColorCustomizations;

export interface ISemanticTokenRules {
	[selector: string]: string | ISemanticTokenColorizationSetting | undefined;
}

export interface ITextMateThemingRule {
	name?: string;
	scope?: string | string[];
	settings: ITokenColorizationSetting;
}

export interface ITokenColorizationSetting {
	foreground?: string;
	background?: string;
	fontStyle?: string; /* [italic|bold|underline|strikethrough] */
	fontFamily?: string;
	fontSize?: number;
	lineHeight?: number;
}

export interface ISemanticTokenColorizationSetting {
	foreground?: string;
	fontStyle?: string; /* [italic|bold|underline|strikethrough] */
	bold?: boolean;
	underline?: boolean;
	strikethrough?: boolean;
	italic?: boolean;
}

export interface ExtensionData {
	extensionId: string;
	extensionPublisher: string;
	extensionName: string;
	extensionIsBuiltin: boolean;
}

export namespace ExtensionData {
	export function toJSONObject(d: ExtensionData | undefined): any {
		return d && { _extensionId: d.extensionId, _extensionIsBuiltin: d.extensionIsBuiltin, _extensionName: d.extensionName, _extensionPublisher: d.extensionPublisher };
	}
	export function fromJSONObject(o: any): ExtensionData | undefined {
		if (o && isString(o._extensionId) && isBoolean(o._extensionIsBuiltin) && isString(o._extensionName) && isString(o._extensionPublisher)) {
			return { extensionId: o._extensionId, extensionIsBuiltin: o._extensionIsBuiltin, extensionName: o._extensionName, extensionPublisher: o._extensionPublisher };
		}
		return undefined;
	}
	export function fromName(publisher: string, name: string, isBuiltin = false): ExtensionData {
		return { extensionPublisher: publisher, extensionId: `${publisher}.${name}`, extensionName: name, extensionIsBuiltin: isBuiltin };
	}
}

export interface IThemeExtensionPoint {
	id: string;
	label?: string;
	description?: string;
	path: string;
	uiTheme?: ThemeTypeSelector;
	_watch: boolean; // unsupported options to watch location
}
