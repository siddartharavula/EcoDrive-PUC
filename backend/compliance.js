const DAY = 86400000;
export const todayIST = (now = Date.now()) => new Date(Math.floor((now + 19800000) / DAY) * DAY);
export const newest = {testDate: -1, createdAt: -1, _id: -1};

export function alerts(records, today = todayIST()) {
  const seen = new Set();
  const messages = [];
  for (const record of records) {
    if (!record.vehicle) continue;
    const {registrationNumber, _id} = record.vehicle;
    const days = Math.round((record.expiryDate - today) / DAY);
    const add = (kind, message) => messages.push({
      id: record._id + ":" + kind, registrationNumber, message,
      certificateNumber: record.certificateNumber, kind
    });
    if (!seen.has(String(_id))) {
      seen.add(String(_id));
      if (days < 0) add("expired", "Renew your PUC. It expired on " + record.expiryDate.toISOString().slice(0,10) + ".");
      else if (days <= 30) {
        const stage = [0,1,7,14,30].find(limit => days <= limit);
        add("due" + stage, days ? "Renewal due in " + days + (days === 1 ? " day." : " days.") : "Your PUC expires today.");
      }
    }
    if ((record.updatedAt || record.createdAt) >= new Date(today.getTime() - 30 * DAY)) {
      add("result" + Number(record.updatedAt || record.createdAt),
        "Test report available · CO " + record.co + "% · HC " + record.hc + " ppm");
    }
  }
  return messages.sort((a,b) => Number(a.kind.startsWith("result")) - Number(b.kind.startsWith("result")));
}

export function summary(groups) {
  const totals = { valid: 0, expired: 0, missing: 0, total: 0, types: [] };
  for (const {_id, count} of groups) {
    totals[_id.status] += count;
    totals.total += count;
    let row = totals.types.find(t => t.name === _id.type);
    if (!row) {
      row = {name: _id.type, valid: 0, expired: 0, missing: 0};
      totals.types.push(row);
    }
    row[_id.status] += count;
  }
  return totals;
}
