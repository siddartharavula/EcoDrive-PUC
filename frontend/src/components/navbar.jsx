import Brand from "./Brand";
import { endSession } from "../useSession";
import { navigation } from "../navigation";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Icon from "./Icon";
import Logo from "../assets/logo.png";
import { container, primary } from "../ui";

export default function Navbar({user, alerts, openChat}) {
  const {pathname} = useLocation();
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const links = navigation(user);
  const count = alerts.unread?.length || 0;
  const owner = ["user","admin"].includes(user?.role);
  const isActive = to => to === "/insights/report"
    ? ["/insights/report", "/insights/verify", "/insights/audit", "/insights/history"].includes(pathname)
    : pathname === to;

  function logout() {
    setExpanded(false);
    endSession(localStorage.getItem("ecodriveToken"));
    navigate("/login", {replace:true});
  }

  return <>
    <header className="sticky top-0 z-40 border-b border-white/10 bg-gray-950/90 backdrop-blur-xl">
      <div className={container + " flex h-16 items-center gap-3 lg:h-18"}>
        <Link to="/" className="flex items-center gap-2 text-xl font-bold tracking-tight text-green-400 sm:text-2xl">
          <img src={Logo} alt="" className="size-8 object-contain mix-blend-screen sm:size-10" />
          <Brand />
        </Link>
        <nav aria-label="Main" className="ml-5 hidden h-full items-center gap-4 lg:flex xl:ml-10 xl:gap-7">
          {links.map(({to,label,icon}) =>
            <Link key={to} to={to} aria-current={isActive(to) ? "page" : undefined}
              className="flex h-full items-center gap-2 whitespace-nowrap border-b-2 border-transparent pt-0.5 text-sm font-medium text-slate-300 transition hover:text-white aria-[current=page]:border-green-400 aria-[current=page]:text-green-300">
              <Icon name={icon} className="hidden size-4 xl:block" />{label}
            </Link>
          )}
          {user?.role === "admin" && <Link className="text-sm font-medium text-slate-300 hover:text-white" to="/upload">Upload</Link>}
          {user?.role === "admin" && <Link className="text-sm font-medium text-slate-300 hover:text-white" to="/overdue">Overdue</Link>}
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-4">
          {pathname !== "/insights/assistant" && (
            <button onClick={openChat} aria-haspopup="dialog"
              className="hidden min-h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-green-300/25 px-3 text-sm text-slate-200 transition hover:border-green-300/60 hover:bg-green-300/5 lg:flex">
              <Icon name="chat" className="size-5 text-green-400" />
              <span>Ask <Brand /></span>
            </button>
          )}
          {owner && <Link to="/insights/inbox" aria-label={`Notifications, ${count} unread`}
            className="relative rounded-full p-2.5 text-slate-200 hover:bg-white/10 hover:text-green-300">
            <Icon name="bell" className="size-5.5" />
            {count > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-green-400 px-1 text-center text-xs font-bold text-gray-950">{count}</span>}
          </Link>}
          {!user ? <Link to="/login" className={primary}>Log in <Icon name="arrow" className="size-4"/></Link> :
            <div className="relative" onKeyDown={e => {if (e.key === "Escape") setExpanded(false);}}
              onBlur={e => {if (!e.currentTarget.contains(e.relatedTarget)) setExpanded(false);}}>
              <button aria-label="Account menu" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
                className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 p-1 pr-3 text-sm hover:border-green-400/60">
                <span className="grid size-8 place-items-center rounded-full bg-green-400/20 font-semibold text-green-300">{user.name?.[0]?.toUpperCase()}</span>
                <span className="hidden max-w-24 truncate xl:block">{user.name}</span>
                <span aria-hidden="true">⌄</span>
              </button>
              {expanded && <div onClick={() => setExpanded(false)}
                className="absolute right-0 mt-3 grid w-60 gap-1 rounded-2xl border border-white/15 bg-gray-900 p-3 text-sm shadow-xl">
                <strong className="truncate px-2">{user.name}</strong>
                <span className="mb-2 truncate px-2 text-slate-400">{user.email}</span>
                {user.role === "admin" && <>
                  <Link className="rounded-lg p-3 hover:bg-white/5" to="/upload">Upload certificate</Link>
                  <Link className="rounded-lg p-3 hover:bg-white/5" to="/overdue">Overdue vehicles</Link>
                </>}
                <Link className="rounded-lg p-3 hover:bg-white/5" to="/insights/verify">Check a certificate</Link>
                <Link className="rounded-lg p-3 hover:bg-white/5" to="/change-password">Change password</Link>
                <button onClick={logout} className="rounded-lg p-3 text-left text-rose-300 hover:bg-white/5">Log out</button>
              </div>}
            </div>}
        </div>
      </div>
    </header>
    <nav aria-label="Mobile" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-white/10 bg-gray-950/95 px-1 pb-[env(safe-area-inset-bottom)] text-[11px] font-semibold text-slate-300 backdrop-blur-lg sm:text-sm lg:hidden">
      {links.map(({to,label,icon}) =>
        <Link key={to} to={to} aria-current={isActive(to) ? "page" : undefined}
          className="flex min-h-16 flex-1 flex-col items-center justify-center gap-1 aria-[current=page]:text-green-300">
          <Icon name={icon} />{icon === "pin" ? "Centres" : icon === "car" ? "Vehicles" : label}
        </Link>
      )}
      <button onClick={openChat} className="flex flex-1 flex-col items-center justify-center gap-1 text-green-300">
        <Icon name="chat" />Chat
      </button>
    </nav>
  </>;
}
