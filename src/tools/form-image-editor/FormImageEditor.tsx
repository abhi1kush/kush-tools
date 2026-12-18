import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  applyCropDrag,
  cropMatchingAspect,
  fitImageInsideContainer,
  flipCropHorizontal,
  flipCropVertical,
  largestCropWithAspect,
  rotateCropClockwise,
  rotateCropCounterClockwise,
  snapCrop,
  type CropHandle,
  type CropRectangle,
} from './cropGeometry';
import {
  createImageProcessor,
  type ExportedImage,
  type ImageProcessor,
} from './imageProcessor';
import { formPresets, presetStillMatches, type FormPreset } from './presets';
import {
  backgroundChannels,
  formatFileSize,
  formatUnitValue,
  resizeLinkedPixels,
  unitToPixels,
  type LengthUnit,
} from './units';

const QUICK_KILOBYTE_LIMITS = [20, 50, 100, 200];
const OUTPUT_FORMATS = [
  { id: 'jpeg', label: 'JPEG' },
  { id: 'png', label: 'PNG' },
  { id: 'webp', label: 'WebP' },
] as const;
const CROP_HANDLES: { id: CropHandle; label: string }[] = [
  { id: 'north-west', label: 'Resize crop from the top left' },
  { id: 'north', label: 'Resize crop from the top' },
  { id: 'north-east', label: 'Resize crop from the top right' },
  { id: 'east', label: 'Resize crop from the right' },
  { id: 'south-east', label: 'Resize crop from the bottom right' },
  { id: 'south', label: 'Resize crop from the bottom' },
  { id: 'south-west', label: 'Resize crop from the bottom left' },
  { id: 'west', label: 'Resize crop from the left' },
];

type OutputFormat = (typeof OUTPUT_FORMATS)[number]['id'];

function isAcceptedImage(file: File): boolean {
  const fileName = file.name.toLowerCase();
  return (
    file.type === 'image/jpeg' ||
    file.type === 'image/png' ||
    file.type === 'image/webp' ||
    fileName.endsWith('.jpg') ||
    fileName.endsWith('.jpeg') ||
    fileName.endsWith('.png') ||
    fileName.endsWith('.webp')
  );
}

