import { todayIST } from "./compliance.js";

const types = [
  { pattern: /\b(cars?|four wheelers?|4 wheelers?)\b/, type: "Four Wheeler", label: "car" },
  { pattern: /\b(bikes?|scooters?|motorcycles?|two wheelers?|2 wheelers?)\b/, type: "Two Wheeler", label: "two-wheeler" },
  { pattern: /\bheavy vehicles?\b/, type: "Heavy Vehicle", label: "heavy vehicle" },
];
const fuels = ["Petrol", "Diesel", "CNG", "Electric", "LPG", "Hybrid"];
const day = new Intl.DateTimeFormat("en-IN", {day:"numeric", month:"short", year:"numeric", timeZone:"UTC"});
const normalize = text => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const compact = text => normalize(text).replaceAll(" ", "");

function statusFilter(text) {
  if (/\b(missing|no puc|without puc|no certificate|without a certificate|without a puc|don t have a puc|do not have a puc)\b/.test(text)) return "missing";
  if (/\b(not expired|haven t expired|have not expired|still valid)\b/.test(text)) return "valid";
  if (/\b(expired|invalid|lapsed|not valid|need[s]? renewal)\b/.test(text)) return "expired";
  if (/\b(valid|active|up to date)\b/.test(text)) return "valid";
}

function getStatus(test, today) {
  if (!test) return "missing";
  return test.expiryDate < today ? "expired" : "valid";
}

function countSentence(n, label, status) {
  const suffix = {
    expired: " with an expired PUC",
    valid: " with a valid PUC",
    missing: " without a PUC on file",
  };
  return "You have " + n + " " + label + (n === 1 ? "" : "s") + (suffix[status] || "") + ".";
}

function describeExpiry(test, today, daysOnly) {
  if (!test) return "No PUC on file.";
  const days = Math.round((test.expiryDate - today) / 86400000);
  if (daysOnly) {
    if (days === 0) return "Expires today.";
    return Math.abs(days) + (Math.abs(days) === 1 ? " day" : " days") + (days < 0 ? " overdue." : " left.");
  }
  return (days < 0 ? "Expired on " : "Expires on ") + day.format(test.expiryDate) + ".";
}

