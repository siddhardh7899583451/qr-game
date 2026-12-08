export const MAX_QR_BYTES = 2_953;

export type SanitizedQr = {
	text: string;
	bytes: Uint8Array;
	hashHex: string;
	seed: number;
};

export function sanitizeQrPayload(payload: string): string {
	const encoded = new TextEncoder().encode(payload);
	if (encoded.byteLength > MAX_QR_BYTES) {
		throw new RangeError(`QR payload exceeds ${MAX_QR_BYTES} bytes`);
	}

	return Array.from(payload)
		.filter((character) => {
			const code = character.codePointAt(0) ?? 0;
			return code >= 0x20 && code !== 0x7f;
		})
		.join("");
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
	const copy = new Uint8Array(bytes.length);
	copy.set(bytes);
	const digest = await crypto.subtle.digest("SHA-256", copy.buffer);
	return Array.from(new Uint8Array(digest), (byte) =>
		byte.toString(16).padStart(2, "0"),
	).join("");
}

function digestSeed(digest: ArrayBuffer): number {
	const view = new DataView(digest);
	return view.getUint32(0, false) >>> 0;
}

export async function sanitizeQr(payload: string): Promise<SanitizedQr> {
	const text = sanitizeQrPayload(payload);
	const bytes = new TextEncoder().encode(text);
	const hashHex = await sha256Hex(bytes);
	const copy = new Uint8Array(bytes.length);
	copy.set(bytes);
	const digest = await crypto.subtle.digest("SHA-256", copy.buffer);
	return {
		text,
		bytes,
		hashHex,
		seed: digestSeed(digest),
	};
}