function useObservedSize(element: HTMLElement | null) {
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!element) {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const contentRect = entries[0]?.contentRect;
      if (!contentRect) {
        return;
      }
      setSize({ width: contentRect.width, height: contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return size;
}

export default function FormImageEditor() {
  const [processor, setProcessor] = useState<ImageProcessor | null>(null);
  const [engineReady, setEngineReady] = useState(false);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [sourceBytes, setSourceBytes] = useState<ArrayBuffer | null>(null);
  const [sourceName, setSourceName] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [transforms, setTransforms] = useState<string[]>([]);
  const [originalWidth, setOriginalWidth] = useState(0);
  const [originalHeight, setOriginalHeight] = useState(0);
  const [workspaceWidth, setWorkspaceWidth] = useState(0);
  const [workspaceHeight, setWorkspaceHeight] = useState(0);
  const [workspaceUrl, setWorkspaceUrl] = useState<string | null>(null);
  const [crop, setCrop] = useState<CropRectangle | null>(null);
  const [committedCrop, setCommittedCrop] = useState<CropRectangle | null>(null);
  const [cropAspectLocked, setCropAspectLocked] = useState(true);
  const [outputAspectLocked, setOutputAspectLocked] = useState(true);
  const [selectedPresetId, setSelectedPresetId] = useState('passport-photo');
  const [widthPx, setWidthPx] = useState(200);
  const [heightPx, setHeightPx] = useState(230);
  const [unit, setUnit] = useState<LengthUnit>('px');
  const [dotsPerInch, setDotsPerInch] = useState(200);
  const [widthText, setWidthText] = useState('200');
  const [heightText, setHeightText] = useState('230');
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [grayscale, setGrayscale] = useState(false);
  const [backgroundColor, setBackgroundColor] = useState('#ffffff');
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('jpeg');
  const [maxKilobytes, setMaxKilobytes] = useState<number | null>(50);
  const [customKilobytesText, setCustomKilobytesText] = useState('');
  const [output, setOutput] = useState<ExportedImage | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [processError, setProcessError] = useState<string | null>(null);
  const [frameElement, setFrameElement] = useState<HTMLDivElement | null>(null);

  const widthFocused = useRef(false);
  const heightFocused = useRef(false);
  const workspaceUrlRef = useRef<string | null>(null);
  const outputUrlRef = useRef<string | null>(null);
  const prepareGeneration = useRef(0);
  const liveCropRef = useRef<CropRectangle | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    handle: CropHandle;
    startClientX: number;
    startClientY: number;
    startCrop: CropRectangle;
  } | null>(null);

  const frameSize = useObservedSize(frameElement);
  const fitted = fitImageInsideContainer(
    frameSize.width,
    frameSize.height,
    workspaceWidth,
    workspaceHeight,
  );
  const cropAspectRatio = cropAspectLocked && heightPx > 0 ? widthPx / heightPx : null;
  const interactionRef = useRef({
    fitted,
    workspaceWidth,
    workspaceHeight,
    aspectRatio: cropAspectRatio,
  });
  interactionRef.current = {
    fitted,
    workspaceWidth,
    workspaceHeight,
    aspectRatio: cropAspectRatio,
  };
  liveCropRef.current = crop;

  useEffect(() => {
    const created = createImageProcessor();
    setProcessor(created);
    created.ready
      .then(() => setEngineReady(true))
      .catch((error: Error) => setEngineError(error.message));
    return () => created.dispose();
  }, []);

  useEffect(() => {
    if (!widthFocused.current) {
      setWidthText(formatUnitValue(widthPx, unit, dotsPerInch));
    }
  }, [widthPx, unit, dotsPerInch]);

  useEffect(() => {
    if (!heightFocused.current) {
      setHeightText(formatUnitValue(heightPx, unit, dotsPerInch));
    }
  }, [heightPx, unit, dotsPerInch]);

  useEffect(() => {
    if (!processor || !sourceBytes || !engineReady) {
      return;
    }
    const generation = prepareGeneration.current + 1;
    prepareGeneration.current = generation;
    let cancelled = false;
    processor
      .prepare(sourceBytes, transforms.join(','))
      .then((preview) => {
        if (cancelled || generation !== prepareGeneration.current) {
          return;
        }
        const blob = new Blob([preview.bytes], { type: preview.mimeType });
        const nextUrl = URL.createObjectURL(blob);
        setWorkspaceUrl((current) => {
          if (current && current !== nextUrl) {
            URL.revokeObjectURL(current);
          }
          workspaceUrlRef.current = nextUrl;
          return nextUrl;
        });
        setOriginalWidth(preview.originalWidth);
        setOriginalHeight(preview.originalHeight);
        setWorkspaceWidth(preview.width);
        setWorkspaceHeight(preview.height);
        setLoadError(null);
      })
      .catch((error: Error) => {
        if (!cancelled && generation === prepareGeneration.current) {
          setLoadError(error.message);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [processor, sourceBytes, transforms, engineReady]);

  useEffect(() => {
    if (!workspaceWidth || !workspaceHeight || crop) {
      return;
    }
    const initial = snapCrop(
      largestCropWithAspect(workspaceWidth, workspaceHeight, cropAspectRatio),
      workspaceWidth,
      workspaceHeight,
    );
    setCrop(initial);
    setCommittedCrop(initial);
  }, [workspaceWidth, workspaceHeight, crop, cropAspectRatio]);

  useEffect(() => {
    if (!processor || !sourceBytes || !committedCrop || !engineReady || !workspaceWidth) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const background = backgroundChannels(backgroundColor);
      setProcessing(true);
      processor
        .exportImage({
          imageBytes: sourceBytes,
          transforms: transforms.join(','),
          crop: committedCrop,
          targetWidth: widthPx,
          targetHeight: heightPx,
          brightness,
          contrast,
          grayscale,
          backgroundRed: background.red,
          backgroundGreen: background.green,
          backgroundBlue: background.blue,
          outputFormat,
          maxKilobytes: maxKilobytes ?? 0,
          dotsPerInch,
        })
        .then((exported) => {
          if (cancelled) {
            return;
          }
          const blob = new Blob([exported.bytes], { type: exported.mimeType });
          const nextUrl = URL.createObjectURL(blob);
          setOutput(exported);
          setOutputUrl((current) => {
            if (current && current !== nextUrl) {
              URL.revokeObjectURL(current);
            }
            outputUrlRef.current = nextUrl;
            return nextUrl;
          });
          setProcessError(null);
        })
        .catch((error: Error) => {
          if (!cancelled) {
            setProcessError(error.message);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setProcessing(false);
          }
        });
    }, 160);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    processor,
    sourceBytes,
    committedCrop,
    transforms,
    widthPx,
    heightPx,
    brightness,
    contrast,
    grayscale,
    backgroundColor,
    outputFormat,
    maxKilobytes,
    dotsPerInch,
    engineReady,
    workspaceWidth,
  ]);

  useEffect(() => {
    function onPointerMove(event: PointerEvent) {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) {
        return;
      }
      const view = interactionRef.current;
      if (view.fitted.renderedWidth <= 0 || view.fitted.renderedHeight <= 0) {
        return;
      }
      const nextCrop = applyCropDrag({
        startCrop: drag.startCrop,
        handle: drag.handle,
        deltaX: ((event.clientX - drag.startClientX) * view.workspaceWidth) / view.fitted.renderedWidth,
        deltaY: ((event.clientY - drag.startClientY) * view.workspaceHeight) / view.fitted.renderedHeight,
        imageWidth: view.workspaceWidth,
        imageHeight: view.workspaceHeight,
        aspectRatio: view.aspectRatio,
      });
      liveCropRef.current = nextCrop;
      setCrop(nextCrop);
    }

    function onPointerUp(event: PointerEvent) {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) {
        return;
      }
      dragRef.current = null;
      const view = interactionRef.current;
      const latest = liveCropRef.current;
      if (!latest || !view.workspaceWidth || !view.workspaceHeight) {
        return;
      }
      const snapped = snapCrop(latest, view.workspaceWidth, view.workspaceHeight);
      liveCropRef.current = snapped;
      setCrop(snapped);
      setCommittedCrop(snapped);
    }

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (workspaceUrlRef.current) {
        URL.revokeObjectURL(workspaceUrlRef.current);
      }
      if (outputUrlRef.current) {
        URL.revokeObjectURL(outputUrlRef.current);
      }
    };
  }, []);

  function beginDrag(event: ReactPointerEvent<HTMLElement>, handle: CropHandle) {
    if (!crop) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      handle,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startCrop: crop,
    };
    liveCropRef.current = crop;
  }

  async function takeFile(file: File | undefined) {
    if (!file) {
      return;
    }
    if (!isAcceptedImage(file)) {
      setLoadError('Choose a JPEG, PNG, or WebP image.');
      return;
    }
    const buffer = await file.arrayBuffer();
    setSourceName(file.name);
    setLoadError(null);
    setProcessError(null);
    setOutput(null);
    setTransforms([]);
    setWorkspaceWidth(0);
    setWorkspaceHeight(0);
    setCrop(null);
    setCommittedCrop(null);
    setSourceBytes(buffer);
  }

  function applyPreset(preset: FormPreset) {
    setSelectedPresetId(preset.id);
    if (preset.id === 'custom' || preset.widthPx == null || preset.heightPx == null) {
      return;
    }
    setWidthPx(preset.widthPx);
    setHeightPx(preset.heightPx);
    setMaxKilobytes(preset.maxKilobytes);
    setCustomKilobytesText('');
    setCropAspectLocked(true);
    setOutputAspectLocked(true);
    if (workspaceWidth && workspaceHeight) {
      const nextCrop = snapCrop(
        largestCropWithAspect(workspaceWidth, workspaceHeight, preset.widthPx / preset.heightPx),
        workspaceWidth,
        workspaceHeight,
      );
      setCrop(nextCrop);
      setCommittedCrop(nextCrop);
    }
  }

  function updateOutputPixels(changedAxis: 'width' | 'height', pixels: number) {
    const next = resizeLinkedPixels(widthPx, heightPx, changedAxis, pixels, outputAspectLocked);
    const previousAspect = widthPx / Math.max(1, heightPx);
    const nextAspect = next.width / next.height;
    setWidthPx(next.width);
    setHeightPx(next.height);
    if (
      cropAspectLocked &&
      crop &&
      workspaceWidth &&
      workspaceHeight &&
      Math.abs(previousAspect - nextAspect) > 0.0001
    ) {
      const adjusted = snapCrop(
        cropMatchingAspect(crop, nextAspect, workspaceWidth, workspaceHeight),
        workspaceWidth,
        workspaceHeight,
      );
      setCrop(adjusted);
      setCommittedCrop(adjusted);
    }
    setSelectedPresetId((current) => presetStillMatches(current, next.width, next.height, maxKilobytes));
  }

  function chooseTarget(kilobytes: number | null) {
    setMaxKilobytes(kilobytes);
    setSelectedPresetId((current) => presetStillMatches(current, widthPx, heightPx, kilobytes));
  }

  function rotate(direction: 'rotate-cw' | 'rotate-ccw') {
    if (!crop || !workspaceWidth || !workspaceHeight) {
      return;
    }
    const turned =
      direction === 'rotate-cw'
        ? rotateCropClockwise(crop, workspaceWidth, workspaceHeight)
        : rotateCropCounterClockwise(crop, workspaceWidth, workspaceHeight);
    const snapped = snapCrop(turned.crop, turned.imageWidth, turned.imageHeight);
    setTransforms((current) => [...current, direction]);
    setWorkspaceWidth(turned.imageWidth);
    setWorkspaceHeight(turned.imageHeight);
    setCrop(snapped);
    setCommittedCrop(snapped);
  }

  function flip(direction: 'flip-horizontal' | 'flip-vertical') {
    if (!crop || !workspaceWidth || !workspaceHeight) {
      return;
    }
    const flipped =
      direction === 'flip-horizontal'
        ? flipCropHorizontal(crop, workspaceWidth)
        : flipCropVertical(crop, workspaceHeight);
    const snapped = snapCrop(flipped, workspaceWidth, workspaceHeight);
    setTransforms((current) => [...current, direction]);
    setCrop(snapped);
    setCommittedCrop(snapped);
  }

  function resetCrop() {
    if (!workspaceWidth || !workspaceHeight) {
      return;
    }
    const nextCrop = snapCrop(
      largestCropWithAspect(workspaceWidth, workspaceHeight, cropAspectRatio),
      workspaceWidth,
      workspaceHeight,
    );
    setCrop(nextCrop);
    setCommittedCrop(nextCrop);
  }

  function toggleCropAspectLock() {
    setCropAspectLocked((locked) => {
      const nextLocked = !locked;
      if (nextLocked && crop && workspaceWidth && workspaceHeight && heightPx > 0) {
        const adjusted = snapCrop(
          cropMatchingAspect(crop, widthPx / heightPx, workspaceWidth, workspaceHeight),
          workspaceWidth,
          workspaceHeight,
        );
        setCrop(adjusted);
        setCommittedCrop(adjusted);
      }
      return nextLocked;
    });
  }

  const downloadName = `${selectedPresetId}.${outputFormat === 'jpeg' ? 'jpg' : outputFormat}`;
  const cropStyle =
    crop && fitted.renderedWidth > 0 && workspaceWidth > 0
      ? {
          left: fitted.offsetX + (crop.x / workspaceWidth) * fitted.renderedWidth,
          top: fitted.offsetY + (crop.y / workspaceHeight) * fitted.renderedHeight,
          width: (crop.width / workspaceWidth) * fitted.renderedWidth,
          height: (crop.height / workspaceHeight) * fitted.renderedHeight,
        }
      : null;
  const statusMessage = processError ?? output?.message ?? '';
  const statusIsWarning = Boolean(processError) || (output != null && !output.withinTarget);

  return (
    <article className="editor">
      <header className="editor-lead">
        <p className="editor-kicker">Image & Photo</p>
        <h1>Form Image Editor</h1>
        <p>
          Prepare passport photos, signatures, and PAN card images. Crop, rotate, resize, and
          compress them for the size a form asks for.
        </p>
        <p className="privacy-note">Your image stays on this device. Nothing is uploaded.</p>
      </header>

      <p className="engine-status" data-testid="engine-status" role="status">
        {engineError
          ? engineError
          : engineReady
            ? 'Image engine ready'
            : 'Loading image engine…'}
      </p>

      <div className="editor-layout">
        <section className="stage-column">
          <div
            className={dragOver ? 'dropzone drag-over' : 'dropzone'}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(false);
              void takeFile(event.dataTransfer.files[0]);
            }}
          >
            <label className="file-picker">
              {sourceBytes ? 'Replace image' : 'Choose image'}
              <input
                data-testid="image-input"
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                onChange={(event) => {
                  void takeFile(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
            </label>
            <p className="helper">
              {sourceName
                ? sourceName
                : 'Drop a JPEG, PNG, or WebP here. Phone photos work too.'}
            </p>
          </div>

          {loadError ? (
            <p className="notice warn" role="alert">
              {loadError}
            </p>
          ) : null}

          {workspaceUrl ? (
            <>
              <div className="stage">
                <div className="stage-frame" ref={setFrameElement}>
                  <img src={workspaceUrl} alt="Image being cropped" draggable={false} />
                  {crop && cropStyle ? (
                    <div
                      className="crop-box"
                      data-testid="crop-box"
                      data-crop-width={Math.round(crop.width)}
                      data-crop-height={Math.round(crop.height)}
                      style={cropStyle}
                      onPointerDown={(event) => beginDrag(event, 'move')}
                    >
                      {CROP_HANDLES.map((handle) => (
                        <div
                          key={handle.id}
                          role="button"
                          aria-label={handle.label}
                          data-testid={`crop-handle-${handle.id}`}
                          className={`crop-handle ${handle.id}`}
                          onPointerDown={(event) => beginDrag(event, handle.id)}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
              <p className="crop-meta" data-testid="workspace-size">
                {workspaceWidth} × {workspaceHeight}
              </p>
              <p className="helper">
                {crop
                  ? `Crop ${Math.round(crop.width)} × ${Math.round(crop.height)} px. Drag inside the frame to move it, or drag a handle to resize.`
                  : 'Preparing the image…'}
              </p>
            </>
          ) : null}

          <div className="output-panel">
            <h2>Output</h2>
            <div className="output-preview">
              {outputUrl ? <img src={outputUrl} alt="Processed preview" /> : <p>Preview appears here.</p>}
            </div>
            <dl className="output-stats">
              <div>
                <dt>Original</dt>
                <dd data-testid="original-size">
                  {originalWidth && originalHeight ? `${originalWidth} × ${originalHeight} px` : '—'}
                </dd>
              </div>
              <div>
                <dt>Output</dt>
                <dd>
                  <span data-testid="output-width">{output ? output.width : '—'}</span>
                  {' × '}
                  <span data-testid="output-height">{output ? output.height : '—'}</span>
                  {output ? ' px' : ''}
                </dd>
              </div>
              <div>
                <dt>File size</dt>
                <dd data-testid="output-file-size">{output ? formatFileSize(output.fileSizeBytes) : '—'}</dd>
              </div>
            </dl>
            {processing ? (
              <p className="helper" data-testid="processing-status">
                Updating preview…
              </p>
            ) : null}
            {statusMessage ? (
              <p
                className={statusIsWarning ? 'notice warn' : 'notice'}
                data-testid="output-status"
                role="status"
              >
                {statusMessage}
              </p>
            ) : (
              <p data-testid="output-status" className="helper" />
            )}
            <a
              className="download-button"
              data-testid="download-button"
              href={outputUrl ?? undefined}
              download={downloadName}
              aria-disabled={outputUrl ? undefined : true}
              onClick={(event) => {
                if (!outputUrl) {
                  event.preventDefault();
                }
              }}
            >
              Download
            </a>
          </div>
        </section>

        <form
          className="controls"
          onSubmit={(event) => event.preventDefault()}
        >
          <section className="control-section">
            <h2>Form presets</h2>
            <div className="preset-list">
              {formPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={selectedPresetId === preset.id ? 'preset-button active' : 'preset-button'}
                  data-testid={`preset-${preset.id}`}
                  aria-pressed={selectedPresetId === preset.id}
                  onClick={() => applyPreset(preset)}
                >
                  <strong>{preset.name}</strong>
                  <small>{preset.detail}</small>
                </button>
              ))}
            </div>
          </section>

          <section className="control-section">
            <h2>Crop</h2>
            <label className="check-field">
              <input
                data-testid="lock-crop-aspect"
                type="checkbox"
                checked={cropAspectLocked}
                onChange={toggleCropAspectLock}
              />
              <span>Lock crop aspect ratio</span>
            </label>
            <div className="inline-actions">
              <button type="button" data-testid="reset-crop" onClick={resetCrop} disabled={!crop}>
                Reset crop
              </button>
            </div>
            {!cropAspectLocked ? (
              <p className="helper">A freeform crop is stretched to the output width and height.</p>
            ) : null}
          </section>

          <section className="control-section">
            <h2>Transform</h2>
            <div className="inline-actions">
              <button type="button" data-testid="rotate-left" onClick={() => rotate('rotate-ccw')} disabled={!crop}>
                Rotate left
              </button>
              <button type="button" data-testid="rotate-right" onClick={() => rotate('rotate-cw')} disabled={!crop}>
                Rotate right
              </button>
              <button
                type="button"
                data-testid="flip-horizontal"
                onClick={() => flip('flip-horizontal')}
                disabled={!crop}
              >
                Flip horizontal
              </button>
              <button
                type="button"
                data-testid="flip-vertical"
                onClick={() => flip('flip-vertical')}
                disabled={!crop}
              >
                Flip vertical
              </button>
            </div>
          </section>

          <section className="control-section">
            <h2>Resize</h2>
            <div className="field-grid">
              <label className="field">
                <span>Width</span>
                <input
                  data-testid="output-width-input"
                  inputMode="decimal"
                  value={widthText}
                  onFocus={() => {
                    widthFocused.current = true;
                  }}
                  onBlur={() => {
                    widthFocused.current = false;
                    setWidthText(formatUnitValue(widthPx, unit, dotsPerInch));
                  }}
                  onChange={(event) => {
                    setWidthText(event.target.value);
                    const parsed = Number(event.target.value);
                    if (Number.isFinite(parsed) && parsed > 0) {
                      updateOutputPixels('width', unitToPixels(parsed, unit, dotsPerInch));
                    }
                  }}
                />
              </label>
              <label className="field">
                <span>Height</span>
                <input
                  data-testid="output-height-input"
                  inputMode="decimal"
                  value={heightText}
                  onFocus={() => {
                    heightFocused.current = true;
                  }}
                  onBlur={() => {
                    heightFocused.current = false;
                    setHeightText(formatUnitValue(heightPx, unit, dotsPerInch));
                  }}
                  onChange={(event) => {
                    setHeightText(event.target.value);
                    const parsed = Number(event.target.value);
                    if (Number.isFinite(parsed) && parsed > 0) {
                      updateOutputPixels('height', unitToPixels(parsed, unit, dotsPerInch));
                    }
                  }}
                />
              </label>
              <label className="field">
                <span>Unit</span>
                <select
                  data-testid="length-unit"
                  value={unit}
                  onChange={(event) => setUnit(event.target.value as LengthUnit)}
                >
                  <option value="px">px</option>
                  <option value="cm">cm</option>
                  <option value="mm">mm</option>
                </select>
              </label>
              <label className="field">
                <span>Dots per inch</span>
                <input
                  data-testid="dots-per-inch"
                  type="number"
                  min={36}
                  max={1200}
                  value={dotsPerInch}
                  onChange={(event) => {
                    const parsed = Number(event.target.value);
                    if (Number.isFinite(parsed) && parsed >= 36 && parsed <= 1200) {
                      setDotsPerInch(Math.round(parsed));
                    }
                  }}
                />
              </label>
            </div>
            <label className="check-field">
              <input
                data-testid="lock-output-aspect"
                type="checkbox"
                checked={outputAspectLocked}
                onChange={() => setOutputAspectLocked((locked) => !locked)}
              />
              <span>Lock output aspect ratio</span>
            </label>
            <p className="helper">
              Centimetres and millimetres use this DPI. The saved image uses the exact pixel size.
            </p>
          </section>

          <section className="control-section">
            <h2>Adjustments</h2>
            <label className="slider-field">
              <span>Brightness ({brightness})</span>
              <input
                type="range"
                min={-100}
                max={100}
                value={brightness}
                onChange={(event) => setBrightness(Number(event.target.value))}
              />
            </label>
            <label className="slider-field">
              <span>Contrast ({contrast})</span>
              <input
                type="range"
                min={-100}
                max={100}
                value={contrast}
                onChange={(event) => setContrast(Number(event.target.value))}
              />
            </label>
            <label className="check-field">
              <input
                type="checkbox"
                checked={grayscale}
                onChange={(event) => setGrayscale(event.target.checked)}
              />
              <span>Grayscale</span>
            </label>
            <label className="field color-field">
              <span>Background fill</span>
              <input
                data-testid="background-fill"
                type="color"
                value={backgroundColor}
                onChange={(event) => setBackgroundColor(event.target.value)}
              />
            </label>
            <p className="helper">Transparent images are filled with this color when saved as JPEG. The default is white.</p>
          </section>

          <section className="control-section">
            <h2>Output format</h2>
            <div className="segmented" role="group" aria-label="Output format">
              {OUTPUT_FORMATS.map((format) => (
                <button
                  key={format.id}
                  type="button"
                  data-testid={`format-${format.id}`}
                  aria-pressed={outputFormat === format.id}
                  onClick={() => setOutputFormat(format.id)}
                >
                  {format.label}
                </button>
              ))}
            </div>
            <p className="helper">JPEG and WebP can be compressed to a target size. PNG stays lossless.</p>
          </section>

          <section className="control-section">
            <h2>Target file size</h2>
            <div className="chip-row">
              <button
                type="button"
                data-testid="target-none"
                className={maxKilobytes == null ? 'chip active' : 'chip'}
                aria-pressed={maxKilobytes == null}
                onClick={() => {
                  setCustomKilobytesText('');
                  chooseTarget(null);
                }}
              >
                No limit
              </button>
              {QUICK_KILOBYTE_LIMITS.map((kilobytes) => (
                <button
                  key={kilobytes}
                  type="button"
                  className={maxKilobytes === kilobytes ? 'chip active' : 'chip'}
                  data-testid={`target-${kilobytes}`}
                  aria-pressed={maxKilobytes === kilobytes}
                  onClick={() => {
                    setCustomKilobytesText('');
                    chooseTarget(kilobytes);
                  }}
                >
                  {kilobytes} KB
                </button>
              ))}
            </div>
            <label className="field custom-kb">
              <span>Custom KB</span>
              <input
                data-testid="target-custom"
                inputMode="numeric"
                placeholder="Custom KB"
                value={customKilobytesText}
                onChange={(event) => {
                  const text = event.target.value;
                  setCustomKilobytesText(text);
                  const parsed = Number(text);
                  if (Number.isFinite(parsed) && parsed > 0) {
                    chooseTarget(Math.round(parsed));
                  }
                }}
              />
            </label>
            <p className="helper">1 KB = 1,024 bytes. The encoder keeps the highest quality that fits.</p>
          </section>
        </form>
      </div>
    </article>
  );
}
