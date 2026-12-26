import Brand from "../components/Brand";
import { canOpen } from "../navigation";
import { useState } from "react";
import { Link, NavLink, useParams } from "react-router-dom";
import { date, useData } from "../insights";
import { container, description, eyebrow, heading, panel, primary, row, secondary, textLink, title, field } from "../ui";
import Centres from "./Centres";
import Chat from "../components/Chat";
import Icon from "../components/Icon";
import { Audit, Verify } from "./Records";

const categories = [
  ["valid", "Valid", "text-green-400"],
  ["expired", "Expired", "text-rose-400"],
  ["missing", "No record", "text-slate-400"],
];

function Chart({values, ring = false}) {
  const total = values.reduce((sum, value) => sum + value, 0);
  // Each segment starts where the preceding ones ended, on a 0–100 scale.
  function percent(value) { return total ? value * 100 / total : 0; }
  const segments = values.map((value, i) => ({
    start: percent(values.slice(0, i).reduce((sum, n) => sum + n, 0)),
    length: percent(value),
    color: categories[i][2],
  }));

  if (!ring) return (
    <svg viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true" className="h-2.5 w-full rounded-full bg-slate-700">
      {segments.map(({start,length,color}) =>
        <rect key={color} className={color + " fill-current"} x={start} width={length} height="1" />)}
    </svg>
  );
  return (
    <div className="relative size-44 shrink-0 lg:size-52">
      <svg viewBox="0 0 100 100" aria-hidden="true" className="size-full -rotate-90 fill-none stroke-8">
        <circle cx="50" cy="50" r="45" className="stroke-slate-700"/>
        {segments.map(({start,length,color}) =>
          <circle key={color} className={color + " stroke-current"} cx="50" cy="50" r="45"
            pathLength="100" strokeDasharray={length + " 100"} strokeDashoffset={-start}/>)}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center text-sm text-slate-300">
        <strong className="text-4xl font-bold tracking-tight text-white">{total ? Math.round(segments[0].length)+"%" : "—"}</strong>
        Valid PUC
      </div>
    </div>
  );
}

function Report({alerts,user}) {
  const {data,error,reload} = useData("/report");
  if (!data) return <p>{error || "Loading report…"} {error && <button className={secondary} onClick={reload}>Retry</button>}</p>;
  const {total,types,personal} = data;
  return <div className="grid gap-5 xl:grid-cols-[1.1fr_1fr]">
    <div className={panel + " flex flex-col items-center gap-6 md:flex-row 2xl:gap-10"}>
      <Chart values={categories.map(([key]) => data[key])} ring />
      <div>
        <p className="text-sm font-semibold text-green-300">{personal ? "Your vehicles" : "All registrations"}</p>
        <h2 className={heading}>{total} registered vehicle{total!==1 && "s"}</h2>
        <p className={description}>Each vehicle counts once, using its latest test. Certificates are valid through the expiry date.</p>
        <div className="mt-6 flex gap-6 sm:gap-10">
          {categories.map(([key,label,color]) =>
            <div key={key} className="text-sm text-slate-300"><strong className={color + " mb-1 block text-3xl"}>{data[key]}</strong>{label}</div>)}
        </div>
      </div>
    </div>
    <section className={panel}>
      <h2 className={heading}>Certificate status by vehicle type</h2>
      {types.map(t => <div key={t.name} className="mt-6">
        <b>{t.name}</b><p className="my-2 text-sm text-slate-300">{t.valid} valid · {t.expired} expired · {t.missing} missing</p>
        <Chart values={categories.map(([key]) => t[key])}/>
      </div>)}
      {!total && <p className={description}>No registered vehicles yet. {personal && <Link className={textLink} to="/track">Add a vehicle →</Link>}</p>}
    </section>
    {["user","admin"].includes(user.role) && !!alerts.items?.length && (
      <section className="mt-2 xl:col-span-2">
        <div className={row + " mb-3 justify-between"}>
          <h2 className={heading}>PUC updates</h2>
          <Link to="/insights/inbox" className={textLink}>All notifications <Icon name="arrow" className="size-4"/></Link>
        </div>
        <div className="divide-y divide-white/10 border-y border-white/10">
          {alerts.items.slice(0,3).map(item => {
            const result = item.kind.startsWith("result");
            return (
              <Link key={item.id} to={result ? "/insights/history" : "/insights/centres"}
                className="grid items-center gap-2 py-4 text-sm transition hover:bg-white/5 sm:grid-cols-[12rem_1fr_auto]">
                <span className="font-semibold tracking-wide">{item.registrationNumber}</span>
                <span className="text-slate-300">{item.message}</span>
                <span className="font-medium text-green-300">{result ? "Test history" : "Find a centre"} →</span>
              </Link>
            );
          })}
        </div>
      </section>
    )}
  </div>;
}

