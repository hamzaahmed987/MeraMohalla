'use client';

import * as React from 'react';
import Link from 'next/link';
import { useChat } from '@ai-sdk/react';
import {
  AlertCircle,
  Loader2,
  RefreshCw,
  Send,
  Square,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

const SUGGESTED_PROMPTS = [
  'Gulshan mein khule manhole kitne hain?',
  'Saddar mein abhi kaun se maslay open hain?',
  'Which Karachi departments have the most unresolved reports?',
  'Gulshan-e-Iqbal mein sab se urgent open maslay kaun se hain?',
] as const;

const FOLLOW_UP_CHIPS = [
  'Show Police + Power dark-zone hotspots',
  'Kaun se ilaqay mein sab se zyada reports solve hui hain?',
  'Open broken road issues in Karachi',
] as const;

const CODE_REGEX = /\b(MM-KHI-[0-9A-Fa-f]{4})\b/g;

function extractTrackingCodes(text: string): string[] {
  const matches = text.match(CODE_REGEX) ?? [];
  return Array.from(new Set(matches.map((m) => m.toUpperCase())));
}

/**
 * Renders inline markdown (**bold**, `code`) and turns every MM-KHI-XXXX
 * code into a clickable link to its complaint slip.
 */
function renderInlineTokens(line: string, keyPrefix: string): React.ReactNode[] {
  const segments = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\bMM-KHI-[0-9A-Fa-f]{4}\b)/g);

  return segments.map((seg, i) => {
    const key = `${keyPrefix}-${i}`;
    if (seg.startsWith('**') && seg.endsWith('**')) {
      const inner = seg.slice(2, -2);
      return (
        <strong key={key} className="font-bold text-[var(--ink)]">
          {renderInlineTokens(inner, `${key}-b`)}
        </strong>
      );
    }
    if (seg.startsWith('`') && seg.endsWith('`')) {
      return (
        <code
          key={key}
          className="rounded-lg border border-[var(--hairline)] bg-[var(--paper-dark)] px-1 py-0.5 font-mono text-[12px]"
        >
          {seg.slice(1, -1)}
        </code>
      );
    }
    if (/^MM-KHI-[0-9A-Fa-f]{4}$/i.test(seg)) {
      const upper = seg.toUpperCase();
      return (
        <Link
          key={key}
          href={`/issues/${upper}`}
          className="inline-flex items-center rounded-lg border border-[var(--register-green)] bg-[var(--register-green-tint)] px-1.5 py-0 font-mono text-[12px] font-bold text-[var(--register-green)] underline-offset-2 hover:bg-[var(--register-green)] hover:text-[var(--paper)]"
        >
          {upper}
        </Link>
      );
    }
    return <React.Fragment key={key}>{seg}</React.Fragment>;
  });
}

