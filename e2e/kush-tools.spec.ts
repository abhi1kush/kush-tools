import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { PDFDocument } from '@cantoo/pdf-lib';
import { expect, test, type Page } from '@playwright/test';

const fixtureDirectory = path.join(process.cwd(), 'e2e', 'artifacts');
const fixturePath = path.join(fixtureDirectory, 'sample-form.png');
const pdfFixturePaths = {
  first: path.join(fixtureDirectory, 'pdf-page-first.png'),
  second: path.join(fixtureDirectory, 'pdf-page-second.png'),
  third: path.join(fixtureDirectory, 'pdf-page-third.png'),
};
const screenshotDirectory = '/opt/cursor/artifacts';

function writeSampleImage() {
  fs.mkdirSync(fixtureDirectory, { recursive: true });
  const width = 640;
  const height = 480;
  const png = new PNG({ width, height });
  let state = 123_456_789;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
      const index = (width * y + x) << 2;
      png.data[index] = (state >>> 16) & 255;
      png.data[index + 1] = Math.round((x / width) * 255);
      png.data[index + 2] = Math.round((y / height) * 255);
      png.data[index + 3] = 255;
    }
  }
  fs.writeFileSync(fixturePath, PNG.sync.write(png));
}

function writeSolidPng(filePath: string, width: number, height: number, red: number, green: number, blue: number) {
  const png = new PNG({ width, height });
  for (let index = 0; index < png.data.length; index += 4) {
    png.data[index] = red;
    png.data[index + 1] = green;
    png.data[index + 2] = blue;
    png.data[index + 3] = 255;
  }
  fs.writeFileSync(filePath, PNG.sync.write(png));
}

function readJpegSize(buffer: Buffer): { width: number; height: number } {
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    throw new Error('Downloaded file is not a JPEG.');
  }
  let offset = 2;
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      throw new Error('Could not read JPEG dimensions.');
    }
    const marker = buffer[offset + 1] ?? 0;
    if (marker === 0xd8 || marker === 0x01) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9) {
      break;
    }
    const segmentLength = buffer.readUInt16BE(offset + 2);
    const isStartOfFrame =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isStartOfFrame) {
      return {
        height: buffer.readUInt16BE(offset + 5),
        width: buffer.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + segmentLength;
  }
  throw new Error('Could not read JPEG dimensions.');
}

writeSampleImage();
writeSolidPng(pdfFixturePaths.first, 120, 80, 196, 72, 72);
writeSolidPng(pdfFixturePaths.second, 90, 140, 64, 148, 96);
writeSolidPng(pdfFixturePaths.third, 70, 70, 64, 104, 176);
fs.mkdirSync(screenshotDirectory, { recursive: true });

test('hub search and category filter', async ({ page }, testInfo) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Kush Tools' })).toBeVisible();
  await expect(page.getByTestId('tool-card')).toHaveCount(2);
  await expect(page.getByTestId('tool-card').first()).toContainText('Launch');
  await expect(page.getByRole('link', { name: 'Launch', exact: true })).toBeVisible();
  await expect(page.getByText('Passport & PAN Presets')).toBeVisible();
  await expect(page.getByRole('button', { name: 'File Conversion' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Documents & PDF' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Images to PDF' })).toBeVisible();

  await page.getByRole('button', { name: 'Quick Presets' }).click();
  await expect(page.getByRole('button', { name: 'Quick Presets' })).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('200 × 230 px, max 50 KB')).toBeVisible();
  await page.getByRole('button', { name: 'Quick Presets' }).click();

  await page.getByTestId('tool-search').fill('passport');
  await expect(page.getByTestId('tool-card')).toHaveCount(1);
  await page.getByTestId('tool-search').fill('no-such-tool');
  await expect(page.getByTestId('empty-results')).toBeVisible();
  await page.getByTestId('tool-search').fill('');
  await page.getByRole('button', { name: 'Image & Photo' }).click();
  await expect(page.getByTestId('tool-card')).toContainText('Form Image Editor');
  await page.getByRole('button', { name: 'Documents & PDF' }).click();
  await expect(page.getByTestId('tool-card')).toContainText('Images to PDF');
  await page.getByRole('button', { name: 'All' }).click();
  await expect(
    page.getByRole('region', { name: 'Featured tool' }).getByRole('heading', { name: 'Form Image Editor' }),
  ).toBeVisible();

  for (const themeName of ['Light', 'Night'] as const) {
    await chooseTheme(page, themeName);
    await expectNoHorizontalOverflow(page);
    await capturePage(
      page,
      path.join(screenshotDirectory, `hub-${themeName.toLowerCase()}-${testInfo.project.name}.png`),
    );
  }
});