function History() {
  const {data,error,reload} = useData("/puc");
  const [vehicle,setVehicle] = useState("");
  if (!data) return <p>{error || "Loading tests…"} {error && <button className={secondary} onClick={reload}>Retry</button>}</p>;
  const options = new Map(data.certificates.map(c => [c.vehicle?._id || "removed",c.vehicle?.registrationNumber || "Removed vehicles"]));
  const selected = vehicle || options.keys().next().value;
  const tests = data.certificates.filter(c => (c.vehicle?._id || "removed")===selected);
  if (!tests.length) return <div className={panel}>No PUC reports yet. <Link className={textLink} to="/track">Manage vehicles →</Link></div>;
  return <>
    <div className={row}>
      <select className={field + " sm:max-w-xs"} aria-label="Vehicle" value={selected} onChange={e => setVehicle(e.target.value)}>
        {[...options].map(([id,name]) => <option value={id} key={id}>{name}</option>)}
      </select>
      <span>{tests.length} {tests.length === 1 ? "test" : "tests"} · newest first</span>
    </div>
    {selected!=="removed" && <div className="grid gap-4 md:grid-cols-2">
      {["co","hc"].map(key => {
        const max = Math.max(.01,...tests.map(t => t[key]));
        const diff = tests.length>1 && Number((tests[0][key]-tests[1][key]).toFixed(4));
        return <article className={panel} key={key}>
          <h2 className={heading}>{key==="co"?"Carbon monoxide · CO (%)":"Hydrocarbons · HC (ppm)"}</h2>
          <p className={description}>{diff===false ? "One test recorded" : (diff>0?"+":"")+diff+" vs previous test"}</p>
          {tests.map(t => <div className="mt-4 grid grid-cols-[7rem_1fr_auto] items-center gap-3 text-sm" key={t._id}>
            <span>{date(t.testDate)}</span>
            <Chart values={[t[key], 0, max-t[key]]}/><b>{t[key]}</b>
          </div>)}
        </article>;
      })}
    </div>}
    {tests.map(t => <article className={panel} key={t._id}>
      <small className="text-green-300">{t.centre || "Centre not recorded"}</small>
      <h2 className={heading}>{t.certificateNumber}</h2><p className={description}>{date(t.testDate)} – {date(t.expiryDate)} · CO {t.co}% · HC {t.hc} ppm</p>
      <a className={textLink + " mt-3"} href={t.certificateUrl} target="_blank" rel="noreferrer">Open report ↗</a>
    </article>)}
  </>;
}

