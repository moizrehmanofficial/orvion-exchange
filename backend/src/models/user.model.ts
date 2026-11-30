import mongoose, { Schema, Document } from "mongoose";

export interface IUser extends Document {
  uid: string;
  fullName: string;
  username: string;
  email: string;
  password: string;
  phone?: string;
  fundingBalance: number;
  tradingBalance: number;
  pendingVolumeRemaining: number;

  basicVerificationStatus: "none" | "pending" | "approved" | "rejected";
  basicFullName?: string;
  basicAddress?: string;
  basicPhone?: string;
  basicCountry?: string;
  basicSubmittedAt?: Date;
  basicReviewedAt?: Date;
  basicRejectionReason?: string;

  advanceVerificationStatus: "none" | "pending" | "approved" | "rejected";
  cnicFrontUrl?: string;
  cnicBackUrl?: string;
  selfieUrl?: string;
  advanceSubmittedAt?: Date;
  advanceReviewedAt?: Date;
  advanceRejectionReason?: string;

  referralCode: string;
  referredBy?: mongoose.Types.ObjectId;
  firstDepositBonusGiven: boolean;
  role: "user" | "sub_admin" | "main_admin";
  isBanned: boolean;
  isEmailVerified: boolean;
  fundingPassword?: string;
  fundingPasswordSetAt?: Date;
  fundingPasswordFailedAttempts: number;
  fundingPasswordLockedUntil?: Date;
  withdrawalsLockedUntil?: Date;
  passwordChangedAt?: Date;
  isTwoFAEnabled: boolean;
  twoFASecret?: string;
  qualifyingReferralCount: number;
  level: number;
  avatarKey?: string;
  ownedAvatars: string[];
  createdAt: Date;
  updatedAt: Date;
}

const VERIFICATION_ENUM = ["none", "pending", "approved", "rejected"];

const userSchema = new Schema<IUser>(
  {
    uid: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true, select: false },
    phone: { type: String },
    fundingBalance: { type: Number, default: 0 },
    tradingBalance: { type: Number, default: 0 },
    pendingVolumeRemaining: { type: Number, default: 0 },

    basicVerificationStatus: { type: String, enum: VERIFICATION_ENUM, default: "none" },
    basicFullName: { type: String },
    basicAddress: { type: String },
    basicPhone: { type: String },
    basicCountry: { type: String },
    basicSubmittedAt: { type: Date },
    basicReviewedAt: { type: Date },
    basicRejectionReason: { type: String },

    advanceVerificationStatus: { type: String, enum: VERIFICATION_ENUM, default: "none" },
    cnicFrontUrl: { type: String },
    cnicBackUrl: { type: String },
    selfieUrl: { type: String },
    advanceSubmittedAt: { type: Date },
    advanceReviewedAt: { type: Date },
    advanceRejectionReason: { type: String },

    referralCode: { type: String, required: true, unique: true },
    referredBy: { type: Schema.Types.ObjectId, ref: "User" },
    firstDepositBonusGiven: { type: Boolean, default: false },
    role: { type: String, enum: ["user", "sub_admin", "main_admin"], default: "user" },
    isBanned: { type: Boolean, default: false },
    isEmailVerified: { type: Boolean, default: false },
    fundingPassword: { type: String, select: false },
    fundingPasswordSetAt: { type: Date },
    fundingPasswordFailedAttempts: { type: Number, default: 0 },
    fundingPasswordLockedUntil: { type: Date },
    withdrawalsLockedUntil: { type: Date },
    passwordChangedAt: { type: Date },
    isTwoFAEnabled: { type: Boolean, default: false },
    twoFASecret: { type: String, select: false },
    qualifyingReferralCount: { type: Number, default: 0 },
    level: { type: Number, default: 0 },
    avatarKey: { type: String },
    ownedAvatars: { type: [String], default: [] },
  },
  { timestamps: true }
);

userSchema.index({ referredBy: 1 });
userSchema.index({ role: 1 });
userSchema.index({ createdAt: -1 });
userSchema.index({ basicVerificationStatus: 1 });
userSchema.index({ advanceVerificationStatus: 1 });

userSchema.pre("validate", function () {
  if (!this.username) {
    const base = this.email
      ? this.email.split("@")[0].toLowerCase().replace(/[^a-z0-9]/g, "")
      : "user";
    const uniqueSuffix = this._id.toString().slice(-6);
    this.username = `${base}${uniqueSuffix}`;
  }

  if (!this.uid) {
    const hexTail = this._id.toString().slice(-8);
    const numeric = parseInt(hexTail, 16) % 100000000;
    this.uid = numeric.toString().padStart(8, "0");
  }
});

export const User = mongoose.model<IUser>("User", userSchema);