test('form image editor exports the preset size under the target', async ({ page }, testInfo) => {
  await page.goto('./');
  await page.getByTestId('tool-card').filter({ hasText: 'Form Image Editor' }).click();
  await expect(page).toHaveURL(/#\/tool\/form-image-editor/);
  await expect(page.getByRole('heading', { level: 1, name: 'Form Image Editor' })).toBeVisible();
  await expect(page.getByTestId('engine-status')).toHaveText('Image engine ready', { timeout: 30_000 });

  await page.getByTestId('image-input').setInputFiles(fixturePath);
  await expect(page.getByTestId('workspace-size')).toHaveText('640 × 480');
  await page.getByTestId('preset-passport-photo').click();
  await page.getByTestId('rotate-right').click();
  await expect(page.getByTestId('workspace-size')).toHaveText('480 × 640');

  await expect
    .poll(async () => (await page.getByTestId('crop-box').boundingBox())?.width ?? 0)
    .toBeGreaterThan(40);
  const cropWidthBefore = Number(await page.getByTestId('crop-box').getAttribute('data-crop-width'));
  await dragCropHandle(page);
  await expect
    .poll(async () => Number(await page.getByTestId('crop-box').getAttribute('data-crop-width')))
    .toBeLessThan(cropWidthBefore);

  await page.getByTestId('format-jpeg').click();
  await page.getByTestId('target-20').click();
  await expect(page.getByTestId('output-width')).toHaveText('200');
  await expect(page.getByTestId('output-height')).toHaveText('230');
  await expect(page.getByTestId('output-status')).toContainText('under the 20.0 KB target');
  await expect(page.getByTestId('processing-status')).toBeHidden();
  await expect(page.getByTestId('output-status')).not.toContainText('above the');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('download-button').click(),
  ]);
  const downloadPath = await download.path();
  expect(downloadPath).toBeTruthy();
  const downloaded = fs.readFileSync(downloadPath as string);
  const displayedSize = await page.getByTestId('output-file-size').innerText();
  const displayedBytes = Number(displayedSize.match(/\(([\d,]+) bytes\)/)?.[1]?.replaceAll(',', ''));

  expect(readJpegSize(downloaded)).toEqual({ width: 200, height: 230 });
  expect(downloaded.length).toBeLessThanOrEqual(20 * 1024);
  expect(displayedBytes).toBe(downloaded.length);

  for (const themeName of ['Light', 'Night'] as const) {
    await chooseTheme(page, themeName);
    await expectNoHorizontalOverflow(page);
    await capturePage(
      page,
      path.join(screenshotDirectory, `editor-${themeName.toLowerCase()}-${testInfo.project.name}.png`),
    );
  }
});

test('images to PDF reorders pages and downloads a matching PDF', async ({ page }, testInfo) => {
  await page.goto('./#/tool/images-to-pdf');
  await expect(page.getByRole('heading', { level: 1, name: 'Images to PDF' })).toBeVisible();
  await expect(page.getByTestId('pdf-empty-state')).toBeVisible();

  await page.getByTestId('pdf-image-input').setInputFiles([pdfFixturePaths.first, pdfFixturePaths.second]);
  await expect(page.getByTestId('pdf-image-card')).toHaveCount(2);
  await page.getByTestId('pdf-image-input').setInputFiles(pdfFixturePaths.third);
  await expect(page.getByTestId('pdf-image-card')).toHaveCount(3);
  await expect(page.getByTestId('pdf-image-card').nth(0)).toHaveAttribute('data-file-name', 'pdf-page-first.png');
  await expect(page.getByTestId('pdf-image-card').nth(1)).toHaveAttribute('data-file-name', 'pdf-page-second.png');
  await expect(page.getByTestId('pdf-image-card').nth(2)).toHaveAttribute('data-file-name', 'pdf-page-third.png');

  await page.getByTestId('pdf-move-later-0').click();
  await expect(page.getByTestId('pdf-image-card').nth(0)).toHaveAttribute('data-file-name', 'pdf-page-second.png');
  await expect(page.getByTestId('pdf-image-card').nth(1)).toHaveAttribute('data-file-name', 'pdf-page-first.png');

  if (testInfo.project.name === 'mobile') {
    await dragCardWithTouch(page, 'pdf-page-third.png', 'pdf-page-second.png');
  } else {
    await dragCardWithMouse(page, 'pdf-page-third.png', 'pdf-page-second.png');
  }
  await expect(page.getByTestId('pdf-image-card').nth(0)).toHaveAttribute('data-file-name', 'pdf-page-third.png');
  await expect(page.getByTestId('pdf-image-card').nth(1)).toHaveAttribute('data-file-name', 'pdf-page-second.png');
  await expect(page.getByTestId('pdf-image-card').nth(2)).toHaveAttribute('data-file-name', 'pdf-page-first.png');

  await page.getByRole('button', { name: 'Remove pdf-page-second.png' }).click();
  await expect(page.getByTestId('pdf-image-card')).toHaveCount(2);
  await expect(page.getByTestId('pdf-image-card').nth(0)).toHaveAttribute('data-file-name', 'pdf-page-third.png');
  await expect(page.getByTestId('pdf-image-card').nth(1)).toHaveAttribute('data-file-name', 'pdf-page-first.png');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('pdf-download-button').click(),
  ]);
  const downloadPath = await download.path();
  expect(downloadPath).toBeTruthy();
  const downloaded = fs.readFileSync(downloadPath as string);
  expect(downloaded.subarray(0, 4).toString()).toBe('%PDF');
  const pdfDocument = await PDFDocument.load(downloaded);
  const pages = pdfDocument.getPages();
  expect(pages).toHaveLength(2);
  expect(pages[0]?.getWidth()).toBeCloseTo(52.5, 1);
  expect(pages[0]?.getHeight()).toBeCloseTo(52.5, 1);
  expect(pages[1]?.getWidth()).toBeCloseTo(90, 1);
  expect(pages[1]?.getHeight()).toBeCloseTo(60, 1);

  for (const themeName of ['Light', 'Night'] as const) {
    await chooseTheme(page, themeName);
    await expectNoHorizontalOverflow(page);
    await capturePage(
      page,
      path.join(screenshotDirectory, `images-to-pdf-${themeName.toLowerCase()}-${testInfo.project.name}.png`),
    );
  }
});

