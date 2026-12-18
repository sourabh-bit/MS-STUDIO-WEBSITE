import mongoose, { Schema } from "mongoose";

import { classModel, type ClassVariant } from "../db/class-databases.js";

import type { PaymentLifecycleStatus, PaymentLogStage } from "../types/payment.js";

const PAYMENT_LOG_STAGES = [
  "INITIATE_REQUEST",
  "INITIATE_RESPONSE",
  "REUSED_TRANSACTION",
  "NEW_TRANSACTION_CREATED",
  "TRANSACTION_EXPIRED",
  "RETURN_RECEIVED",
  "RETURN_VERIFIED",
  "RETURN_HASH_MISMATCH",
  "ADVICE_RECEIVED",
  "ADVICE_VERIFIED",
  "ADVICE_HASH_MISMATCH",
  "RECONCILE_CHECK",
  "STATUS_API_VERIFICATION_STARTED",
  "STATUS_API_VERIFIED_SUCCESS",
  "STATUS_API_VERIFIED_FAILED",
  "STATUS_REQUEST",
  "STATUS_RESPONSE",
  "APPLY_STATUS_NOOP",
  "STATUS_HASH_MISMATCH_TRUSTED",
  "REFUND_REQUEST",
  "REFUND_RESPONSE",
  "REFUND_FAILED",
  "REDIRECT",
] satisfies PaymentLogStage[];

const paymentLogSchema = new Schema(
  {
    stage: {
      type: String,
      enum: PAYMENT_LOG_STAGES,
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    payload: {
      type: Schema.Types.Mixed,
      default: null,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

const paymentSchema = new Schema(
  {
    merchantTxnNo: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    txnID: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    mobile: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    courseName: {
      type: String,
      required: true,
      trim: true,
    },
    variant: {
      type: String,
      enum: ["online", "offline"],
      required: true,
    },
    feeLabel: {
      type: String,
      default: "",
    },
    summaryLabel: {
      type: String,
      default: "",
    },
    // Set once the post-payment invoice has actually been generated and
    // emailed — checked before issuing another one so a reconcile sweep
    // re-touching an already-SUCCESS payment can never double-send.
    invoiceNo: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },
    invoiceSentAt: {
      type: Date,
      default: null,
    },
    // The invoice PDF's copy in the Google Drive invoice folder (see
    // lib/drive.ts). Empty until uploaded — the Drive retry job picks up
    // any invoice still without one.
    invoiceDriveFileId: {
      type: String,
      default: "",
      trim: true,
    },
    // Distinguishes the one-shot masterclass advance from a partial payment
    // against the second-installment balance. Documents created before this
    // field existed have no value at all (not even null) — see the
    // paymentType backfill migration run at server startup.
    paymentType: {
      type: String,
      enum: ["ADVANCE", "SECOND_INSTALLMENT"],
      default: "ADVANCE",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: [
        "CREATED",
        "INITIATED",
        "PENDING",
        "SUCCESS",
        "FAILED",
        "CANCELLED",
        "EXPIRED",
        "HASH_MISMATCH",
        "ERROR",
        "REFUNDED",
      ] satisfies PaymentLifecycleStatus[],
      default: "CREATED",
      index: true,
    },
    redirectURI: {
      type: String,
      default: "",
    },
    tranCtx: {
      type: String,
      default: "",
    },
    transactionExpiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    gatewayRequest: {
      type: Schema.Types.Mixed,
      default: null,
    },
    gatewayResponse: {
      type: Schema.Types.Mixed,
      default: null,
    },
    transactionLogs: {
      type: [paymentLogSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

paymentSchema.index({ email: 1, mobile: 1, amount: 1, createdAt: -1 });
paymentSchema.index({ paymentStatus: 1, createdAt: 1 });
paymentSchema.index({ mobile: 1, courseName: 1, variant: 1, paymentType: 1, paymentStatus: 1 });

export type PaymentDocument = mongoose.HydratedDocument<
  mongoose.InferSchemaType<typeof paymentSchema>
>;

export const Payment =
  mongoose.models.Payment || mongoose.model("Payment", paymentSchema, "payments");

// The payments of one class's database — see db/class-databases.ts.
// `Payment` above is the offline class's, kept for the maintenance scripts.
export const paymentModelFor = (variant: ClassVariant) =>
  classModel(variant, "Payment", paymentSchema, "payments");
