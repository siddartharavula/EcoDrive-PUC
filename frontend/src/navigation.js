// Keep sign-in redirects, private pages and dashboard tabs in sync.
const access = {
  "/change-password": "signed-in",
  "/track": ["user", "admin"],
  "/upload": ["puc_updater", "admin"],
  "/overdue": ["police", "admin"],
  "/insights/report": "signed-in",
  "/insights/verify": "signed-in",
  "/insights/assistant": "signed-in",
  "/insights/history": ["user", "admin"],
  "/insights/inbox": ["user", "admin"],
  "/insights/audit": ["puc_updater", "admin"],
};

export function canOpen(path, role) {
  if (path === "/" || path === "/insights/centres" || path === "/forgot-password") return true;
  if (!role || !Object.hasOwn(access, path)) return false;
  return access[path] === "signed-in" || access[path].includes(role);
}

export function navigation(user) {
  const links = [{label: "Home", icon: "home", to: "/"}];
  if (user) {
    if (user.role === "puc_updater") links.push({label: "Upload", icon: "upload", to: "/upload"});
    else if (user.role === "police") links.push({label: "Overdue", icon: "clock", to: "/overdue"});
    else links.push({label: "My vehicles", icon: "car", to: "/track"});
    links.push({label: "Dashboard", icon: "dashboard", to: "/insights/report"});
  }
  links.push({label: "PUC centres", icon: "pin", to: "/insights/centres"});
  return links;
}

