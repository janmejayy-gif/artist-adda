import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import env from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

const AUDIO_TYPES = new Map([
  ['audio/mpeg', '.mp3'],
  ['audio/mp3', '.mp3'],
  ['audio/wav', '.wav'],
  ['audio/x-wav', '.wav'],
  ['audio/wave', '.wav'],
  ['audio/mp4', '.m4a'],
  ['audio/x-m4a', '.m4a'],
  ['audio/aac', '.aac'],
  ['audio/ogg', '.ogg'],
  ['audio/flac', '.flac'],
  ['audio/x-flac', '.flac'],
  ['audio/webm', '.webm'],
]);

const IMAGE_TYPES = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

const LYRICS_TYPES = new Map([
  ['text/plain', '.txt'],
  ['application/pdf', '.pdf'],
  ['application/msword', '.doc'],
  ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.docx'],
]);

export function ensureUploadDirs() {
  for (const dir of ['audio', 'covers', 'avatars', 'lyrics', 'logo', 'verification']) {
    fs.mkdirSync(path.join(env.uploadDir, dir), { recursive: true });
  }
}

function storage(folder) {
  return multer.diskStorage({
    destination(_req, _file, cb) {
      const dir = path.join(env.uploadDir, folder);
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename(_req, file, cb) {
      // Never reuse a client-supplied name on disk; derive the extension from
      // the validated MIME type instead.
      const ext =
        AUDIO_TYPES.get(file.mimetype) ||
        IMAGE_TYPES.get(file.mimetype) ||
        LYRICS_TYPES.get(file.mimetype) ||
        path.extname(file.originalname).toLowerCase().slice(0, 8) ||
        '';
      cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
    },
  });
}

const adapter = (folder, allowedTypes, maxMb) => {
  const isAudio = allowedTypes === AUDIO_TYPES;
  return multer({
    storage: storage(folder),
    limits: { fileSize: maxMb * 1024 * 1024, files: 1 },
    fileFilter(_req, file, cb) {
      // Browsers occasionally send "application/octet-stream" for audio dragged
      // from desktop; accept it only for audio when the extension is known.
      const declaredOk = allowedTypes.has(file.mimetype);
      const extOk =
        isAudio &&
        file.mimetype === 'application/octet-stream' &&
        /\.(mp3|wav|m4a|aac|ogg|flac|webm)$/i.test(file.originalname);
      if (!declaredOk && !extOk) {
        return cb(
          new HttpError(422, `Unsupported file type: ${file.mimetype || 'unknown'}`, {
            code: 'UNSUPPORTED_FILE_TYPE',
          }),
        );
      }
      return cb(null, true);
    },
  });
};

export const uploadAudio = (field = 'audio') =>
  adapter('audio', AUDIO_TYPES, env.maxAudioMb).single(field);

export const uploadImage = (field = 'image', target = 'avatars') =>
  adapter(target, IMAGE_TYPES, env.maxImageMb).single(field);

export const uploadLyrics = (field = 'lyrics') =>
  adapter('lyrics', LYRICS_TYPES, env.maxLyricsMb).single(field);

export const uploadVerification = (field = 'document') =>
  adapter('verification', LYRICS_TYPES, env.maxLyricsMb * 5).single(field);

export const PUBLIC_FILE_FOLDERS = new Set(['avatars', 'covers', 'logo']);

/** Turn a multer file into the schema's stored file reference. */
export function toStoredFile(file) {
  if (!file) return null;
  return {
    path: path.relative(env.uploadDir, file.path),
    originalName: file.originalname,
    mime: file.mimetype,
    size: file.size,
    storage: 'local',
    uploadedAt: new Date(),
  };
}

/** Remove a file from disk after a failed request so uploads never orphan. */
export function discardUpload(file) {
  if (!file?.path) return;
  fs.promises.unlink(file.path).catch(() => {});
}

/** Resolve a stored relative path, refusing anything that escapes the upload root. */
export function resolveStoredPath(relativePath) {
  const target = path.resolve(env.uploadDir, relativePath);
  const root = path.resolve(env.uploadDir);
  if (!target.startsWith(root + path.sep)) {
    throw new HttpError(400, 'Invalid file reference');
  }
  return target;
}

export default uploadAudio;