function FormattedMarkdown({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  function flushList(idx: number) {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`list-${idx}`} className="my-2 list-disc space-y-1.5 ps-5">
        {listItems.map((item, j) => (
          <li key={`li-${idx}-${j}`} className="leading-[1.55]">
            {renderInlineTokens(item, `li-${idx}-${j}`)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  }

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (/^[-*•]\s+/.test(trimmed)) {
      listItems.push(trimmed.replace(/^[-*•]\s+/, ''));
      return;
    }
    flushList(idx);
    if (!trimmed) {
      return;
    }
    if (trimmed.startsWith('### ')) {
      blocks.push(
        <h3
          key={`h3-${idx}`}
          className="mt-3 font-display text-[15px] font-bold text-[var(--ink)]"
        >
          {renderInlineTokens(trimmed.slice(4), `h3-${idx}`)}
        </h3>
      );
      return;
    }
    blocks.push(
      <p key={`p-${idx}`} className="my-1.5 leading-[1.6]">
        {renderInlineTokens(trimmed, `p-${idx}`)}
      </p>
    );
  });

  flushList(lines.length);

  return (
    <div dir="auto" className="text-[14px] text-[var(--ink)]">
      {blocks}
    </div>
  );
}

export function AssistantChat() {
  const [input, setInput] = React.useState('');
  const { messages, sendMessage, status, error, stop, regenerate, setMessages } =
    useChat();

  const endRef = React.useRef<HTMLDivElement | null>(null);
  const isBusy = status === 'submitted' || status === 'streaming';

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, status]);

  function handleSend(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isBusy) return;
    setInput('');
    void sendMessage({ text: trimmed });
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    handleSend(input);
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      {/* Masthead */}
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--hairline)] pb-4">
        <div>
          <p className="font-mono text-[12px] font-bold uppercase tracking-[0.12em] text-[var(--register-green)]">
            MOHALLA REGISTER INQUIRY DESK
          </p>
          <h1 className="mt-1 font-display text-[28px] font-extrabold text-[var(--ink)] sm:text-[34px]">
            Ask MeraMohalla
          </h1>
          <p className="mt-1 text-[14px] text-[var(--ink-soft)]">
            Roman Urdu ya English mein poochein — har jawab Karachi
            register ke record aur tracking codes ke saath aata hai.
          </p>
        </div>

        {messages.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isBusy}
            onClick={() => setMessages([])}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </Button>
        )}
      </header>

      {/* Register Chat Frame */}
      <section className="flex min-h-[min(480px,72dvh)] flex-col overflow-hidden rounded-3xl border border-[var(--hairline)] bg-[var(--paper-card)] shadow-[var(--shadow-soft)] sm:min-h-[540px]">
        <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
          {messages.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--register-green)]">
                POOCHNE KE LIYE MISAALEIN
              </p>
              <h2 className="mt-1 font-display text-[20px] font-bold text-[var(--ink)]">
                Apne ilaqay ke maslay aur hal ka haal jaanein
              </h2>
              <p className="mt-1 max-w-md text-[14px] text-[var(--ink-soft)]">
                Roman Urdu ya English mein poochein, jawab usi zubaan mein aayega. Har report
                ka clickable tracking code saath milega.
              </p>

              <div className="mt-5 grid w-full max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    dir="auto"
                    onClick={() => handleSend(prompt)}
                    className="min-h-[48px] rounded-xl border border-[var(--hairline)] bg-[var(--paper)] px-3.5 py-2.5 text-start text-[13px] font-semibold text-[var(--ink)] transition duration-200 ease-out hover:border-[var(--register-green)] hover:bg-[var(--paper-dark)] cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 space-y-4 overflow-y-auto pe-1">
              {messages.map((message) => {
                const isUser = message.role === 'user';
                const textParts = message.parts.filter(
                  (part) => part.type === 'text'
                );
                const fullText = textParts
                  .map((p) => (p.type === 'text' ? p.text : ''))
                  .join('\n');
                const citedCodes = !isUser
                  ? extractTrackingCodes(fullText)
                  : [];

                return (
                  <div
                    key={message.id}
                    className={cn(
                      'flex flex-col',
                      isUser ? 'items-end' : 'items-start'
                    )}
                  >
                    <span className="mb-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      {isUser ? 'YOU' : 'MERAMOHALLA REGISTER'}
                    </span>

                    <div
                      className={cn(
                        'max-w-[90%] rounded-xl border px-4 py-3 sm:max-w-[82%]',
                        isUser
                          ? 'border-transparent bg-[var(--register-green)] text-[var(--paper)]'
                          : 'border-[var(--hairline)] bg-[var(--paper)] text-[var(--ink)]'
                      )}
                    >
                      {isUser ? (
                        <div
                          dir="auto"
                          className="whitespace-pre-wrap text-[14px] leading-[1.55]"
                        >
                          {fullText}
                        </div>
                      ) : (
                        <>
                          <FormattedMarkdown text={fullText} />

                          {/* Sources Line with Clickable Slips */}
                          {citedCodes.length > 0 && (
                            <div className="mt-3 border-t border-[var(--hairline)] pt-2.5">
                              <p className="font-mono text-[11px] font-bold text-[var(--ink-muted)]">
                                {citedCodes.length}{' '}
                                {citedCodes.length === 1
                                  ? 'report ki bunyaad par'
                                  : 'reports ki bunyaad par'}
                                :
                              </p>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {citedCodes.map((code) => (
                                  <Link
                                    key={code}
                                    href={`/issues/${code}`}
                                    className="inline-flex min-h-[28px] items-center rounded-lg border border-[var(--hairline)] bg-[var(--paper-card)] px-2 font-mono text-[11px] font-bold text-[var(--register-green)] hover:bg-[var(--register-green)] hover:text-[var(--paper)]"
                                  >
                                    {code} →
                                  </Link>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}

              {isBusy && (
                <div className="flex items-center gap-2 font-mono text-[12px] text-[var(--ink-muted)]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--register-green)]" />
                  <span>Register check ho raha hai…</span>
                </div>
              )}

              {/* Follow-up chips after assistant replies */}
              {!isBusy &&
                messages.length > 0 &&
                messages[messages.length - 1]?.role === 'assistant' && (
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {FOLLOW_UP_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => handleSend(chip)}
                        className="min-h-[34px] rounded-full border border-[var(--hairline)] bg-[var(--paper)] px-3 text-[12px] font-semibold text-[var(--ink-soft)] hover:border-[var(--register-green)] hover:text-[var(--register-green)] cursor-pointer"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}

              <div ref={endRef} />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--signal-red)] bg-[var(--signal-red-tint)] px-3.5 py-2.5 text-[13px] text-[var(--signal-red)]"
            >
              <span className="inline-flex items-center gap-2 font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  {error.message || 'Could not reach the assistant right now.'}
                </span>
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void regenerate()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-[var(--hairline)] pt-3"
          >
            <input
              type="text"
              dir="auto"
              aria-label="Ask MeraMohalla a question"
              value={input}
              disabled={isBusy}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Roman Urdu ya English mein sawal likhein…"
              className="min-h-[50px] min-w-0 flex-1 rounded-full border border-[var(--hairline)] bg-[var(--paper-surface)] px-5 text-[14px] text-[var(--ink)] shadow-[var(--shadow-soft)] transition duration-200 ease-out placeholder:text-[var(--ink-muted)] hover:border-[var(--ink-muted)] focus-visible:border-[var(--register-green)] focus-visible:outline-2 focus-visible:outline-[var(--register-green)] disabled:opacity-50"
            />
            {isBusy ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => void stop()}
                className="shrink-0"
              >
                <Square className="h-4 w-4 fill-current" />
                Stop
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={!input.trim()}
                className="shrink-0"
              >
                <Send className="h-4 w-4" />
                Send
              </Button>
            )}
          </form>
        </div>
      </section>
    </div>
  );
}
