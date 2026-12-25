/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { generateKeyPairSync, sign } from 'crypto';
import { promises } from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { Promises } from '../../../../base/node/pfs.js';
import { zip } from '../../../../base/node/zip.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { getRandomTestPath } from '../../../../base/test/node/testUtils.js';
import { ExtensionSignatureVerificationCode } from '../../common/extensionManagement.js';
import { verifyWithPublicKey } from '../../node/extensionSignatureVerificationService.js';

suite('Extension signature with a public key', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	let folder: string;
	let vsix: string;
	const content = Buffer.from('the package');
	const { publicKey, privateKey } = generateKeyPairSync('ed25519');
	const encode = (key: typeof publicKey) => key.export({ format: 'der', type: 'spki' }).toString('base64');

	setup(async () => {
		folder = getRandomTestPath(tmpdir(), 'vsctests', 'extensionsignature');
		vsix = join(folder, 'a.vsix');
		await promises.mkdir(folder, { recursive: true });
		await promises.writeFile(vsix, content);
	});

	teardown(() => Promises.rm(folder));

	function archive(name: string): Promise<string> {
		return zip(join(folder, 'a.sigzip'), [{ path: name, contents: sign(null, content, privateKey) }]);
	}

	test('accepts the signed package', async () => {
		assert.strictEqual((await verifyWithPublicKey(vsix, await archive('.signature.sig'), encode(publicKey))).code, ExtensionSignatureVerificationCode.Success);
	});

	test('rejects a changed package', async () => {
		const signature = await archive('.signature.sig');
		await promises.appendFile(vsix, '!');
		assert.strictEqual((await verifyWithPublicKey(vsix, signature, encode(publicKey))).code, ExtensionSignatureVerificationCode.SignatureIsInvalid);
	});

	test('rejects another key', async () => {
		assert.strictEqual((await verifyWithPublicKey(vsix, await archive('.signature.sig'), encode(generateKeyPairSync('ed25519').publicKey))).code, ExtensionSignatureVerificationCode.SignatureIsInvalid);
	});

	test('rejects an archive without a signature', async () => {
		assert.strictEqual((await verifyWithPublicKey(vsix, await archive('.signature.p7s'), encode(publicKey))).code, ExtensionSignatureVerificationCode.SignatureIsMissing);
	});
});
