/*---------------------------------------------------------------------------------------------
 *  Copyright (c) the Carcosa contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { addDisposableListener, getActiveElement, isEditableElement, isHTMLElement, isHTMLInputElement, isHTMLTextAreaElement, onDidRegisterWindow } from '../../../../base/browser/dom.js';
import { mainWindow } from '../../../../base/browser/window.js';
import { RunOnceScheduler } from '../../../../base/common/async.js';
import { Event } from '../../../../base/common/event.js';
import { Disposable, DisposableStore } from '../../../../base/common/lifecycle.js';
import { isMacintoshHost } from '../../../../base/common/platform.js';
import { IClipboardService } from '../../../../platform/clipboard/common/clipboardService.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';

/**
 * On Linux, Chromium itself remembers text that gets selected and pastes it with a middle click. macOS
 * has nothing like it, so this does the same between the windows of the application. The text is kept in
 * the main process (see `NativeHostMainService`) and never touches the clipboard.
 *
 * Editors write what is selected in them on their own, see `SelectionClipboard`.
 */
class PrimarySelection extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.primarySelection';

	private static readonly LENGTH_LIMIT = 1024 * 1024;

	constructor(@IClipboardService private readonly clipboardService: IClipboardService) {
		super();

		this._register(Event.runAndSubscribe(onDidRegisterWindow, ({ window, disposables }) => this.registerWindow(window, disposables), { window: mainWindow, disposables: this._store }));
	}

	private registerWindow(window: Window, disposables: DisposableStore): void {
		const write = disposables.add(new RunOnceScheduler(() => {
			const text = this.getSelectedText(window);
			if (text && text.length <= PrimarySelection.LENGTH_LIMIT) {
				this.clipboardService.writeText(text, 'selection');
			}
		}, 100));
		disposables.add(addDisposableListener(window.document, 'selectionchange', () => write.schedule()));

		// In the bubble phase of the window, so that whoever has a use for the click can prevent the paste, as on Linux
		disposables.add(addDisposableListener(window, 'mouseup', (e: MouseEvent) => {
			if (e.button === 1 && !e.defaultPrevented) {
				this.paste(e);
			}
		}));
	}

	private getSelectedText(window: Window): string | undefined {
		const element = getActiveElement();
		if (isHTMLElement(element) && element.ownerDocument === window.document) {
			if (element.closest('.monaco-editor')) {
				return undefined;
			}
			if (isHTMLTextAreaElement(element) || (isHTMLInputElement(element) && element.type !== 'password')) {
				return element.value.substring(element.selectionStart ?? 0, element.selectionEnd ?? 0);
			}
		}
		return window.document.getSelection()?.toString();
	}

	private async paste(e: MouseEvent): Promise<void> {
		const element = getActiveElement();
		if (!isHTMLElement(element) || !isHTMLElement(e.target)) {
			return;
		}

		// Only into what was clicked. The element with the focus of an editor or a terminal is not under the pointer.
		const container = element.closest('.monaco-editor, .terminal-split-pane, .terminal-wrapper, .terminal-editor') ?? element;
		if (!container.contains(e.target)) {
			return;
		}

		const text = await this.clipboardService.readText('selection');
		if (!text || getActiveElement() !== element) {
			return;
		}

		const clipboardData = new DataTransfer();
		clipboardData.setData('text/plain', text);
		const handled = !element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true, composed: true }));
		if (!handled && isEditableElement(element) && !element.closest('.monaco-editor, .xterm')) {
			element.ownerDocument.execCommand('insertText', false, text);
		}
	}
}

if (isMacintoshHost) {
	registerWorkbenchContribution2(PrimarySelection.ID, PrimarySelection, WorkbenchPhase.BlockRestore);
}
