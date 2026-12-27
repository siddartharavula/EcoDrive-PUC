import { useEffect, useState, useSyncExternalStore } from "react";

const getToken = () => localStorage.getItem("ecodriveToken");

function subscribe(sync) {
  window.addEventListener("storage", sync);
  window.addEventListener("ecodrive-auth-change", sync);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener("ecodrive-auth-change", sync);
  };
}

export function endSession(token) {
  if (token !== getToken()) return;
  localStorage.removeItem("ecodriveToken");
  localStorage.removeItem("ecodriveUser");
  window.dispatchEvent(new Event("ecodrive-auth-change"));
}

export function useSession() {
  const token = useSyncExternalStore(subscribe, getToken);
  const [session, setSession] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token) {
      setSession(null);
      return;
    }
    const controller = new AbortController();
    let timer;

    async function verify() {
      try {
        const response = await fetch("/api/auth/session", {
          headers: { Authorization: "Bearer " + token },
          signal: controller.signal,
        });
        if (response.status === 401) return endSession(token);
        if (!response.ok) throw new Error("Session check unavailable");
        const {user, expiresAt} = await response.json();
        if (controller.signal.aborted) return;
        if (!user?.id || !user.role || (expiresAt && expiresAt <= Date.now())) return endSession(token);
        if (expiresAt) timer = setTimeout(() => endSession(token), expiresAt - Date.now());
        setSession({token, user, attempt});
      } catch {
        if (!controller.signal.aborted) setSession({token, error:true, attempt});
      }
    }
    verify();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [token, attempt]);

  if (!token) return {user:null};
  if (session?.token !== token || session.attempt !== attempt) return {checking:true};
  if (session.error) return {error:true, retry:() => setAttempt(n => n+1)};
  return {user:session.user, token};
}
