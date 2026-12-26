import Brand from "../components/Brand";
import { panel, primary, secondary, row, description, heading, field } from "../ui";
import { useState } from "react";
import { api, date, useData } from "../insights";

export function Verify() {
  const [record,setRecord] = useState(null);
  const [message,setMessage] = useState("");
  async function verify(event) {
    event.preventDefault();
    setRecord(null);
    setMessage("Checking…");
    try {
      setRecord(await api("/verify",Object.fromEntries(new FormData(event.currentTarget))));
      setMessage("");
    } catch(e) { setMessage(e.message); }
  }
  return <div className={panel}>
    <h2 className={heading}>Does your certificate match our records?</h2>
    <p className={description}>Enter both numbers from your certificate. This checks <Brand /> records. For official verification, contact the issuing authority.</p>
    <form className="mt-6 grid items-end gap-4 md:grid-cols-2 lg:grid-cols-3" onSubmit={verify} onChange={() => setRecord(null)}>
      <label className="space-y-2 text-sm text-slate-200">Registration number<input className={field} name="registrationNumber" required disabled={message==="Checking…"}/></label>
      <label className="space-y-2 text-sm text-slate-200">Certificate number<input className={field} name="certificateNumber" required disabled={message==="Checking…"}/></label>
      <button className={primary} disabled={message==="Checking…"}>Check record</button>
    </form>
    <p className="mt-2 text-amber-200 empty:hidden" role="status">{message}</p>
    {record && <div className="mt-5 rounded-r-xl border-l-2 border-green-400 bg-gray-950/40 p-4">
      <small className="mb-2 block font-semibold uppercase tracking-wide text-green-300">Matched · {record.status}</small>
      <h2 className={heading}>{record.registrationNumber} · {record.certificateNumber}</h2>
      <p className={description}>{record.centre || "Centre not recorded"} · {date(record.testDate)} – {date(record.expiryDate)}</p>
      <p className={description}>CO {record.co}% · HC {record.hc} ppm</p>
    </div>}
  </div>;
}

function Entry({record,reload}) {
  const [message,setMessage] = useState("");
  async function correct(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setMessage("Saving…");
    try {
      await api("/audit/"+record._id,{...fields,updatedAt:record.updatedAt,co:Number(fields.co),hc:Number(fields.hc)},"PATCH");
      reload();
    } catch(e) {setMessage(e.message);}
  }
  return <article className={panel}>
    <small className="mb-2 block font-semibold uppercase tracking-wide text-green-300">{record.centre || "Centre not recorded"}</small>
    <h2 className={heading}>{record.certificateNumber} · CO {record.co}% · HC {record.hc} ppm</h2>
    <p className={description}>Uploaded {new Date(record.createdAt).toLocaleString()} by {record.uploadedBy || "Unknown"}</p>
    {record.corrections?.map(c => <div className="mt-5 rounded-r-xl border-l-2 border-green-400 bg-gray-950/40 p-4" key={c._id}>
      <p className={description}>Corrected {new Date(c.at).toLocaleString()} by {c.actor}</p>
      <b>CO {c.previousCO} → {c.co}% · HC {c.previousHC} → {c.hc} ppm</b><p className={description}>{c.reason}</p>
    </div>)}
    <details className="mt-5"><summary className="cursor-pointer font-semibold text-green-300">Correct recorded readings</summary>
      <p className={description}>Only correct transcription errors against the uploaded report. The original file stays unchanged.</p>
      <form className="mt-6 grid items-end gap-4 md:grid-cols-2 lg:grid-cols-3" onSubmit={correct}>
        <label className="space-y-2 text-sm text-slate-200">CO (%)<input className={field} required name="co" type="number" min="0" step="any" defaultValue={record.co}/></label>
        <label className="space-y-2 text-sm text-slate-200">HC (ppm)<input className={field} required name="hc" type="number" min="0" step="any" defaultValue={record.hc}/></label>
        <label className="space-y-2 text-sm text-slate-200">Reason<input className={field} required name="reason" maxLength={300}/></label>
        <button className={primary} disabled={message==="Saving…"}>Save correction</button>
      </form>
      <p className="mt-2 text-amber-200 empty:hidden" role="status">{message}</p>
    </details>
  </article>;
}

export function Audit({user}) {
  const [page,setPage] = useState(0);
  const [number,setNumber] = useState("");
  const {data,error,reload} = useData("/audit?page="+page+"&number="+encodeURIComponent(number));
  return <>
    <p className={description}>{user.role==="admin"?"All centre uploads":"Your uploads"} · Newest activity first</p>
    <form className="mt-6 grid items-end gap-4 md:grid-cols-2 lg:grid-cols-3" onSubmit={e => {e.preventDefault();setPage(0);setNumber(e.target.elements.number.value.trim());}}>
      <input className={field} name="number" placeholder="Exact certificate number" aria-label="Certificate number"/>
      <button className={primary}>Search</button>
      <button className={secondary} type="reset" onClick={() => {setPage(0);setNumber("");reload();}}>Reset</button>
    </form>
    {!data && <p className="mt-2 text-amber-200 empty:hidden" role="status">{error || "Loading activity…"}</p>}
    {data?.rows.map(row => <Entry key={row._id} record={row} reload={reload}/>)}
    {!data?.rows.length && data && <p className={description}>No matching activity.</p>}
    <div className={row + " mt-5"}>
      <button className={secondary} disabled={!page} onClick={() => setPage(page-1)}>Previous</button>
      <span>Page {page+1}</span>
      <button className={secondary} disabled={!data?.more} onClick={() => setPage(page+1)}>Next</button>
    </div>
  </>;
}