function Inbox({alerts}) {
  const {items,unread,key,error,warning} = alerts;
  const [enabled,setEnabled] = useState(Boolean(localStorage.getItem(key)) && window.Notification?.permission==="granted");
  const [notice,setNotice] = useState("");
  function refresh() { window.dispatchEvent(new Event("eco-refresh")); }
  async function toggle() {
    if (enabled) localStorage.removeItem(key);
    else {
      try {
        if (await window.Notification.requestPermission() !== "granted") return setNotice("Allow notifications in browser settings to enable alerts.");
        localStorage.setItem(key,"on");
      } catch {return setNotice("Browser notifications unavailable. The inbox still works.");}
    }
    setNotice("");
    setEnabled(!enabled);
    refresh();
  }
  return <>
    <div className={panel}>
      <h2 className={heading}>{unread?.length ?? "—"} unread updates</h2>
      <p className={description}>New reports from the past 30 days and active renewal reminders. Browser alerts work while <Brand /> is open. Preferences and read status are saved on this device.</p>
      <div className={row + " mt-5"}><button className={primary} onClick={toggle}>{enabled?"Disable":"Enable"} browser alerts</button>
        <button className={secondary} onClick={refresh}>Refresh</button>
        <button className={secondary} disabled={!unread?.length} onClick={() => {unread.forEach(a => localStorage.setItem(key+a.id,"1"));refresh();}}>Mark all read</button>
      </div>
      <p className="mt-2 text-amber-200 empty:hidden" role="status">{notice || warning || error}</p>
    </div>
    {!error && !items?.length && <p className={description}>{items?"You’re up to date.":"Checking alerts…"}</p>}
    {items?.map(item => <article className={panel} key={item.id}>
      <small className="mb-2 block font-medium text-green-300">{unread.includes(item) && "● New · "}{item.registrationNumber} · {item.certificateNumber}</small>
      <h2 className={heading}>{item.message}</h2>
      <Link className={textLink + " mt-3"} to={item.kind.startsWith("result")?"/insights/history":"/insights/centres"}>{item.kind.startsWith("result")?"Test history":"Find a testing centre"} →</Link>
    </article>)}
  </>;
}


const views = [
  {id:"report", label:"Overview", icon:"dashboard", title:"PUC dashboard", component:Report},
  {id:"history", label:"Test history", icon:"history",  component:History},
  {id:"verify", label:"Verify PUC", title:"Check a certificate", icon:"check", component:Verify},
  {id:"audit", label:"Upload history", icon:"file",  component:Audit},
  {id:"inbox", label:"Notifications",  component:Inbox, standalone:true},
  {id:"centres", label:"Find a PUC centre", component:Centres, standalone:true},
  {id:"assistant", label:<>Ask <Brand /></>, component:Chat, standalone:true},
];

export default function Insights({user,alerts}) {
  const section = useParams().section.toLowerCase();
  const available = views.filter(view => canOpen("/insights/" + view.id, user?.role));
  const current = available.find(view => view.id === section);
  const View = current?.component;
  return (
    <main className={container + " min-h-[calc(100dvh-4.5rem)] py-8 wrap-anywhere lg:py-10"}>
      {section === "centres" && <p className={eyebrow}>Hyderabad & Telangana</p>}
      {section !== "assistant" && <h1 className={title}>{current ? current.title || current.label : "Access required"}</h1>}
      {current && !current.standalone && (
        <nav className="mb-6 flex flex-wrap gap-1 sm:gap-2" aria-label="Vehicle records">
          {available.filter(view => !view.standalone).map(({id,label,icon}) =>
            <NavLink className={({isActive}) => (isActive ? primary : secondary) + " max-sm:flex-1 max-sm:flex-col max-sm:gap-1 max-sm:px-1 max-sm:text-xs"} to={"/insights/"+id} key={id}>
              <Icon name={icon} className="size-4" />{label}
            </NavLink>
          )}
        </nav>
      )}
      <div className="space-y-5">
        {!View ? <div className={panel}>{user ? "Your account cannot access this page." :
          <Link className={textLink} state={{next:"/insights/"+section}} to="/login">Log in to continue →</Link>}</div>
          : section === "assistant" ? <div className="w-full overflow-hidden rounded-2xl border border-white/10"><Chat user={user}/></div>
          : <View user={user} alerts={alerts}/>}
      </div>
    </main>
  );
}
