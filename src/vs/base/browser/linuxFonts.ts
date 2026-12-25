/*---------------------------------------------------------------------------------------------
 *  Copyright (c) the Carcosa contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The fonts of Ubuntu, which come with the application (resources/fonts). They have to be there before the
 * first text gets measured, so they are not in a style sheet, which would load them when they are first used.
 */
const fonts: readonly { family: string; file: string; style: string; weight: string; stretch?: string }[] = [
	{ family: 'Ubuntu Sans', file: 'UbuntuSans.ttf', style: 'normal', weight: '100 800', stretch: '75% 100%' },
	{ family: 'Ubuntu Sans', file: 'UbuntuSans-Italic.ttf', style: 'italic', weight: '100 800', stretch: '75% 100%' },
	{ family: 'Ubuntu Sans Mono', file: 'UbuntuSansMono.ttf', style: 'normal', weight: '400 700' },
	{ family: 'Ubuntu Sans Mono', file: 'UbuntuSansMono-Italic.ttf', style: 'italic', weight: '400 700' }
];

/** The scripts that start the window and the workbench are separate bundles, so the data is a global. */
const shared = globalThis as unknown as { _CARCOSA_FONTS?: (ArrayBuffer | undefined)[] };

export async function loadLinuxFonts(appRoot: URL): Promise<void> {
	shared._CARCOSA_FONTS = await Promise.all(fonts.map(async ({ file }) => {
		try {
			return await (await fetch(new URL(`resources/fonts/${file}`, appRoot))).arrayBuffer();
		} catch (error) {
			console.error(`Could not load the font ${file}`, error);
			return undefined;
		}
	}));
	await addLinuxFonts(globalThis as unknown as Window & typeof globalThis);
}

/** Makes the fonts known in another window. They are ready to use when this returns. */
export async function addLinuxFonts(targetWindow: Window & typeof globalThis): Promise<void> {
	await Promise.all(fonts.map(async ({ family, style, weight, stretch }, index) => {
		const data = shared._CARCOSA_FONTS?.[index];
		if (data) {
			const font = new targetWindow.FontFace(family, data, { style, weight, stretch });
			targetWindow.document.fonts.add(font);
			await font.load();
		}
	}));
}
