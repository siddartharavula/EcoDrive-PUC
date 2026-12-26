import Brand from "../components/Brand";
import Icon from "../components/Icon";
import { panel, field, primary, secondary, textLink, row, heading, description } from "../ui";
import { useState } from "react";
import { listings, distance } from "../centres";
import { api, useData, date } from "../insights";

export default function Centres({user}) {
  const {data,error,reload} = useData("/centres");
  const [position,setPosition] = useState(null);
  const [locating,setLocating] = useState(false);
  const [message,setMessage] = useState("");
  const [query,setQuery] = useState("");
  const [verified,setVerified] = useState(false);
  const [notice,setNotice] = useState("");
  function locate() {
    if (!navigator.geolocation) return setMessage("Location unavailable. Search by area instead.");
    setLocating(true);
    setMessage("Finding your location…");
    navigator.geolocation.getCurrentPosition(({coords}) => {
      setLocating(false);
      setPosition(coords);
      setMessage("Sorted by straight-line distance. Your location stays on this device.");
    }, () => { setLocating(false); setMessage("Couldn’t get your location. Allow location access or search by area."); },{timeout:10000});
  }
  async function save(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    try {
      await api("/centres",{...fields, latitude:Number(fields.latitude), longitude:Number(fields.longitude)});
      form.reset();
      setNotice("Centre added.");
      reload();
    } catch(e) { setNotice(e.message); }
  }
  async function withdraw(id) {
    if (!window.confirm("Remove this centre from verified listings?")) return;
    try {await api("/centres/"+id,null,"DELETE"); reload();}
    catch(e) {setNotice(e.message);}
  }
  const centres = [...(data || []),...(verified ? [] : listings)]
    .filter(c => (c.name+" "+c.address+" Hyderabad Telangana "+(c.code || "")).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b) => position ? distance(position,a)-distance(position,b) : 0);

  return <>
    <section className={panel}>
      <h2 className={heading}>Where do you want to get tested?</h2>
      <p className={description}>Search by area, or use your location to sort centres by distance.</p>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <label className="relative grow">
          <Icon name="search" className="absolute top-3.5 left-4 size-5 text-slate-400"/>
          <input className={field + " pl-12"} type="search" aria-label="Search centres" value={query}
            onChange={e => setQuery(e.target.value)} placeholder="Try Kukatpally or Nagole"/>
        </label>
        <button className={primary} onClick={locate} disabled={locating}>
          <Icon name="locate"/>Use my location
        </button>
      </div>
      <p role="status" className="mt-3 text-sm text-slate-200 empty:hidden">{message}</p>
      <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-sm text-slate-200">
        <input type="checkbox" className="size-4 accent-green-400" checked={verified} onChange={e => setVerified(e.target.checked)}/>
        Only show centres verified by <Brand /> admins
      </label>
      {error && <p className="mt-2 text-amber-200">Verified directory unavailable. <button className={textLink} onClick={reload}>Retry</button></p>}
    </section>
    {user?.role==="admin" && <details className={panel}>
      <summary className="cursor-pointer font-semibold text-green-300">Add a verified centre</summary>
      <form className="mt-4 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-3" onSubmit={save}>
        {["name","code","address","latitude","longitude","source","validThrough"].map(name =>
          <label key={name} className="space-y-2 text-sm text-slate-300">{({source:"Government source URL",validThrough:"Authorised through"})[name] || name[0].toUpperCase()+name.slice(1)}
            <input className={field} name={name} required type={["latitude","longitude"].includes(name)?"number":name==="validThrough"?"date":name==="source"?"url":"text"} step="any"/>
          </label>)}
        <button className={primary}>Save centre</button>
      </form>
    </details>}
    <p className="empty:hidden" role="status">{notice}</p>
    <div>
      <div className={row + " justify-between"}>
        <h2 className={heading}>{centres.length} {centres.length===1 ? "centre" : "centres"} found</h2>
        {(query || verified) && <button className={textLink} onClick={() => {setVerified(false);setQuery("");}}>Clear filters</button>}
      </div>
      <p className="mt-2 text-sm leading-relaxed text-slate-300">Public listings may change. Confirm authorisation on the <a className={textLink} href="https://pucc.tgtransport.net/CorePUCC/" target="_blank" rel="noreferrer">Telangana transport portal ↗</a> before visiting.</p>
    </div>
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {centres.map(c => <article className={panel + " flex flex-col transition-colors hover:border-green-400/40"} key={c._id || c.source}>
        <div className={row + " justify-between"}>
          <span className="rounded-xl border border-green-300/15 bg-green-400/10 p-2.5 text-green-300"><Icon name="pin"/></span>
          <span className="text-xs font-semibold text-slate-300">{c.code ? "Admin-verified · "+c.code : "Public listing"}</span>
        </div>
        <h3 className="mt-4 text-xl font-semibold tracking-tight">{c.name}</h3>
        <p className="mt-2 text-slate-300">{c.address}</p>
        {position && <p className="mt-2 font-semibold text-green-300">{distance(position,c).toFixed(1)} km away</p>}
        {c.validThrough && <p>Authorised through {date(c.validThrough)}</p>}
        <div className={row + " mt-auto pt-6"}>
          <a className={secondary} href={`https://www.google.com/maps/dir/?api=1&destination=${c.latitude},${c.longitude}`} target="_blank" rel="noreferrer">Get directions ↗</a>
          <a className={textLink + " text-sm"} href={c.source} target="_blank" rel="noreferrer">Source ↗</a>
          {user?.role==="admin" && c._id && <button className="text-sm text-rose-300" onClick={() => withdraw(c._id)}>Withdraw</button>}
        </div>
      </article>)}
    </div>
    {!centres.length && <p>{!data && !error ? "Loading…" : "No matching centres. Try another area or clear filters."}</p>}
  </>;
}