test('theme choice is remembered', async ({ page }) => {
  await page.goto('./');
  await chooseTheme(page, 'Night');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
  await expect(page.getByRole('button', { name: 'Night', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await chooseTheme(page, 'Light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('button', { name: 'Light', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('auto theme turns on at 6:00 PM', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 5, 15, 17, 59, 0) });
  await page.addInitScript(() => {
    localStorage.setItem('kush-tools-theme', 'auto');
  });
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('button', { name: 'Auto', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await page.clock.fastForward(60_000);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
});

test('auto theme turns off at 6:00 AM', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 5, 16, 5, 59, 0) });
  await page.addInitScript(() => {
    localStorage.setItem('kush-tools-theme', 'auto');
  });
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');

  await page.clock.fastForward(60_000);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

async function chooseTheme(page: Page, themeName: 'Light' | 'Night') {
  await page.getByRole('button', { name: themeName, exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', themeName.toLowerCase());
}

async function capturePage(page: Page, filePath: string) {
  await page.addStyleTag({
    content: '.site-header { position: static !important; }',
  });
  await page.screenshot({ path: filePath, fullPage: true });
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

async function dragCardWithMouse(page: Page, fromFileName: string, toFileName: string) {
  const fromHandle = page.locator(`[data-file-name="${fromFileName}"] .pdf-drag-handle`);
  const toCard = page.locator(`[data-file-name="${toFileName}"]`);
  await fromHandle.scrollIntoViewIfNeeded();
  const fromBox = await fromHandle.boundingBox();
  const toBox = await toCard.boundingBox();
  if (!fromBox || !toBox) {
    throw new Error('The PDF cards are not visible for mouse dragging.');
  }
  await page.mouse.move(fromBox.x + fromBox.width / 2, fromBox.y + fromBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(toBox.x + toBox.width / 2, toBox.y + toBox.height / 2, { steps: 12 });
  await page.mouse.up();
}

async function dragCardWithTouch(page: Page, fromFileName: string, toFileName: string) {
  const fromHandle = page.locator(`[data-file-name="${fromFileName}"] .pdf-drag-handle`);
  const toCard = page.locator(`[data-file-name="${toFileName}"]`);
  await fromHandle.scrollIntoViewIfNeeded();
  const fromBox = await fromHandle.boundingBox();
  const toBox = await toCard.boundingBox();
  if (!fromBox || !toBox) {
    throw new Error('The PDF cards are not visible for touch dragging.');
  }
  const startX = fromBox.x + fromBox.width / 2;
  const startY = fromBox.y + fromBox.height / 2;
  const endX = toBox.x + toBox.width / 2;
  const endY = toBox.y + toBox.height / 2;
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: startX, y: startY }],
  });
  const steps = 10;
  for (let step = 1; step <= steps; step += 1) {
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        {
          x: startX + ((endX - startX) * step) / steps,
          y: startY + ((endY - startY) * step) / steps,
        },
      ],
    });
  }
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await session.detach();
}

async function dragCropHandle(page: Page) {
  const handle = page.getByTestId('crop-handle-south-east');
  await handle.scrollIntoViewIfNeeded();
  const box = await handle.boundingBox();
  if (!box) {
    throw new Error('The crop handle is not visible.');
  }
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX - 70, startY - 60, { steps: 8 });
  await page.mouse.up();
}
