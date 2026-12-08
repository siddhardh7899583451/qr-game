import jsQR from "jsqr";

export type QrWorkerRequest = {
	data: ImageData;
};

export type QrWorkerResponse =
	| { type: "decoded"; value: string }
	| { type: "empty" };

const workerScope = self as unknown as {
	onmessage: ((event: MessageEvent<QrWorkerRequest>) => void) | null;
	postMessage: (message: QrWorkerResponse) => void;
};

workerScope.onmessage = (event: MessageEvent<QrWorkerRequest>): void => {
	const result = jsQR(
		event.data.data.data,
		event.data.data.width,
		event.data.data.height,
	);
	workerScope.postMessage(
		result ? { type: "decoded", value: result.data } : { type: "empty" },
	);
};
