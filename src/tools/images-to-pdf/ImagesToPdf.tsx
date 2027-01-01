import { useEffect, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { isAcceptedImage, prepareImageForPdf, type PreparedPdfImage } from './imagePrepare';
import { buildImagesPdf } from './pdfBuilder';
import { moveItem, removeItemAt } from './pageOrder';
import type { PageOrientation, PageSizeMode } from './pageLayout';

type PdfImageItem = PreparedPdfImage & {
  id: string;
};

const PAGE_SIZE_CHOICES: { id: PageSizeMode; label: string }[] = [
  { id: 'fit-image', label: 'Fit to image' },
  { id: 'a4', label: 'A4' },
];

const ORIENTATION_CHOICES: { id: PageOrientation; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'portrait', label: 'Portrait' },
  { id: 'landscape', label: 'Landscape' },
];

export default function ImagesToPdf() {
  const [images, setImages] = useState<PdfImageItem[]>([]);
  const [pageSize, setPageSize] = useState<PageSizeMode>('fit-image');
  const [orientation, setOrientation] = useState<PageOrientation>('auto');
  const [dropActive, setDropActive] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Add JPEG, PNG, or WebP images to begin.');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const imagesRef = useRef(images);
  const dragState = useRef<{ pointerId: number; imageId: string } | null>(null);

  imagesRef.current = images;

  useEffect(() => {
    return () => {
      for (const image of imagesRef.current) {
        URL.revokeObjectURL(image.previewUrl);
      }
    };
  }, []);

  useEffect(() => {
    function onPointerMove(event: PointerEvent) {
      const activeDrag = dragState.current;
      if (!activeDrag || activeDrag.pointerId !== event.pointerId) {
        return;
      }
      event.preventDefault();
      reorderTowardPointer(event.clientX, event.clientY, activeDrag.imageId);
    }

    function onPointerUp(event: PointerEvent) {
      const activeDrag = dragState.current;
      if (!activeDrag || activeDrag.pointerId !== event.pointerId) {
        return;
      }
      dragState.current = null;
      setDraggingId(null);
      setStatusMessage('Page order updated.');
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

  async function addFiles(fileList: FileList | File[] | null | undefined) {
    const files = Array.from(fileList ?? []);
    if (files.length === 0) {
      return;
    }

    const acceptedFiles = files.filter(isAcceptedImage);
    const rejectedCount = files.length - acceptedFiles.length;
    if (acceptedFiles.length === 0) {
      setLoadError('Please choose JPEG, PNG, or WebP images.');
      return;
    }

    setLoadError(rejectedCount > 0 ? `${rejectedCount} file${rejectedCount === 1 ? '' : 's'} skipped. Use JPEG, PNG, or WebP.` : null);
    setBuildError(null);

    const preparedImages: PdfImageItem[] = [];
    const failedNames: string[] = [];
    for (const file of acceptedFiles) {
      try {
        const prepared = await prepareImageForPdf(file);
        preparedImages.push({ ...prepared, id: crypto.randomUUID() });
      } catch {
        failedNames.push(file.name);
      }
    }

    if (preparedImages.length > 0) {
      setImages((currentImages) => [...currentImages, ...preparedImages]);
      setStatusMessage(
        `${preparedImages.length} image${preparedImages.length === 1 ? '' : 's'} added. Drag a card or use the arrows to set the page order.`,
      );
    }
    if (failedNames.length > 0) {
      setLoadError(`Could not read ${failedNames.join(', ')}.`);
    }
  }

  function moveImage(fromIndex: number, toIndex: number) {
    setImages((currentImages) => moveItem(currentImages, fromIndex, toIndex));
  }

  function removeImage(imageId: string) {
    setImages((currentImages) => {
      const index = currentImages.findIndex((image) => image.id === imageId);
      const image = currentImages[index];
      if (image) {
        URL.revokeObjectURL(image.previewUrl);
      }
      const nextImages = removeItemAt(currentImages, index);
      setStatusMessage(
        nextImages.length === 0
          ? 'Add JPEG, PNG, or WebP images to begin.'
          : `${nextImages.length} image${nextImages.length === 1 ? '' : 's'} ready.`,
      );
      return nextImages;
    });
  }

  function reorderTowardPointer(clientX: number, clientY: number, imageId: string) {
    const hovered = document.elementFromPoint(clientX, clientY)?.closest('[data-image-id]');
    const targetId = hovered?.getAttribute('data-image-id');
    if (!targetId || targetId === imageId) {
      return;
    }
    setImages((currentImages) => {
      const fromIndex = currentImages.findIndex((image) => image.id === imageId);
      const toIndex = currentImages.findIndex((image) => image.id === targetId);
      return moveItem(currentImages, fromIndex, toIndex);
    });
  }

  function beginPointerDrag(event: ReactPointerEvent<HTMLElement>, imageId: string) {
    if (event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }
    event.preventDefault();
    dragState.current = { pointerId: event.pointerId, imageId };
    setDraggingId(imageId);
  }

  function onNativeDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDropActive(false);
    void addFiles(event.dataTransfer.files);
  }

  async function createPdf() {
    if (images.length === 0 || building) {
      return;
    }
    setBuilding(true);
    setBuildError(null);
    try {
      const pdfBytes = await buildImagesPdf(images, { pageSize, orientation });
      const pdfBuffer = new ArrayBuffer(pdfBytes.byteLength);
      new Uint8Array(pdfBuffer).set(pdfBytes);
      const blob = new Blob([pdfBuffer], { type: 'application/pdf' });
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = 'images.pdf';
      link.click();
      URL.revokeObjectURL(downloadUrl);
      setStatusMessage(`Downloaded a ${images.length}-page PDF. The file stayed on this device.`);
    } catch (error) {
      setBuildError(error instanceof Error ? error.message : 'The PDF could not be created.');
    } finally {
      setBuilding(false);
    }
  }

  return (
    <article className="pdf-tool">
      <header className="editor-lead">
        <p className="editor-kicker">Documents & PDF</p>
        <h1>Images to PDF</h1>
        <p>Upload photos, put them in order, and download one PDF with a page for each image.</p>
        <p className="privacy-note">Images stay on this device. Nothing is uploaded.</p>
      </header>

      <div className="pdf-tool-layout">
        <section className="stage-column">
          <div
            className={dropActive ? 'dropzone drag-over' : 'dropzone'}
            data-testid="pdf-dropzone"
            onDragOver={(event) => {
              event.preventDefault();
              setDropActive(true);
            }}
            onDragLeave={() => setDropActive(false)}
            onDrop={onNativeDrop}
          >
            <label className="file-picker">
              {images.length === 0 ? 'Choose images' : 'Add more images'}
              <input
                data-testid="pdf-image-input"
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                multiple
                onChange={(event) => {
                  void addFiles(event.target.files);
                  event.target.value = '';
                }}
              />
            </label>
            <p className="helper">Drop JPEG, PNG, or WebP files here. Phone photos keep their orientation.</p>
          </div>

          {loadError ? (
            <p className="notice warn" role="alert">
              {loadError}
            </p>
          ) : null}

          {images.length === 0 ? (
            <p className="helper" data-testid="pdf-empty-state">
              No images yet. Add at least one image to make a PDF.
            </p>
          ) : (
            <ol className="pdf-image-grid" data-testid="pdf-image-list">
              {images.map((image, index) => (
                <li
                  key={image.id}
                  className={draggingId === image.id ? 'pdf-image-card dragging' : 'pdf-image-card'}
                  data-testid="pdf-image-card"
                  data-image-id={image.id}
                  data-order={index + 1}
                  data-file-name={image.fileName}
                >
                  <div className="pdf-image-preview">
                    <span className="pdf-order-badge" data-testid="pdf-order-number">
                      {index + 1}
                    </span>
                    <img src={image.previewUrl} alt="" draggable={false} />
                    <button
                      type="button"
                      className="pdf-drag-handle"
                      data-testid={`pdf-drag-handle-${index}`}
                      aria-label={`Drag to reorder ${image.fileName}`}
                      onPointerDown={(event) => beginPointerDrag(event, image.id)}
                    >
                      Drag
                    </button>
                  </div>
                  <p className="pdf-image-name">{image.fileName}</p>
                  <div className="pdf-card-actions">
                    <button
                      type="button"
                      data-testid={`pdf-move-earlier-${index}`}
                      aria-label={`Move ${image.fileName} earlier`}
                      disabled={index === 0}
                      onClick={() => moveImage(index, index - 1)}
                    >
                      Up
                    </button>
                    <button
                      type="button"
                      data-testid={`pdf-move-later-${index}`}
                      aria-label={`Move ${image.fileName} later`}
                      disabled={index === images.length - 1}
                      onClick={() => moveImage(index, index + 1)}
                    >
                      Down
                    </button>
                    <button
                      type="button"
                      data-testid={`pdf-remove-${index}`}
                      aria-label={`Remove ${image.fileName}`}
                      onClick={() => removeImage(image.id)}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <aside className="controls">
          <section className="control-section">
            <h2>Page size</h2>
            <div className="segmented" role="group" aria-label="Page size">
              {PAGE_SIZE_CHOICES.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  data-testid={`pdf-page-size-${choice.id}`}
                  aria-pressed={pageSize === choice.id}
                  onClick={() => setPageSize(choice.id)}
                >
                  {choice.label}
                </button>
              ))}
            </div>
            <p className="helper">
              Fit to image makes each page match that photo. A4 fits the photo on a printable page and centers it.
            </p>
          </section>

          <section className="control-section">
            <h2>Orientation</h2>
            <div className="segmented" role="group" aria-label="Page orientation">
              {ORIENTATION_CHOICES.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  data-testid={`pdf-orientation-${choice.id}`}
                  aria-pressed={orientation === choice.id}
                  onClick={() => setOrientation(choice.id)}
                >
                  {choice.label}
                </button>
              ))}
            </div>
            <p className="helper">Auto follows each image: wider photos use a landscape page.</p>
          </section>

          <section className="control-section">
            <h2>Create PDF</h2>
            <p className="helper" data-testid="pdf-status">
              {statusMessage}
            </p>
            <p className="helper">
              {images.length} page{images.length === 1 ? '' : 's'} · photos are compressed so the PDF stays a reasonable size.
            </p>
            {buildError ? (
              <p className="notice warn" role="alert">
                {buildError}
              </p>
            ) : null}
            <button
              type="button"
              className="download-button"
              data-testid="pdf-download-button"
              disabled={images.length === 0 || building}
              onClick={() => void createPdf()}
            >
              {building ? 'Creating PDF…' : 'Create and download PDF'}
            </button>
          </section>
        </aside>
      </div>
    </article>
  );
}
