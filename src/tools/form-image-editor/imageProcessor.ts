import type { CropRectangle } from './cropGeometry';

export type WorkspacePreview = {
  bytes: Uint8Array<ArrayBuffer>;
  mimeType: string;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
};

export type ExportedImage = {
  bytes: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
  qualityUsed: number;
  withinTarget: boolean;
  mimeType: string;
  message: string;
  fileSizeBytes: number;
};

export type ExportRequest = {
  imageBytes: ArrayBuffer;
  transforms: string;
  crop: CropRectangle;
  targetWidth: number;
  targetHeight: number;
  brightness: number;
  contrast: number;
  grayscale: boolean;
  backgroundRed: number;
  backgroundGreen: number;
  backgroundBlue: number;
  outputFormat: 'jpeg' | 'png' | 'webp';
  maxKilobytes: number;
  dotsPerInch: number;
};

type WorkerSuccess =
  | { kind: 'ready' }
  | ({ kind: 'prepare'; requestId: number; ok: true } & WorkspacePreview)
  | ({ kind: 'export'; requestId: number; ok: true } & ExportedImage);

type WorkerFailure = {
  kind: 'prepare' | 'export';
  requestId: number;
  ok: false;
  error: string;
};

type WorkerReadyError = {
  kind: 'ready-error';
  error: string;
};

type WorkerMessage = WorkerSuccess | WorkerFailure | WorkerReadyError;

type PendingRequest = {
  resolve: (value: WorkerSuccess) => void;
  reject: (error: Error) => void;
};

export type ImageProcessor = {
  ready: Promise<void>;
  prepare: (imageBytes: ArrayBuffer, transforms: string) => Promise<WorkspacePreview>;
  exportImage: (request: ExportRequest) => Promise<ExportedImage>;
  dispose: () => void;
};

export function createImageProcessor(): ImageProcessor {
  const worker = new Worker(new URL('./imageWorker.ts', import.meta.url), { type: 'module' });
  const pending = new Map<number, PendingRequest>();
  let nextRequestId = 1;
  let settled = false;

  let markReady: () => void = () => {};
  let failReady: (error: Error) => void = () => {};
  const ready = new Promise<void>((resolve, reject) => {
    markReady = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    failReady = (error: Error) => {
      if (!settled) {
        settled = true;
        reject(error);
      }
    };
  });

  worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
    const message = event.data;
    if (message.kind === 'ready') {
      markReady();
      return;
    }
    if (message.kind === 'ready-error') {
      failReady(new Error(message.error));
      return;
    }
    const pendingRequest = pending.get(message.requestId);
    if (!pendingRequest) {
      return;
    }
    pending.delete(message.requestId);
    if (!message.ok) {
      pendingRequest.reject(new Error(message.error));
      return;
    }
    pendingRequest.resolve(message);
  };

  worker.onerror = (event) => {
    const error = new Error(event.message || 'The image engine failed to start.');
    failReady(error);
    for (const [requestId, pendingRequest] of pending) {
      pendingRequest.reject(error);
      pending.delete(requestId);
    }
  };

  function send<T extends WorkerSuccess>(message: Record<string, unknown>, transfer: ArrayBuffer[]): Promise<T> {
    const requestId = nextRequestId;
    nextRequestId += 1;
    return new Promise<T>((resolve, reject) => {
      pending.set(requestId, {
        resolve: (value) => resolve(value as T),
        reject,
      });
      worker.postMessage({ ...message, requestId }, transfer);
    });
  }

  return {
    ready,
    async prepare(imageBytes, transforms) {
      const copy = imageBytes.slice(0);
      const result = await send<Extract<WorkerSuccess, { kind: 'prepare' }>>(
        { kind: 'prepare', imageBytes: copy, transforms },
        [copy],
      );
      return result;
    },
    async exportImage(request) {
      const copy = request.imageBytes.slice(0);
      const crop = request.crop;
      return send<Extract<WorkerSuccess, { kind: 'export' }>>(
        {
          kind: 'export',
          imageBytes: copy,
          transforms: request.transforms,
          cropX: Math.round(crop.x),
          cropY: Math.round(crop.y),
          cropWidth: Math.round(crop.width),
          cropHeight: Math.round(crop.height),
          targetWidth: request.targetWidth,
          targetHeight: request.targetHeight,
          brightness: request.brightness,
          contrast: request.contrast,
          grayscale: request.grayscale,
          backgroundRed: request.backgroundRed,
          backgroundGreen: request.backgroundGreen,
          backgroundBlue: request.backgroundBlue,
          outputFormat: request.outputFormat,
          maxKilobytes: request.maxKilobytes,
          dotsPerInch: request.dotsPerInch,
        },
        [copy],
      );
    },
    dispose() {
      worker.terminate();
    },
  };
}
