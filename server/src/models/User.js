import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLE_VALUES, ROLES, USER_STATUS } from '../config/constants.js';
import { baseSchemaOptions, fileSchema } from './common.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLE_VALUES, required: true, index: true },
    status: {
      type: String,
      enum: Object.values(USER_STATUS),
      default: USER_STATUS.ACTIVE,
      index: true,
    },
    avatar: { type: fileSchema, default: null },
    phone: { type: String, trim: true, maxlength: 32, default: '' },
    lastLoginAt: { type: Date, default: null },
    suspendedReason: { type: String, default: '' },
    /** Bumped on password change / suspension to invalidate issued tokens. */
    tokenVersion: { type: Number, default: 0 },
  },
  baseSchemaOptions,
);

userSchema.index({ createdAt: -1 });

userSchema.methods.setPassword = async function setPassword(plain) {
  const salt = await bcrypt.genSalt(12);
  this.passwordHash = await bcrypt.hash(plain, salt);
  this.tokenVersion = (this.tokenVersion || 0) + 1;
};

userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.virtual('isAdmin').get(function isAdmin() {
  return this.role === ROLES.ADMIN;
});

userSchema.statics.safeCreate = async function safeCreate(data) {
  const user = new this(data);
  await user.setPassword(data.password);
  await user.save();
  return user;
};

export const User = mongoose.models.User || mongoose.model('User', userSchema);
export default User;
