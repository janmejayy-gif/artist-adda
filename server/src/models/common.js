import mongoose from 'mongoose';

/**
 * A stored file reference. The database keeps a path *relative* to the upload
 * root so the storage location can move without a migration, and so absolute
 * server paths never leak into API responses.
 */
export const fileSchema = new mongoose.Schema(
  {
    path: { type: String, required: true },
    originalName: { type: String, default: '' },
    mime: { type: String, default: 'application/octet-stream' },
    size: { type: Number, default: 0 },
    storage: { type: String, default: 'local' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

export const baseSchemaOptions = {
  timestamps: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform(_doc, ret) {
      ret.id = ret._id?.toString();
      delete ret._id;
      delete ret.__v;
      delete ret.passwordHash;
      return ret;
    },
  },
  toObject: { virtuals: true, versionKey: false },
};

/** File DTO safe to send to a browser — no internal path. */
export function publicFile(file) {
  if (!file || !file.path) return null;
  return {
    originalName: file.originalName || '',
    mime: file.mime || 'application/octet-stream',
    size: file.size || 0,
    uploadedAt: file.uploadedAt,
  };
}

export default fileSchema;
