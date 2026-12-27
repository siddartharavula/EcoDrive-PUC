import { useEffect, useRef } from "react";
import { Link, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAlerts } from "./insights";
import { useSession } from "./useSession";
import { canOpen } from "./navigation";
import { primary, textLink } from "./ui";
import Navbar from "./components/navbar";
import Footer from "./components/footer";
import Chat from "./components/Chat";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Password from "./pages/Password";
import Insights from "./pages/Insights";
import Overdue from "./pages/Overdue";
import Track from "./pages/Track";
import Upload from "./pages/Upload";

function AccessGate({session}) {
  const {pathname} = useLocation();
  const path = pathname.toLowerCase().replace(/\/+$/, "");
  if (canOpen(path, null)) return <Outlet />;
  if (session.checking) return <main className="min-h-[70dvh] p-12 text-center" role="status">Checking your login…</main>;
  if (session.error) return (
    <main className="min-h-[70dvh] space-y-5 p-12 text-center">
      <p role="alert">We couldn’t check your login. Please try again.</p>
      <button className={primary} onClick={session.retry}>Try again</button>
    </main>
  );
  if (!session.user) return <Navigate to="/login" state={{next:path}} replace />;
  if (!canOpen(path, session.user.role)) return (
    <main className="min-h-[70dvh] space-y-5 p-12 text-center">
      <h1 className="text-2xl font-bold">Your account can’t open this page</h1>
      <Link className={textLink} to="/">Back home</Link>
    </main>
  );
  return <Outlet />;
}

export default function App() {
  const { pathname, hash } = useLocation();
  const session = useSession();
  const {user} = session;
  const dialog = useRef(null);
  const alerts = useAlerts(user?.id);
  const chatPage = pathname === "/insights/assistant";
  const login = ["/login", "/forgot-password", "/change-password"].includes(pathname);

  useEffect(() => {
    dialog.current?.close();
    if (hash === "#guide") document.getElementById("guide")?.scrollIntoView();
    else window.scrollTo({top: 0, behavior: "instant"});
  }, [pathname, hash]);

  function openChat() {
    if (chatPage) {
      window.scrollTo({top: 0});
      document.getElementById("question")?.focus();
    } else dialog.current?.showModal();
  }

  return (
    <div className="min-h-dvh bg-gray-900 text-white selection:bg-green-300 selection:text-gray-950 **:focus-visible:outline-green-300 [&_button:enabled]:cursor-pointer [&_select]:cursor-pointer **:motion-reduce:transition-none **:motion-reduce:animate-none">
      {!login && <Navbar user={user} alerts={alerts} openChat={openChat} />}
      <Routes key={user?.id || "guest"}>
        <Route path="/" element={<Home user={user} />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<Password />} />
        <Route element={<AccessGate session={session} />}>
          <Route path="/change-password" element={<Password session={session} />} />
          <Route path="/track" element={<Track />} />
          <Route path="/upload" element={<Upload />} />
          <Route path="/overdue" element={<Overdue />} />
          <Route path="/insights/:section" element={<Insights user={user} alerts={alerts} />} />
        </Route>
        <Route path="*" element={<main className="p-16 text-center">Page not found. <Link className="text-green-400" to="/">Back home</Link></main>} />
      </Routes>
      {!login && <Footer user={user} openChat={openChat} />}
      {!login && !chatPage && (
        <dialog ref={dialog} aria-label="Ask ecoDrive" key={"chat-" + (user?.id || "guest")}
          onClick={event => { if (event.target === event.currentTarget) dialog.current.close(); }}
          className="fixed inset-auto right-0 bottom-0 m-0 max-h-dvh w-full max-w-none overflow-hidden rounded-t-3xl border border-green-300/20 bg-gray-900 text-white shadow-2xl shadow-black/60 backdrop:bg-black/50 backdrop:backdrop-blur-xs sm:right-6 sm:bottom-6 sm:w-md sm:rounded-3xl">
          <Chat user={user} onClose={() => dialog.current.close()} />
        </dialog>
      )}
    </div>
  );
}
