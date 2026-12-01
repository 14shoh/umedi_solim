// Downloads the Tajik voice model (114 MB, too big for git) and verifies it.
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const URL_ =
  'https://huggingface.co/willwade/mms-tts-multilingual-models-onnx/resolve/4f49fc254f11ddb0e35fbf25b6e48b04463a6779/tgk/model.onnx';
const SHA256 = '45cc7aecb4b7dae96a8ace8a72e09b00eaf311e2f1bb69f44da7013eb275cfeb';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = process.env.TTS_MODEL_DIR ?? join(root, 'models', 'tts-tgk');
const target = join(dir, 'model.onnx');

async function sha256(path) {
  const hash = createHash('sha256');
  await pipeline(createReadStream(path), hash);
  return hash.digest('hex');
}

if (existsSync(target) && (await sha256(target)) === SHA256) {
  console.log('Tajik voice model is already installed');
} else {
  mkdirSync(dir, { recursive: true });
  const partial = `${target}.part`;
  console.log('Downloading the Tajik voice model (114 MB)...');
  const response = await fetch(URL_);
  if (!response.ok) throw new Error(`Download failed: HTTP ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(partial));
  if ((await sha256(partial)) !== SHA256) {
    rmSync(partial);
    throw new Error('Checksum mismatch, the downloaded file was discarded');
  }
  renameSync(partial, target);
  console.log('Tajik voice model installed');
}
