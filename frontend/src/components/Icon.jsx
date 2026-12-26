const icons = {
  home: "M3 10 12 3l9 7v11h-6v-7H9v7H3z",
  car: "M4 11l2-6h12l2 6M3 11h18v7H3z M5 18v2m14-2v2M6 14.5h2m8 0h2",
  pin: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  chat: "M21 11a9 9 0 0 1-9 9q-2 0-4-.8L3 21l1.5-5A9 9 0 1 1 21 11 M8 11h.1m3.9 0h.1m3.9 0h.1",
  dashboard: "M3 3h7v9H3zM14 3h7v5h-7zM3 16h7v5H3zM14 12h7v9h-7z",
  bell: "M5 10a7 7 0 0 1 14 0v4l2 3H3l2-3z M10 20q2 3 4 0",
  check: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M8 12l3 3 5-6",
  clock: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M12 7v5l3 2",
  file: "M5 3h9l5 5v13H5z M14 3v6h5 M9 13h6 M9 17h4",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  upload: "M12 16V3m-6 6 6-6 6 6M4 15v6h16v-6",
  history: "M3 3v18h18 M7 15l5-6 4 3 5-7",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  send: "M3 3l18 9-18 9 4-9zM7 12h14",
  plus: "M5 12h14M12 5v14",
  close: "M5 5l14 14M5 19 19 5",
  search: "M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0M15 15l6 6",
  locate: "M20 12a8 8 0 1 0-16 0 8 8 0 1 0 16 0M12 1v5m0 12v5M1 12h5m12 0h5M11 12h2",
  spark: "M10 3Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 3M19 2v6m-3-3h6",
};

export default function Icon({name, className = "size-5"}) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={icons[name]} />
    </svg>
  );
}
