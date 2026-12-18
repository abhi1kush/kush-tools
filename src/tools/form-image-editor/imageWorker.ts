import init, { exportFormImage, prepareWorkspace } from '../../../wasm/image_editor/pkg/image_editor.js';

type PrepareRequest = {
  kind: 'prepare';
  requestId: number;
  imageBytes: ArrayBuffer;
  transforms: string;
};

type ExportWorkerRequest = {
  kind: 'export';
  requestId: number;
  imageBytes: ArrayBuffer;
  transforms: string;
  cropX: number;
  cropY: number;
  cropWidth: number;
  cropHeight: number;
  targetWidth: number;
  targetHeight: number;
  brightness: number;
  contrast: number;
  grayscale: boolean;
  backgroundRed: number;
  backgroundGreen: number;
  backgroundBlue: number;
  outputFormat: string;
  maxKilobytes: number;
  dotsPerInch: number;
};

const workerScope = self as unknown as {
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
  onmessage: ((event: MessageEvent<PrepareRequest | ExportWorkerRequest>) => void) | null;
};
let wasmReady: Promise<void> | null = null;

function ensureWasm(): Promise<void> {
  if (!wasmReady) {
    const wasmUrl = new URL('../../../wasm/image_editor/pkg/image_editor_bg.wasm', import.meta.url);
    wasmReady = init({ module_or_path: wasmUrl }).then(() => undefined);
  }
  return wasmReady;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (typeof error === 'string' && error) {
    return error;
  }
  return 'The image could not be processed.';
}

function copyBytes(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy;
}

ensureWasm()
  .then(() => {
    workerScope.postMessage({ kind: 'ready' });
  })
  .catch((error: unknown) => {
    workerScope.postMessage({ kind: 'ready-error', error: errorMessage(error) });
  });

workerScope.onmessage = (event: MessageEvent<PrepareRequest | ExportWorkerRequest>) => {
  const request = event.data;
  void handleRequest(request);
};

async function handleRequest(request: PrepareRequest | ExportWorkerRequest) {
  try {
    await ensureWasm();
    if (request.kind === 'prepare') {
      const preview = prepareWorkspace(new Uint8Array(request.imageBytes), request.transforms);
      const bytes = copyBytes(preview.bytes);
      const response = {
        kind: 'prepare' as const,
        requestId: request.requestId,
        ok: true as const,
        bytes,
        mimeType: preview.mimeType,
        width: preview.width,
        height: preview.height,
        originalWidth: preview.originalWidth,
        originalHeight: preview.originalHeight,
      };
      preview.free();
      workerScope.postMessage(response, [bytes.buffer]);
      return;
    }

    const encoded = exportFormImage(
      new Uint8Array(request.imageBytes),
      request.transforms,
      request.cropX,
      request.cropY,
      request.cropWidth,
      request.cropHeight,
      request.targetWidth,
      request.targetHeight,
      request.brightness,
      request.contrast,
      request.grayscale,
      request.backgroundRed,
      request.backgroundGreen,
      request.backgroundBlue,
      request.outputFormat,
      request.maxKilobytes,
      request.dotsPerInch,
    );
    const bytes = copyBytes(encoded.bytes);
    const response = {
      kind: 'export' as const,
      requestId: request.requestId,
      ok: true as const,
      bytes,
      width: encoded.width,
      height: encoded.height,
      qualityUsed: encoded.qualityUsed,
      withinTarget: encoded.withinTarget,
      mimeType: encoded.mimeType,
      message: encoded.message,
      fileSizeBytes: encoded.fileSizeBytes,
    };
    encoded.free();
    workerScope.postMessage(response, [bytes.buffer]);
  } catch (error) {
    workerScope.postMessage({
      kind: request.kind,
      requestId: request.requestId,
      ok: false,
      error: errorMessage(error),
    });
  }
}
