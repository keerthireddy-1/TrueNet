import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Flag, LogOut, Send, ShieldCheck, Loader2 } from 'lucide-react';

interface AnalysisResult {
  article_url: string | null;
  article_text: string;
  prediction: 'LIKELY_MISLEADING' | 'LIKELY_RELIABLE';
  confidence: number;
  extracted_entities: Record<string, string[] | string>;
  disclaimer: string;
}

interface ChatMessage {
  id: number;
  role: 'user' | 'bot';
  text?: string;
  result?: AnalysisResult;
  reportState?: 'idle' | 'sending' | 'sent' | 'failed';
}

const ENTITY_LABELS: Record<string, string> = {
  phone_numbers: 'Phone numbers',
  websites: 'Websites',
  organisations: 'Organisations',
  bank_accounts: 'Bank accounts',
  vehicles: 'Vehicles',
  persons: 'People',
  locations: 'Locations',
};

const URL_REGEX = /(https?:\/\/[^\s]+|www\.[^\s]+)/i;

interface PublicChatPageProps {
  userEmail?: string;
  onSignOut: () => void;
}

export const PublicChatPage: React.FC<PublicChatPageProps> = ({ userEmail, onSignOut }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      role: 'bot',
      text:
        'Hi! Paste a news article, forwarded message or social media post here, and add the link if you have one. ' +
        'I will check whether it looks misleading and pick out phone numbers, websites and accounts mentioned in it.',
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const nextId = useRef(2);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const addMessage = (m: Omit<ChatMessage, 'id'>) => {
    const id = nextId.current++;
    setMessages((prev) => [...prev, { ...m, id }]);
    return id;
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || busy) return;

    setInput('');
    addMessage({ role: 'user', text });

    const urlMatch = text.match(URL_REGEX);
    const url = urlMatch ? urlMatch[0] : null;
    const articleText = (url ? text.replace(url, '') : text).trim();

    if (articleText.length < 20) {
      addMessage({
        role: 'bot',
        text: url
          ? "I can't open links myself. Please paste the text of the article or message together with the link, at least a couple of sentences, and I will check it."
          : 'Please paste a little more text, at least a couple of sentences, so I have enough to check.',
      });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/public/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ article_text: articleText.slice(0, 20000), article_url: url }),
      });
      if (!res.ok) {
        throw new Error(
          res.status === 503
            ? 'The checking model is not available right now. Please try again later.'
            : 'Something went wrong while checking that. Please try again.'
        );
      }
      const result: AnalysisResult = await res.json();
      addMessage({ role: 'bot', result, reportState: 'idle' });
    } catch (err) {
      const offline = err instanceof TypeError;
      addMessage({
        role: 'bot',
        text: offline
          ? 'I cannot reach the server. Please make sure the backend is running.'
          : err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReport = async (msg: ChatMessage) => {
    if (!msg.result) return;
    const setState = (s: ChatMessage['reportState']) =>
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, reportState: s } : m)));

    setState('sending');
    try {
      const res = await fetch('/api/public/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          complaint_description: `Flagged from TrueNet chat: ${msg.result.article_text.slice(0, 300)}`,
          article_text: msg.result.article_text,
          article_url: msg.result.article_url,
        }),
      });
      setState(res.ok ? 'sent' : 'failed');
    } catch {
      setState('failed');
    }
  };

  const renderResult = (msg: ChatMessage) => {
    const r = msg.result!;
    const misleading = r.prediction === 'LIKELY_MISLEADING';
    const entityRows = Object.entries(ENTITY_LABELS)
      .map(([key, label]) => ({ label, values: (r.extracted_entities[key] as string[]) || [] }))
      .filter((row) => row.values.length > 0);

    return (
      <div className="space-y-3">
        <div className="flex items-center space-x-2">
          {misleading ? (
            <AlertTriangle className="w-5 h-5 text-red-500" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          )}
          <span className={`text-sm font-bold ${misleading ? 'text-red-600' : 'text-emerald-600'}`}>
            {misleading ? 'Likely misleading' : 'Likely reliable'}
          </span>
          <span className="text-xs text-slate-400">model score {Math.round(r.confidence * 100)}%</span>
        </div>

        {r.article_url && (
          <div className="text-xs text-slate-500 break-all">Link: {r.article_url}</div>
        )}

        {entityRows.length > 0 ? (
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
              Found in the text
            </div>
            {entityRows.map((row) => (
              <div key={row.label} className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-slate-500 w-28 flex-shrink-0">{row.label}</span>
                {row.values.map((v) => (
                  <span key={v} className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700">
                    {v}
                  </span>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-slate-500">No phone numbers, websites or accounts found in the text.</div>
        )}

        <p className="text-[11px] text-slate-400 leading-relaxed">{r.disclaimer}</p>

        <div>
          {msg.reportState === 'sent' ? (
            <span className="text-xs font-medium text-emerald-600">
              Thank you. Your report was sent to the investigators.
            </span>
          ) : (
            <button
              onClick={() => handleReport(msg)}
              disabled={msg.reportState === 'sending'}
              className="inline-flex items-center space-x-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 disabled:opacity-60"
            >
              {msg.reportState === 'sending' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Flag className="w-3.5 h-3.5" />
              )}
              <span>Report to investigators</span>
            </button>
          )}
          {msg.reportState === 'failed' && (
            <span className="ml-2 text-xs text-red-600">Could not send the report. Please try again.</span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="h-screen flex flex-col bg-[#F0F4F8] font-sans text-slate-800">
      <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shadow-sm flex-shrink-0">
        <div className="flex items-center space-x-2.5">
          <div className="w-9 h-9 rounded-xl bg-brand-50 border border-brand-200 flex items-center justify-center text-brand-600">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-base font-bold text-slate-900 leading-tight">TrueNet</div>
            <div className="text-[10px] text-slate-400 font-medium">Check before you share</div>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          {userEmail && <span className="text-xs text-slate-500 hidden sm:block">{userEmail}</span>}
          <button
            onClick={onSignOut}
            className="inline-flex items-center space-x-1.5 text-xs font-medium text-slate-600 hover:text-red-600 px-3 py-1.5 rounded-lg hover:bg-slate-50"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-2xl mx-auto space-y-4">
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-brand-600 text-white rounded-br-md whitespace-pre-wrap break-words'
                    : 'bg-white border border-slate-200 text-slate-700 rounded-bl-md shadow-card'
                }`}
              >
                {m.result ? renderResult(m) : m.text}
              </div>
            </div>
          ))}
          {busy && (
            <div className="flex justify-start">
              <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-md px-4 py-3 shadow-card text-sm text-slate-500 flex items-center space-x-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Checking...</span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 px-4 py-4 flex-shrink-0">
        <div className="max-w-2xl mx-auto flex items-end space-x-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            rows={2}
            placeholder="Paste an article, message or post here (add the link if you have one)..."
            className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm placeholder-slate-400 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
          />
          <button
            onClick={handleSend}
            disabled={busy || !input.trim()}
            aria-label="Send"
            className="h-11 w-11 flex items-center justify-center rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <p className="max-w-2xl mx-auto text-[11px] text-slate-400 mt-2">
          Press Enter to send, Shift + Enter for a new line.
        </p>
      </footer>
    </div>
  );
};

export default PublicChatPage;