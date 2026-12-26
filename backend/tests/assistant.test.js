import test from "node:test";
import assert from "node:assert/strict";
import { answer } from "../assistant.js";
import { todayIST } from "../compliance.js";

const vehicles = [
  { _id: 1, registrationNumber: "TS00AB0011", vehicleType: "Two Wheeler", manufacturer:"Hero", model:"Activa 6G", fuelType:"Petrol" },
  { _id: 2, registrationNumber: "TS00AB0022", vehicleType: "Four Wheeler", manufacturer:"Kia", model:"Seltos", fuelType:"Diesel" },
  { _id: 3, registrationNumber: "TS00AB0033", vehicleType: "Two Wheeler", manufacturer:"Hero", model:"Activa 5G", fuelType:"Petrol" },
];
const report = (vehicle, days) => ({
  vehicle, certificateNumber:"CERT-" + vehicle, testDate:new Date(+todayIST()-90*86400000),
  expiryDate:new Date(+todayIST()+days*86400000), co:10, hc:25,
});
const records = [report(1,0),report(2,-1),report(3,-10),report(1,-30)];
const ask = (question, previous) => answer(question,vehicles,records,null,previous?.context);

test("counts include every vehicle, without certificate details or duplicate sources", async () => {
  const first = await ask("how many vehicles do i have");
  assert.equal(first.text,"You have 3 vehicles.");
  assert.equal(first.sources,undefined);
  const next = await ask("just give me the number",first);
  assert.equal(next.text,"3");
  assert.equal(next.mode,undefined);
  assert.equal(next.sources,undefined);
  assert.equal((await ask("How many vehicles do I own? Number only.")).text,"3");
  assert.equal((await answer("my vehicle count",[],[])).text,"You have 0 vehicles.");
  assert.equal((await answer("total vehicles",vehicles.slice(0,1),[])).text,"You have 1 vehicle.");
  const many = Array.from({length:9},(_,i)=>({...vehicles[0],_id:i,registrationNumber:"TS01CD000"+i}));
  assert.equal((await answer("Number of vehicles?",many,[])).text,"You have 9 vehicles.");
});

test("follow-ups preserve the selected set and use only the latest test", async () => {
  const start = await ask("How many vehicles do I have?");
  const expired = await ask("How many of them are expired?",start);
  assert.equal(expired.text,"You have 2 vehicles with an expired PUC.");
  const number = await ask("Only the number please",expired);
  assert.equal(number.text,"2");
  const which = await ask("Which ones?", number);
  assert.equal(which.text,"TS00AB0022 — Kia Seltos\nTS00AB0033 — Hero Activa 5G");
  assert.equal((await ask("How many are valid?",which)).text,"You have 1 vehicle with a valid PUC.");
  assert.equal((await ask("How many have not expired?")).text,"You have 1 vehicle with a valid PUC.");
  assert.equal((await ask("How many cars do I have?",expired)).text,"You have 1 car.");
  assert.equal((await ask("How many bikes?")).text,"You have 2 two-wheelers.");
  assert.equal((await ask("How many PUC reports do I have?")).text,"You have 4 PUC reports.");
  assert.equal((await answer("How many have no PUC?",vehicles,records.slice(0,1))).text,"You have 2 vehicles without a PUC on file.");
});

test("numbers, registration identifiers and expiry dates are different requests",async () => {
  assert.equal((await ask("Just my car number")).text,"TS00AB0022");
  assert.equal((await ask("What is my Kia's PUC number?")).text,"TS00AB0022 — CERT-2");
  assert.equal((await ask("How many days left for TS 00 AB 0011?")).text,"TS00AB0011 — Expires today.");
  assert.doesNotMatch((await ask("When does my PUC expire?")).text,/CERT|ppm|CO /);
  assert.equal((await ask("How many vehicles?")).context.subject,"vehicles");
  assert.match((await ask("just give me the number")).text,/Do you mean/);
});

test("guidance stays separate from personal reports", async t => {
  t.mock.method(globalThis,"fetch",async () => ({ok:false}));
  const renewal = await ask("How do I renew my PUC?");
  assert.match(renewal.text,/Arrange a new test/);
  assert.doesNotMatch(renewal.text,/TS00|CERT/);
  assert.match((await ask("What do CO and HC mean?")).text,/carbon monoxide/);
});
