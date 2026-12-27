import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import authRoutes from "../routes/authRoutes.js";
import User from "../models/User.js";
import { connectTestDatabase } from "./testDatabase.js";

const account = {
  name: "Test", email: "test@example.invalid", phone: "9876543210", licenceNumber: "TEST001",
  password: "original password",
  address: { houseNumber: "1", street: "Test", city: "Test", state: "Test", pinCode: "500001" },
};
const email = { identifier: " TEST@Example.invalid " };
const sms = { channel: "sms", identifier: account.phone };
const newPassword = "changed password";

async function setup(t) {
  Object.assign(process.env, {
    JWT_SECRET: "test-session-secret", RESEND_API_KEY: "test", OTP_EMAIL_FROM: "otp@example.invalid",
  });
  const app = express();
  app.use(express.json(), authRoutes);
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => server.close());
  const localFetch = globalThis.fetch;
  const messages = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    messages.push({ url, body: options.body });
    return Response.json({ id: "test" });
  });
  async function call(route, body, token) {
    const response = await localFetch(`http://127.0.0.1:${server.address().port}/${route}`, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", ...(token && { Authorization: "Bearer " + token }) },
      body: JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  }
  return { call, messages };
}

test("password routes validate input, configuration and authentication before delivery", async t => {
  const { call, messages } = await setup(t);
  process.env.OTP_EMAIL_FROM = "ecoDrive <sender@gmail.com>";
  assert.equal((await call("forgot-password", email)).status, 503);
  process.env.OTP_EMAIL_FROM = "onboarding@resend.dev";
  process.env.RESEND_API_KEY = "";
  assert.equal((await call("forgot-password", email)).status, 503);
  assert.equal((await call("forgot-password", { channel: "sms", identifier: "123" })).status, 400);
  assert.equal((await call("forgot-password", { ...email, identifier: { $ne: null } })).status, 400);
  assert.equal((await call("reset-password", { ...email, otp: "123456", newPassword: "short" })).status, 400);
  assert.equal((await call("change-password/otp", sms)).status, 401);
  assert.equal((await call("change-password", sms)).status, 401);
  assert.equal(messages.length, 0);
});

