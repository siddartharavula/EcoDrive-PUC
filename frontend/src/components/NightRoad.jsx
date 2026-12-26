import { memo } from "react";

// Deterministic silhouettes keep the skyline stable across renders.
function forest(start, end, baseline, color, count) {
  return Array.from({ length: count }, (_, i) => {
    const x = start + (end - start) * i / count;
    const distance = Math.abs(x - 520) / 500;
    const height = (12 + 155 * distance) * (.4 + Math.sin(i * 71) ** 2);
    return <use key={i} href="#pine" transform={`translate(${x} ${baseline - distance * 57}) scale(${height / 100})`} fill={color} />;
  });
}

export default memo(function NightRoad({ backdrop = false }) {
  return (
    <svg
      className={backdrop
        ? "absolute inset-0 size-full"
        : "relative -z-10 -my-[5%] -ml-[24%] h-auto w-[135%] max-w-none mask-t-from-80% mask-b-from-70% md:absolute md:inset-y-0 md:-right-[6%] md:m-0 md:h-full md:w-[72%] md:mask-t-from-100% md:mask-b-from-100% md:mask-l-from-60%"}
      aria-hidden="true" viewBox="0 0 960 600" preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id="sky" cx=".54" cy=".47" r=".55">
          <stop stopColor="#62fa9b" />
          <stop offset=".33" stopColor="#126350" />
          <stop offset=".7" stopColor="#12293a" />
          <stop offset="1" stopColor="#111827" />
        </radialGradient>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#bbffd2"/><stop offset="1" stopColor="#26de74"/>
        </linearGradient>
        <linearGradient id="road" x2=".1" y2="1">
          <stop stopColor="#387968"/><stop offset=".35" stopColor="#203443"/><stop offset="1" stopColor="#0e1626"/>
        </linearGradient>
        <path id="pine" d="M0 -100L-10 -60L-5 -64L-17 -32L-10 -36L-24 0H24L10 -36L17 -32L5 -64L10 -60Z"/>
        <path id="edges" d="M520 327 C350 343 864 357 545 415 S230 529 180 620 M525 327 C423 343 938 354 712 422 S652 545 1000 620"/>
      </defs>
      <path fill="url(#sky)" d="M0 0H960V600H0Z"/>
      {Array.from({length: 104}, (_, i) =>
        <circle key={i} cx={i*137.51%953} cy={i*i*43%267} r={i%4===0?1.3:.7} fill="#ceffea" opacity=".65"/>
      )}
      <g fill="none" stroke="#82ffbc" strokeOpacity=".24">
        <circle cx="520" cy="235" r="195" strokeDasharray="2 8"/>
        <circle cx="520" cy="235" r="157"/>
      </g>
      <circle cx="520" cy="235" r="120" fill="url(#sun)"/>
      <path fill="#278263" d="M0 290L210 200L350 269L402 249L434 266L472 262L523 284L595 234L616 239L707 169L960 275V400H0Z"/>
      <path fill="#185648" d="M0 160L215 177L345 244L372 241L490 298L567 276L607 280L770 198L830 219L960 160V400H0Z"/>
      <path fill="#103e38" d="M0 244L210 195L338 258L406 269L525 312L603 295L682 256L714 256L912 160L960 200V400H0Z"/>
      {forest(0,960,330,"#0a2b2b",210)}
      <path fill="#0a2b2b" d="M0 245L520 325L960 246V600H0Z"/>
      {forest(0,455,365,"#091b24",80)}
      {forest(636,960,375,"#091b24",60)}
      <path fill="#091b24" d="M0 278L450 351L645 365L960 297V600H0Z"/>
      <path fill="url(#road)" d="M520 327 C350 343 864 357 545 415 S230 529 180 620 H1000 C652 545 486 490 712 422 S423 343 525 327Z"/>
      <g fill="none">
        <use href="#edges" stroke="#15ff8b" strokeWidth="13" opacity=".5" className="blur-sm"/>
        <use href="#edges" stroke="#56ff9f" strokeWidth="3"/>
        <path d="M523 327 C390 343 901 355 630 419 S425 535 584 615" stroke="#e0fff3" strokeWidth="4" strokeDasharray="17 16" className="motion-safe:animate-pulse motion-safe:[animation-iteration-count:2]"/>
        <path d="M960 540Q657 502 777 430T658 350" stroke="#29996e" strokeWidth="2"/>
        <path d="M960 516Q698 490 800 427T680 349" stroke="#1c604d"/>
      </g>
    </svg>
  );
});
