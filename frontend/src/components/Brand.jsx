export default function Brand() {
  return (
    <span className="whitespace-nowrap font-bold tracking-tight normal-case">
      <span className="text-white">eco</span><span className="text-green-400">Drive</span>
    </span>
  );
}

// Chat replies can contain the brand in the middle of a sentence.
export function BrandText({children}) {
  return children.split(/(\becodrive\b)/i).map((part, index) =>
    index % 2 ? <Brand key={index}/> : part
  );
}
