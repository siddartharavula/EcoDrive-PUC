import Brand from "./Brand";
import { Link } from "react-router-dom";
import { navigation } from "../navigation";
import { container } from "../ui";

export default function Footer({user, openChat}) {
  return (
    <footer className="border-t border-white/10 bg-gray-950 py-10 pb-[calc(6rem+env(safe-area-inset-bottom))] text-sm text-slate-400 lg:pb-10">
      <div className={container}>
        <div className="grid gap-8 sm:grid-cols-3">
          <div>
            <Link to="/" className="text-2xl font-bold tracking-tight text-green-400"><Brand /></Link>
            <p className="mt-3 max-w-sm leading-6">Keep your pollution certificates, test results and renewal dates together.</p>
          </div>
          <div className="flex flex-col items-start gap-3">
            <h2 className="font-semibold text-white">Quick links</h2>
            {navigation(user).map(link => <Link key={link.to} className="hover:text-green-300" to={link.to}>{link.label}</Link>)}
            <button className="hover:text-green-300" onClick={openChat}>Ask <Brand /></button>
          </div>
          <div>
            <h2 className="mb-3 font-semibold text-white">Contact</h2>
            <a href="mailto:support@ecodrive.com" className="hover:text-green-300">support@ecodrive.com</a>
            <p className="mt-3">Hyderabad, India</p>
          </div>
        </div>
        <p className="mt-8 border-t border-white/10 pt-5">© 2026 <Brand /></p>
      </div>
    </footer>
  );
}
