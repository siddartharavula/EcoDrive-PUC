import { useEffect, useState } from "react";
import { endSession } from "./useSession";

export async function api(path, body, method = body ? "POST" : "GET", signal) {
  const token = localStorage.getItem("ecodriveToken");
  const response = await fetch(path === "/puc" ? "/api/puc" : "/api/insights" + path, {
    method, signal, headers: { "Content-Type":"application/json", ...(token && {Authorization:"Bearer " + token}) },
    body: body && JSON.stringify(body)
  });
  if (response.status === 401 && token) endSession(token);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.message || "Service unavailable. Please try again.");
  return data;
}

export function useData(path) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    api(path, null, "GET", controller.signal)
      .then(data => setState({data,path,revision}))
      .catch(e => { if (!controller.signal.aborted) setState({error:e.message,path,revision}); });
    return () => controller.abort();
  }, [path, revision]);
  return {...(state.path === path && state.revision === revision ? state : {}), reload: () => setRevision(n => n+1)};
}

export const date = value => value ? new Date(value).toLocaleDateString("en-IN", {timeZone:"UTC", day:"numeric",month:"short",year:"numeric"}) : "Unknown";

export function useAlerts(id) {
  const [state, setState] = useState({});
  const key = "eco-alerts-" + id;
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    let loading = false;
    async function refresh() {
      if (loading) return;
      loading = true;
      try {
        const items = await api("/alerts", null, "GET", controller.signal);
        if (controller.signal.aborted) return;
        const unread = items.filter(item => !localStorage.getItem(key + item.id));
        setState({id,items,unread});
        const pending = unread.filter(item => !localStorage.getItem(key + "sent" + item.id));
        if (pending.length && localStorage.getItem(key) && window.Notification?.permission === "granted") {
          try {
            new Notification("ecoDrive · PUC updates", {body:pending[0].registrationNumber + " · " + pending[0].message, tag:key});
            pending.forEach(item => localStorage.setItem(key + "sent" + item.id,"1"));
          } catch { setState(prev => ({...prev,warning:"Browser alerts unavailable here. Use the inbox."})); }
        }
      } catch(e) {
        if (!controller.signal.aborted) setState({id,error:e.message});
      } finally { loading = false; }
    }
    refresh();
    const timer = setInterval(refresh,60000);
    window.addEventListener("eco-refresh",refresh);
    window.addEventListener("focus",refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("focus",refresh);
      window.removeEventListener("eco-refresh",refresh);
    };
  },[id,key]);
  return {...(state.id === id && state),key};
}
