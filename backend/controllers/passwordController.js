import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User, { hashPassword } from "../models/User.js";
import { deliveryConfigured, sendPasswordOtp } from "../passwordDelivery.js";

const minute = 60_000;
const lifetime = 10;
const accepted = {
  success: true,
  message: "If this contact is registered, you’ll receive a code shortly.",
};
const fail = (res, status, message) => res.status(status).json({ success: false, message });
const unavailable = res => fail(res, 503, "Couldn’t send an email code. Please try again later.");
const invalid = res => fail(res, 400, "Invalid or expired code. Check the latest code or request a new one.");

// Only the protected routes populate req.user. Ignore client-supplied destinations there.
function passwordTarget(req) {
  const { channel = "email", identifier } = req.body ?? {};
  if (channel !== "email") return null;
  const contact = req.user ? req.user.email : identifier;
  if (typeof contact !== "string") return null;
  const destination = contact.trim().toLowerCase();
  if (destination.length > 254 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(destination)) return null;
  const filter = { email: destination };
  if (req.user) filter._id = req.user._id;
  return { channel, destination, filter, scope: (req.user ? "change:" : "reset:") + channel };
}

function digestCode(id, target, otp) {
  return createHmac("sha256", process.env.JWT_SECRET)
    .update(JSON.stringify(["password-otp", id, target.scope, target.destination, otp]))
    .digest();
}

export async function requestPasswordOtp(req, res) {
  res.set("Cache-Control", "no-store");
  const target = passwordTarget(req);
  if (!target) return fail(res, 400, "Enter a valid email address.");
  const { channel, destination, filter, scope } = target;
  if (!deliveryConfigured() || !process.env.JWT_SECRET) {
    console.error("Password email unavailable. Check RESEND_API_KEY, OTP_EMAIL_FROM (verified sender) and JWT_SECRET.");
    return unavailable(res);
  }

  try {
    const now = Date.now();
    const otp = String(randomInt(1_000_000)).padStart(6, "0");
    const id = new mongoose.Types.ObjectId();
    const passwordOtp = {
      _id: id, scope, digest: digestCode(id, target, otp).toString("hex"),
      expiresAt: new Date(now + lifetime * minute), attempts: 0,
    };
    // Reserve the send atomically across instances. Keep only the five most recent sends.
    const user = await User.findOneAndUpdate({
      ...filter,
      otpRequests: { $not: { $elemMatch: { channel, at: { $gt: new Date(now - minute) } } } },
      "otpRequests.4.at": { $not: { $gt: new Date(now - 15 * minute) } },
    }, {
      $set: { passwordOtp },
      $push: { otpRequests: { $each: [{ channel, at: new Date(now) }], $position: 0, $slice: 5 } },
    }).select("_id");

    // Keep public responses independent of registration, throttling and provider latency.
    if (!req.user) res.status(202).json(accepted);
    if (!user) {
      if (req.user) return fail(res, 429, "Too many requests. Wait before requesting another code.");
      return;
    }
    try {
      await sendPasswordOtp(destination, otp, lifetime);
    } catch {
      console.error(`Password code delivery failed (${channel}).`);
      await User.updateOne({ _id: user._id, "passwordOtp._id": id }, { $unset: { passwordOtp: 1 } });
      if (req.user) return unavailable(res);
      return;
    }
    if (req.user) res.json({ success: true, message: "Code sent to your registered email." });
  } catch {
    console.error("Password code request failed.");
    if (!res.headersSent) return unavailable(res);
  }
}

export async function setPassword(req, res) {
  res.set("Cache-Control", "no-store");
  const target = passwordTarget(req);
  const { otp, newPassword } = req.body ?? {};
  if (!target || typeof otp !== "string" || !/^\d{6}$/.test(otp)) return invalid(res);
  if (typeof newPassword !== "string" || newPassword.length < 8 || bcrypt.truncates(newPassword)) {
    return fail(res, 400, "Use at least 8 characters and at most 72 bytes for your password.");
  }

  try {
    // Count each guess before checking it, including simultaneous submissions.
    const user = await User.findOneAndUpdate({
      ...target.filter,
      "passwordOtp.scope": target.scope,
      "passwordOtp.expiresAt": { $gt: new Date() },
      "passwordOtp.attempts": { $lt: 5 },
    }, { $inc: { "passwordOtp.attempts": 1 } }).select("_id +passwordOtp");
    if (!user) return invalid(res);
    const { _id, digest } = user.passwordOtp;
    if (!timingSafeEqual(digestCode(_id, target, otp), Buffer.from(digest, "hex"))) return invalid(res);

    // A resend or another successful submission during hashing invalidates this write.
    const password = await hashPassword(newPassword);
    const result = await User.updateOne({
      ...target.filter, _id: user._id, "passwordOtp._id": _id, "passwordOtp.expiresAt": { $gt: new Date() },
    }, {
      $set: { password }, $unset: { passwordOtp: 1 }, $inc: { sessionVersion: 1 },
    });
    if (!result.modifiedCount) return invalid(res);
    return res.json({ success: true, message: "Password updated. Log in with your new password." });
  } catch {
    return fail(res, 500, "Couldn’t update your password. Try again later.");
  }
}
