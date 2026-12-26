import Brand, { BrandText } from "./Brand";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../insights";
import { field, primary, secondary, textLink } from "../ui";
import Icon from "./Icon";

const suggestions = [
  "How many vehicles do I have?",
  "When does my PUC expire?",
  "Compare my last two tests",
  "What do CO and HC mean?",
  "How do I renew my PUC?",
];

export default function Chat({user, onClose}) {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [pending, setPending] = useState("");
  const thread = useRef(null);

  useEffect(() => {
    if (!thread.current) return;
    const latest = thread.current.lastElementChild;
    // Keep the beginning of long replies visible.
    if (latest) thread.current.scrollTop = latest.offsetTop - 16;
  }, [messages, pending]);

  async function ask(text) {
    const prompt = text.trim();
    if (!prompt || pending) return;
    setPending(prompt);
    setQuestion("");
    try {
      const context = messages.at(-1)?.context;
      const answer = await api("/ask", {question: prompt, context});
      setMessages(prev => [...prev, {prompt, ...answer}]);
    } catch (error) {
      setMessages(prev => [...prev, {prompt, text: error.message, mode:"Couldn’t get a reply"}]);
    } finally {
      setPending("");
    }
  }

  return (
    <section className={"flex flex-col overflow-hidden bg-linear-to-br from-slate-800 to-gray-950 " + (onClose ? "max-h-[92dvh]" : "h-[calc(100dvh-12rem)] min-h-96 lg:h-[calc(100dvh-10rem)]")}>
      <div className="flex items-center gap-3 border-b border-white/10 bg-green-400/5 p-4">
        <span className="grid size-11 place-items-center rounded-2xl bg-green-400 text-gray-950"><Icon name="spark" className="size-6" /></span>
        <div className="grow">
          <h2 className="text-lg font-semibold tracking-tight">Ask <Brand /></h2>
          <p className="text-xs text-slate-300">Help with your PUC and test results</p>
        </div>
        {onClose && <button aria-label="Close chat" onClick={onClose} className="rounded-full p-3 hover:bg-white/10"><Icon name="close"/></button>}
      </div>
      {!user ? (
        <div className="space-y-4 p-6">
          <p>Log in to ask about your vehicle, check your next test date or understand your report.</p>
          <Link className={primary + " w-full"} state={{next:"/insights/assistant"}} to="/login">Log in to chat <Icon name="arrow"/></Link>
          <Link className={textLink} to="/insights/centres" onClick={onClose}><Icon name="pin"/>Find a centre without logging in</Link>
        </div>
      ) : <>
        <div ref={thread} role="log" aria-label="Conversation" className={"relative space-y-5 overflow-y-auto overscroll-contain p-5 text-sm leading-relaxed wrap-anywhere " + (onClose ? "h-[min(50dvh,26rem)]" : "flex-1 lg:p-8 lg:text-base")}>
          <div>
            <p className="mb-4 text-base font-medium">What would you like to know?</p>
            <div className={onClose ? "flex flex-col items-start gap-2" : "flex flex-wrap items-start gap-2"}>
              {suggestions.map(q => <button key={q} className={secondary + " text-left"} disabled={!!pending} onClick={() => ask(q)}>{q}</button>)}
            </div>
          </div>
          {messages.map(({prompt, mode, text, sources}, index) => (
            <article key={index} className="space-y-3">
              <p className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-sm bg-green-400/15 px-4 py-2.5 text-green-100">{prompt}</p>
              <div className="w-fit max-w-full rounded-2xl rounded-bl-sm bg-white/5 p-4 lg:max-w-3xl">
                {mode && <small className="mb-1 block font-semibold uppercase tracking-wide text-green-300">{mode}</small>}
                <p className="whitespace-pre-line"><BrandText>{text}</BrandText></p>
                {sources?.length > 0 && <details className="mt-3">
                  <summary className="cursor-pointer text-green-300">Sources ({sources.length})</summary>
                  {sources.map((source,i) => <div key={i} className="mt-3 border-l-2 border-green-400/40 pl-3">
                    {source.url ? <a className={textLink} href={source.url} target="_blank" rel="noreferrer"><BrandText>{source.title}</BrandText> ↗</a> : <b><BrandText>{source.title}</BrandText></b>}
                    <p className="whitespace-pre-line text-slate-300">{source.text && <BrandText>{source.text}</BrandText>}</p>
                  </div>)}
                </details>}
              </div>
            </article>
          ))}
          {pending && <div><p>{pending}</p><p className="mt-2 text-green-300 motion-safe:animate-pulse">Checking your records…</p></div>}
        </div>
        <div className="border-t border-white/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <form className="flex gap-2" onSubmit={event => {event.preventDefault(); ask(question);}}>
            <input id="question" className={field} aria-label="Question" value={question} onChange={e => setQuestion(e.target.value)} maxLength={500} placeholder="Ask about your PUC…" />
            <button className={primary} aria-label="Send question" disabled={!!pending || !question.trim()}><Icon name="send"/></button>
          </form>
          <p className="mt-2 text-xs text-slate-400">AI questions may go to Groq. Leave out personal details and check important dates on your certificate.</p>
        </div>
      </>}
    </section>
  );
}
