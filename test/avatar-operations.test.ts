import type { IDataObject, INodeParameters } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import { describe, expect, it } from 'vitest';

import { AUTO_IMAGE_ACCEPT } from '../nodes/Appwrite/GenericFunctions';
import { BASE_URL, createExecuteContext, node } from './helpers/mock-context';

/** SHA-256 of "name@email.com", the form Appwrite expects instead of the address. */
const EMAIL_HASH = '7039f319f9811cec2e14e6f7d6ae7eb6be55c5294a2f0aeb25397d9f8c04e1a8';

async function run(parameters: IDataObject) {
	const { context, requests } = createExecuteContext({
		parameters: { resource: 'avatar', ...parameters },
		respond: () => Buffer.from('image-bytes'),
	});
	const [output] = await node.execute.call(context);
	return { output, requests };
}

describe('Avatar › Get Photo', () => {
	it('sends a hash of the trimmed, lowercased email, never the address', async () => {
		const { requests } = await run({ operation: 'getPhoto', email: '  Name@Email.com ' });

		expect(requests[0].url).toBe(`${BASE_URL}/avatars/photo`);
		expect(requests[0].encoding).toBe('arraybuffer');
		expect(requests[0].qs).toEqual({ emailHash: EMAIL_HASH });
		expect(JSON.stringify(requests[0])).not.toContain('Name@Email.com');
	});

	it('resolves the photo for a picked user and names the file after the format', async () => {
		const { output, requests } = await run({
			operation: 'getPhoto',
			userId: { __rl: true, mode: 'id', value: 'u1' },
			options: { output: 'webp', rating: 'pg' },
		});

		expect(requests[0].qs).toEqual({ userId: 'u1', output: 'webp', rating: 'pg' });
		expect(output[0].binary?.data.fileName).toBe('photo.webp');
		expect(output[0].binary?.data.mimeType).toBe('image/webp');
	});

	it('refuses to run without a user, email, or name', async () => {
		const { context, requests } = createExecuteContext({
			parameters: { resource: 'avatar', operation: 'getPhoto' },
		});

		await expect(node.execute.call(context)).rejects.toThrow(NodeOperationError);
		expect(requests).toHaveLength(0);
	});
});

describe('Avatar › Get Screenshot', () => {
	it('passes browser settings as query parameters', async () => {
		const { requests } = await run({
			operation: 'getScreenshot',
			url: 'https://example.com',
			options: {
				browserPermissions: ['geolocation', 'camera'],
				fullpage: true,
				headers: '{"Authorization": "Bearer secret"}',
				theme: 'dark',
				timezone: 'America/New_York',
			},
		});

		expect(requests[0].url).toBe(`${BASE_URL}/avatars/screenshots`);
		expect(requests[0].qs).toEqual({
			url: 'https://example.com',
			'headers[Authorization]': 'Bearer secret',
			theme: 'dark',
			fullpage: true,
			timezone: 'America/New_York',
			'permissions[0]': 'geolocation',
			'permissions[1]': 'camera',
		});
	});

	it('keeps the page headers, which may hold credentials, out of the output', async () => {
		const { output } = await run({
			operation: 'getScreenshot',
			url: 'https://example.com',
			options: { headers: { Authorization: 'Bearer secret' }, output: 'jpeg' },
		});

		expect(output[0].json).toEqual({ url: 'https://example.com', output: 'jpeg' });
		expect(output[0].binary?.data.fileName).toBe('screenshot.jpeg');
		expect(output[0].binary?.data.mimeType).toBe('image/jpeg');
	});

	it('lets Appwrite choose AVIF or WebP with auto, naming the file after what it served', async () => {
		const { context, requests } = createExecuteContext({
			parameters: {
				resource: 'avatar',
				operation: 'getScreenshot',
				url: 'https://example.com',
				options: { output: 'auto' },
			},
			respond: () => Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'latin1'),
		});
		const [output] = await node.execute.call(context);

		expect(requests[0].qs).toEqual({ url: 'https://example.com', output: 'auto' });
		expect(requests[0].headers).toMatchObject({ accept: AUTO_IMAGE_ACCEPT });
		expect(output[0].binary?.data.fileName).toBe('screenshot.webp');
		expect(output[0].binary?.data.mimeType).toBe('image/webp');
	});

	it('falls back to PNG, as Appwrite does, when auto returns a format it cannot tell', async () => {
		const { output } = await run({
			operation: 'getScreenshot',
			url: 'https://example.com',
			options: { output: 'auto' },
		});

		expect(output[0].binary?.data.fileName).toBe('screenshot.png');
		expect(output[0].binary?.data.mimeType).toBe('image/png');
	});

	it('sends no Accept header of its own for a fixed format', async () => {
		const { requests } = await run({
			operation: 'getScreenshot',
			url: 'https://example.com',
			options: { output: 'webp' },
		});

		expect(requests[0].headers).not.toHaveProperty('accept');
	});

	it('omits empty headers and permissions', async () => {
		const { requests } = await run({
			operation: 'getScreenshot',
			url: 'https://example.com',
			options: { browserPermissions: [], headers: '{}' },
		});

		expect(requests[0].qs).toEqual({ url: 'https://example.com' });
	});
});

describe('File › Get Preview', () => {
	const preview = async (options: INodeParameters, content: Buffer) => {
		const { context, requests } = createExecuteContext({
			parameters: {
				resource: 'file',
				operation: 'getPreview',
				bucketId: { __rl: true, mode: 'id', value: 'b1' },
				fileId: { __rl: true, mode: 'id', value: 'f1' },
				options,
			},
			respond: (request) =>
				request.url.endsWith('/preview')
					? content
					: { $id: 'f1', name: 'photo.jpg', mimeType: 'image/jpeg' },
		});
		const [output] = await node.execute.call(context);
		return { output, requests };
	};

	it('lets Appwrite choose AVIF or WebP with auto, naming the file after what it served', async () => {
		const avif = Buffer.concat([
			Buffer.from('0000001c', 'hex'),
			Buffer.from('ftypavif\0\0\0\0avifmif1miaf', 'latin1'),
		]);
		const { output, requests } = await preview({ output: 'auto', width: 100 }, avif);

		expect(requests[0].url).toBe(`${BASE_URL}/storage/buckets/b1/files/f1/preview`);
		expect(requests[0].qs).toEqual({ width: 100, output: 'auto' });
		expect(requests[0].headers).toMatchObject({ accept: AUTO_IMAGE_ACCEPT });
		expect(output[0].binary?.data.fileName).toBe('photo.avif');
		expect(output[0].binary?.data.mimeType).toBe('image/avif');
	});

	it("keeps the file's own name and type when auto served its original format", async () => {
		const { output } = await preview({ output: 'auto' }, Buffer.from('ffd8ffe0', 'hex'));

		expect(output[0].binary?.data.fileName).toBe('photo.jpg');
		expect(output[0].binary?.data.mimeType).toBe('image/jpeg');
	});

	it('names the file after a fixed format without asking for another', async () => {
		const { output, requests } = await preview({ output: 'png' }, Buffer.from('image-bytes'));

		expect(requests[0].headers).not.toHaveProperty('accept');
		expect(output[0].binary?.data.fileName).toBe('photo.png');
		expect(output[0].binary?.data.mimeType).toBe('image/png');
	});
});
