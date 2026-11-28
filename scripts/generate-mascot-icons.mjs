import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const Jimp = require('jimp-compact');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const MASCOT_IDS = ['jamie', 'eric', 'caren', 'jack', 'lucy', 'rose'];
const ICON_SIZE = 1024;
const ICON_BG_HEX = '#141416';
const IOS_CONTENT_RATIO = 0.78;
const ANDROID_SAFE_ZONE_RATIO = 0.6;
const ALPHA_THRESHOLD = 8;

function getVisibleBounds(image) {
  const { width, height, data } = image.bitmap;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > ALPHA_THRESHOLD) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { x: 0, y: 0, w: width, h: height };
  }

  return {
    x: minX,
    y: minY,
    w: maxX - minX + 1,
    h: maxY - minY + 1,
  };
}

function fitToBox(source, maxBoxSize) {
  const scale = Math.min(maxBoxSize / source.bitmap.width, maxBoxSize / source.bitmap.height);
  const targetW = Math.max(1, Math.round(source.bitmap.width * scale));
  const targetH = Math.max(1, Math.round(source.bitmap.height * scale));
  return source.clone().resize(targetW, targetH, Jimp.RESIZE_BICUBIC);
}

async function generateIconsForMascot(mascotId, outputDir) {
  const inputPath = path.join(projectRoot, 'assets', 'mascot', `${mascotId}.png`);
  const source = await Jimp.read(inputPath);
  const bounds = getVisibleBounds(source);
  const trimmed = source.clone().crop(bounds.x, bounds.y, bounds.w, bounds.h);

  // iOS: 1024x1024 opaque dark-charcoal icon with balanced visual padding
  const iosCanvas = new Jimp(ICON_SIZE, ICON_SIZE, ICON_BG_HEX);
  const iosSprite = fitToBox(trimmed, Math.round(ICON_SIZE * IOS_CONTENT_RATIO));
  const iosX = Math.round((ICON_SIZE - iosSprite.bitmap.width) / 2);
  const iosY = Math.round((ICON_SIZE - iosSprite.bitmap.height) / 2);
  iosCanvas.composite(iosSprite, iosX, iosY);
  // Ensure fully opaque alpha channel for Apple App Store compliance
  iosCanvas.opaque();
  await iosCanvas.writeAsync(path.join(outputDir, `${mascotId}-ios.png`));

  // Android: 1024x1024 transparent foreground fitted inside the 66/108 adaptive safe zone
  const androidCanvas = new Jimp(ICON_SIZE, ICON_SIZE, 0x00000000);
  const androidSprite = fitToBox(trimmed, Math.round(ICON_SIZE * ANDROID_SAFE_ZONE_RATIO));
  const androidX = Math.round((ICON_SIZE - androidSprite.bitmap.width) / 2);
  const androidY = Math.round((ICON_SIZE - androidSprite.bitmap.height) / 2);
  androidCanvas.composite(androidSprite, androidX, androidY);
  await androidCanvas.writeAsync(path.join(outputDir, `${mascotId}-android.png`));

  console.log(
    `Generated ${mascotId}: trimmed ${bounds.w}x${bounds.h} -> iOS ${iosSprite.bitmap.width}x${iosSprite.bitmap.height}, Android ${androidSprite.bitmap.width}x${androidSprite.bitmap.height}`,
  );
}

async function main() {
  const outputDir = path.join(projectRoot, 'assets', 'app-icons');
  await fs.mkdir(outputDir, { recursive: true });

  for (const mascotId of MASCOT_IDS) {
    await generateIconsForMascot(mascotId, outputDir);
  }

  console.log(`Done! Wrote ${MASCOT_IDS.length * 2} icon assets to ${outputDir}`);
}

main().catch((error) => {
  console.error('Failed to generate mascot app icons:', error);
  process.exit(1);
});
