import Brand from "../components/Brand";
import { Link } from "react-router-dom";
import Icon from "../components/Icon";
import NightRoad from "../components/NightRoad";
import { container, description, eyebrow, primary, secondary } from "../ui";

const actions = {
  vehicles: ["car", "My vehicles", "Add a vehicle or check when its certificate expires.", "/track"],
  alerts: ["bell", "Renewal reminders", "See upcoming renewals and turn on browser alerts.", "/insights/inbox"],
  history: ["history", "Test history", "Compare your vehicle’s latest readings with earlier tests.", "/insights/history"],
  verify: ["check", "Check a certificate", <>Match a certificate number to a vehicle in <Brand />.</>, "/insights/verify"],
  audit: ["file", "Upload history", "Review uploaded reports and correct readings.", "/insights/audit"],
  report: ["dashboard", "Dashboard", "See valid, expired and missing certificates.", "/insights/report"],
};

const homeActions = {
  user: ["history", "alerts", "verify"],
  admin: ["report", "alerts", "audit"],
  police: ["report", "verify"],
  puc_updater: ["audit", "verify", "report"],
};

const pollutants = [
  ["CO", "Carbon monoxide", "Reduces the amount of oxygen carried in the blood."],
  ["CO₂", "Carbon dioxide", "Traps heat in the atmosphere and contributes to climate change."],
  ["NOₓ", "Nitrogen oxides", "Contribute to smog and can irritate the lungs."],
  ["HC", "Hydrocarbons", "Unburned fuel vapours contribute to ground-level ozone."],
  ["PM", "Particulate matter", "Fine particles can travel deep into the lungs."],
  ["SO₂", "Sulfur dioxide", "Contributes to acid rain and can damage vegetation."],
];

export default function Home({user}) {
  const role = user?.role;
  const [to, label] = !user ? ["/login", "Get started"]
    : role === "puc_updater" ? ["/upload", "Upload certificate"]
    : role === "police" ? ["/overdue", "Overdue vehicles"]
    : ["/track", "My vehicles"];
  const cards = homeActions[role] || ["vehicles", "alerts", "history"];

  return (
    <main>
      <section className="overflow-hidden">
        <div className={container + " relative isolate flex flex-col-reverse md:min-h-[clamp(27rem,calc(100svh-13.5rem-3px),58rem)] md:flex-row md:items-center"}>
          <NightRoad />
          <div className="pt-10 md:w-[52%] md:py-12">
            <h1 className="mb-5 text-[clamp(2.4rem,11.4vw,4rem)] leading-[1.05] font-bold tracking-tighter md:text-[clamp(2.9rem,min(6.55vw,11svh),7.25rem)]">
              Drive clean.<br/><span className="text-green-400">Breathe clean.</span>
            </h1>
            <p className="max-w-[28rem] text-base leading-relaxed text-slate-300 lg:text-lg 2xl:max-w-lg 2xl:text-xl">
              Check your Pollution Under Control (PUC) certificate, set renewal reminders and find a nearby testing centre.
            </p>
            <div className="mt-7 flex flex-col gap-3 min-[365px]:flex-row min-[365px]:flex-wrap">
              <Link className={primary + " lg:min-h-12 lg:px-5 lg:text-base"} to={to}>{label}<Icon name="arrow" className="hidden size-5 sm:block"/></Link>
              <Link className={secondary + " lg:min-h-12 lg:px-5 lg:text-base"} to="/insights/centres"><Icon name="pin"/>Find a PUC centre</Link>
            </div>
            <a className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-slate-300 transition hover:text-green-300" href="#guide">How it works <Icon name="arrow" className="size-4 rotate-90"/></a>
          </div>
        </div>
      </section>

      <section className="border-y border-white/10 bg-gray-950/50" aria-label="Quick actions">
        <div className={"grid divide-y divide-white/10 md:divide-x md:divide-y-0 " + (cards.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2")}>
          {cards.map(key => {
            const [icon, name, text, url] = actions[key];
            return (
              <Link key={key} to={user ? url : "/login"} state={user ? null : {next:url}}
                className={container + " group flex items-center gap-4 py-5 transition-colors hover:bg-white/5 md:min-h-36 md:gap-3 lg:gap-5"}>
                <Icon name={icon} className="size-6 shrink-0 text-green-400 md:hidden lg:block lg:size-7"/>
                <div className="grow">
                  <h2 className="text-lg font-semibold tracking-tight group-hover:text-green-300">{name}</h2>
                  <p className="mt-1 max-w-sm text-sm leading-relaxed text-slate-300">{text}</p>
                </div>
                <Icon name="arrow" className="size-5 shrink-0 text-slate-400 transition group-hover:translate-x-1 group-hover:text-green-300"/>
              </Link>
            );
          })}
        </div>
      </section>

      <section id="guide" className={container + " grid scroll-mt-20 gap-6 py-12 md:grid-cols-2 md:gap-16 md:py-16"}>
        <div>
          <p className={eyebrow}>How it works</p>
          <h2 className="my-4 text-3xl font-bold tracking-tight lg:text-4xl">New to PUC tests?</h2>
          <p className={description + " max-w-xl"}>A pollution test checks what comes out of your vehicle’s exhaust. Your certificate shows the test results and when you need to renew it.</p>
        </div>
        <ol className="divide-y divide-white/10">
          {["Log in and add your vehicle number and details.", "Take your vehicle to an authorised testing centre.", "Check your report and renewal date in My vehicles."].map((step,i) =>
            <li key={step} className="flex items-center gap-4 py-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-green-400/10 font-semibold text-green-300">{i+1}</span>
              {step}
            </li>
          )}
        </ol>
      </section>

      <section className={container + " pb-16"}>
        <p className={eyebrow}>Air quality</p>
        <h2 className="my-5 text-3xl font-bold tracking-tight lg:text-4xl">What’s in vehicle exhaust?</h2>
        <div className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {pollutants.map(([symbol, name, text]) =>
            <article key={symbol} className="border-t border-white/15 py-6">
              <strong className="text-xl font-medium text-green-400">{symbol}</strong>
              <h3 className="mt-2 text-lg font-semibold">{name}</h3>
              <p className={description + " max-w-lg"}>{text}</p>
            </article>
          )}
        </div>
        {!user && <Link className={primary + " mt-8"} to="/login">Add your first vehicle <Icon name="arrow"/></Link>}
      </section>
    </main>
  );
}
