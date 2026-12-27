import { Link } from "react-router-dom";
import Brand from "./Brand";
import NightRoad from "./NightRoad";

export default function AuthLayout({ children }) {
  return (
    <div className="relative grid min-h-dvh bg-gray-950 text-white lg:grid-cols-[minmax(31rem,45%)_1fr]">
      <Link to="/" className="absolute top-5 left-5 z-10 font-semibold text-green-400 hover:text-green-300 lg:left-[2.5vw]">
        ← Home
      </Link>
      <main className="flex items-center px-5 pt-18 pb-10 sm:px-12 lg:px-[5vw]">
        <div className="mx-auto w-full max-w-xl">
          <Link to="/" className="mb-7 block">
            <h1 className="text-3xl font-bold"><Brand /></h1>
          </Link>
          {children}
        </div>
      </main>
      <div className="relative hidden lg:block">
        <div className="sticky top-0 h-dvh overflow-hidden border-l border-white/10">
          <NightRoad backdrop />
        </div>
      </div>
    </div>
  );
}