test("password OTP workflow", { skip: !process.env.ECO_TEST_MONGOD }, async t => {
  await connectTestDatabase(t);
  const { call, messages } = await setup(t);
  const registered = await call("register", account);
  assert.equal(registered.status, 201);
  const { token, user } = registered.data;
  const legacy = jwt.sign({ userId: user.id }, process.env.JWT_SECRET);
  const login = password => call("login", { emailOrPhoneOrLicence: account.email, password });
  const request = () => call("forgot-password", email);
  const reset = otp => call("reset-password", { ...email, otp, newPassword });
  const emailCode = () => JSON.parse(messages.at(-1).body).text.match(/\b\d{6}\b/)[0];

  await t.test("public responses hide registration and resend limits", async () => {
    const unknown = await call("forgot-password", { ...email, identifier: "unknown@example.invalid" });
    assert.equal(unknown.status, 202);
    assert.equal(messages.length, 0);
    assert.deepEqual(await request(), unknown);
    assert.deepEqual(await request(), unknown);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].url, "https://api.resend.com/emails");
    assert.deepEqual(JSON.parse(messages[0].body).to, [account.email]);
    assert.equal((await User.findById(user.id)).passwordOtp, undefined);
    const saved = await User.collection.findOne({ email: account.email });
    assert.equal(saved.passwordOtp.digest.length, 64);
    assert.ok(!Object.values(saved.passwordOtp).includes(emailCode()));
  });

  await t.test("only one concurrent reset succeeds and earlier sessions expire", async () => {
    const otp = emailCode();
    assert.equal((await call("reset-password", { ...sms, otp, newPassword })).status, 400);
    assert.equal((await call("change-password", { ...email, otp, newPassword }, token)).status, 400);
    const results = await Promise.all([reset(otp), reset(otp)]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 400]);
    assert.equal((await reset(otp)).status, 400);
    for (const old of [token, legacy]) assert.equal((await call("session", undefined, old)).status, 401);
    assert.equal((await login(account.password)).status, 401);
  });

  await t.test("signed-in email uses the account email and requires its own code", async () => {
    const current = (await login(newPassword)).data.token;
    assert.equal((await call("session", undefined, current)).status, 200);
    await User.updateOne({ _id: user.id }, { $unset: { otpRequests: 1 } });
    const body = { identifier: "other@example.invalid" };
    assert.equal((await call("change-password/otp", body, current)).status, 200);
    assert.equal((await call("change-password/otp", body, current)).status, 429);
    const message = messages.at(-1);
    assert.equal(message.url, "https://api.resend.com/emails");
    assert.deepEqual(JSON.parse(message.body).to, [account.email]);
    const change = { ...email, otp: emailCode(), newPassword: "next password" };
    assert.equal((await call("reset-password", change)).status, 400);
    assert.equal((await call("change-password", change, current)).status, 200);
    assert.equal((await call("session", undefined, current)).status, 401);
    assert.equal((await login(change.newPassword)).status, 200);
  });

  await t.test("expired codes, excessive guesses and excessive sends are rejected", async () => {
    const allowResend = () => User.updateOne({ _id: user.id }, { $set: { "otpRequests.$[].at": new Date(Date.now() - 65000) } });
    await allowResend();
    await request();
    await User.updateOne({ _id: user.id }, { $set: { "passwordOtp.expiresAt": new Date(0) } });
    assert.equal((await reset(emailCode())).status, 400);
    await allowResend();
    await request();
    const wrong = emailCode() === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) assert.equal((await reset(wrong)).status, 400);
    assert.equal((await reset(emailCode())).status, 400);
    await allowResend();
    await request();
    await allowResend();
    await request();
    assert.equal(messages.length, 6);
    const count = messages.length;
    await allowResend();
    await request();
    assert.equal(messages.length, count);
  });

  await t.test("email recovery and signed-in changes stay bound to the second account", async () => {
    const other = { ...account, phone: "8888888888", email: "other@example.invalid", licenceNumber: "TEST002" };
    const second = await call("register", other);
    const otherEmail = { identifier: other.email };
    await call("forgot-password", otherEmail);
    const otp = emailCode();
    assert.equal((await call("reset-password", { ...email, otp, newPassword })).status, 400);
    assert.equal((await call("reset-password", { ...otherEmail, otp, newPassword })).status, 200);
    assert.equal((await call("session", undefined, second.data.token)).status, 401);
    const current = await call("login", { emailOrPhoneOrLicence: other.phone, password: newPassword });
    const auth = current.data.token;
    await User.updateOne({ _id: current.data.user.id }, { $unset: { otpRequests: 1 } });
    assert.equal((await call("change-password/otp", email, auth)).status, 200);
    assert.deepEqual(JSON.parse(messages.at(-1).body).to, [other.email]);
    const change = { ...email, otp: emailCode(), newPassword: "other user's new password" };
    assert.equal((await call("change-password", change, auth)).status, 200);
    assert.equal((await login("next password")).status, 200);
    assert.equal((await call("login", { emailOrPhoneOrLicence: other.email, password: change.newPassword })).status, 200);
  });

  await t.test("a failed provider request invalidates its code", async () => {
    const current = await call("login", { emailOrPhoneOrLicence: "other@example.invalid", password: "other user's new password" });
    const auth = current.data.token;
    await User.updateOne({ _id: current.data.user.id }, { $unset: { otpRequests: 1 } });
    globalThis.fetch.mock.mockImplementationOnce(async () => Response.json({ message: "private details" }, { status: 403 }));
    const response = await call("change-password/otp", email, auth);
    assert.equal(response.status, 503);
    assert.doesNotMatch(response.data.message, /private details/);
    const saved = await User.collection.findOne({ email: "other@example.invalid" });
    assert.equal(saved.passwordOtp, undefined);
  });
});