// Only a small query description survives a turn. All values and counts are
// recomputed from the signed-in owner's data, never from a client-supplied total.
export function vehicleAnswer(question, vehicles, records, previous) {
  const text = normalize(question);
  const context = previous?.subject === "vehicles" ? previous : null;
  const numberOnly = /\b(just|only|simply)\b.*\b(number|count|total|digits?)\b|\b(number|count|total|digits?) only\b/.test(text)
    || /^(the )?(number|count|total)( please)?$/.test(text);
  const count = /\b(how many|how much|count|total|number of|no of|quantity)\b/.test(text);
  const days = /\b(days?|time)\b/.test(text) && /\b(expir\w*|left|remain\w*|until|renew\w*|due)\b/.test(text);
  const expiry = days || /\b(expiry|expiration|expires|expire|valid till|valid until|due date|when.*renew)\b/.test(text);
  const registration = /\b(registration|reg|vehicle|car|bike|plate) (no|numbers?)\b/.test(text);
  const certificate = /\b(certificate|puc) (no|numbers?)\b/.test(text);
  const list = /\b(which|list|show|names?)\b/.test(text);
  const follow = /\b(them|those|ones?|these|they|it|that|of the above|what about|how about)\b/.test(text)
    || /^(and )?(valid|expired|missing|how many|which|list|how many are (valid|expired))$/.test(text);
  const requested = types.find(entry => entry.pattern.test(text));
  const fuel = fuels.find(f => text.split(" ").includes(f.toLowerCase()));
  const breakdown = /\bvalid and expired\b|\bexpired and valid\b|\bbreakdown\b/.test(text);
  const status = breakdown ? null : statusFilter(text);
  const vehicleWord = /\b(vehicles?|automobiles?)\b/.test(text) || !!requested;
  const personal = /\b(my|mine|i|own|have|registered)\b/.test(text);
  const puc = /\b(pucs?|certificates?)\b/.test(text);
  const countTests = /\b(tests?|reports?|records?|certificates?|pucs?)\b/.test(text) && !status && !vehicleWord;
  const repeatsCount = numberOnly && !registration && !certificate && !vehicleWord && !puc && !status;
  if (repeatsCount && !context && !fuel) return {text:"Do you mean your vehicle count or a registration number?"};

  const usePrevious = context && !breakdown && !vehicleWord && (repeatsCount || follow || (status && !puc));
  const type = requested || (usePrevious && types.find(t => t.type === context.type));
  const fuelType = fuel || (usePrevious && fuels.find(f => f === context.fuel));
  const filter = status || (usePrevious && ["valid","expired","missing"].find(s => s === context.status));
  const isCount = !days && (count || repeatsCount || (numberOnly && !registration && !certificate) ||
    (usePrevious && status && !list && !expiry && !certificate && !registration));
  const shouldList = registration || (list && (vehicleWord || status || usePrevious || fuel));
  const hasSubject = vehicleWord || puc || fuel || status || usePrevious || registration || certificate || countTests;
  const asksStatus = /\bstatus\b/.test(text);
  if (!hasSubject && !expiry && !asksStatus && !breakdown) return null;
  if (/\b(compare|comparison|changes?|trend|history|co|hc|mean|rules?|regulations?|mandatory|penalty|cost|fees?|should|times|months?|years?)\b/.test(text)) return null;
  if (!isCount && !shouldList && !certificate && !expiry && !status && !asksStatus && !breakdown) return null;
  if (!personal && !usePrevious && !isCount && !shouldList && !certificate && !status && !days && !asksStatus && !breakdown && !/\d/.test(text)) return null;

  const today = todayIST();
  const tests = new Map();
  // The API supplies reports newest first, using the same ordering as the dashboard.
  for (const record of records) {
    const id = String(record.vehicle);
    if (!tests.has(id)) tests.set(id, []);
    tests.get(id).push(record);
  }
  let scope = vehicles;
  const named = vehicles.filter(v => compact(question).includes(compact(v.registrationNumber)));
  if (named.length) scope = named;
  else if (/\b[a-z]{2}\s*\d{1,2}\s*[a-z]{1,3}\s*\d{4}\b/.test(text)) {
    return {text:"I couldn’t find that registration in your account."};
  } else {
    const models = vehicles.filter(v => [v.manufacturer,v.model].some(value =>
      value && value.length >= 3 && (" " + text + " ").includes(" " + normalize(value) + " ")));
    if (models.length) scope = models;
    else if (usePrevious && Array.isArray(context.selection)) {
      scope = vehicles.filter(v => context.selection.includes(v.registrationNumber));
    }
  }
  const next = {subject:"vehicles"};
  if (type) next.type = type.type;
  if (fuelType) next.fuel = fuelType;
  if (filter) next.status = filter;
  if (scope !== vehicles) next.selection = scope.map(v => v.registrationNumber);

  const matches = scope.filter(v => (!type || v.vehicleType === type.type) && (!fuelType || v.fuelType === fuelType))
    .map(v => ({vehicle:v, reports:tests.get(String(v._id)) || []}))
    .filter(({reports}) => !filter || getStatus(reports[0],today) === filter);
  const respond = text => ({text,context:next});

  if (breakdown) {
    const totals = {valid:0, expired:0, missing:0};
    for (const {reports} of matches) totals[getStatus(reports[0], today)]++;
    return respond(totals.valid + " valid, " + totals.expired + " expired, " + totals.missing + " without a PUC on file.");
  }
  if (isCount) {
    const allTests = countTests || (repeatsCount && context?.tests === true);
    if (allTests) next.tests = true;
    const n = allTests ? matches.reduce((sum,v) => sum + v.reports.length,0) : matches.length;
    const label = allTests ? "PUC report" : [fuelType, type?.label || "vehicle"].filter(Boolean).join(" ");
    return respond(numberOnly ? String(n) : countSentence(n,label,filter));
  }
  if (!matches.length) return respond(vehicles.length ? "No vehicles match that request." : "You have no registered vehicles.");
  const lines = matches.map(({vehicle:v, reports:[latest]}) => {
    if (registration) return v.registrationNumber;
    if (certificate) return v.registrationNumber + " — " + (latest?.certificateNumber || "No PUC on file.");
    if (expiry && !shouldList) return v.registrationNumber + " — " + describeExpiry(latest,today,days);
    if (shouldList) return v.registrationNumber + " — " + [v.manufacturer,v.model].filter(Boolean).join(" ");
    const state = {valid:"Valid",expired:"Expired",missing:"No PUC on file"}[getStatus(latest,today)];
    return v.registrationNumber + " — " + state;
  });
  return respond(lines.join("\n"));
}
