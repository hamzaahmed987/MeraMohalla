'use client';

import * as React from 'react';
import { useChat } from '@ai-sdk/react';
import {
  AlertCircle,
  Bot,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  User,
  Database,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

const SUGGESTED_PROMPTS = [
  'What issues are currently open in Gulshan-e-Iqbal?',
  'Saddar mein abhi kya maslay open hain?',
  'Which neighborhoods have the most fixed issues and fastest fix times?',
  'Show all open manhole issues across Karachi',
] as const;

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
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Ask MeraMohalla
            </h1>
            <Badge variant="default">
              <Sparkles className="h-3 w-3" />
              Read-only Live Data
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Ask about open issues, neighborhood stats, or repair progress in
            English, Roman Urdu, or Urdu. Answers come strictly from live
            database rows.
          </p>
        </div>

        {messages.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isBusy}
            onClick={() => setMessages([])}
            className="text-xs text-slate-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear chat
          </Button>
        )}
      </div>

      {/* Chat Container */}
      <Card className="flex min-h-[460px] flex-col overflow-hidden sm:min-h-[520px]">
        <CardContent className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
          {/* Empty Starter State */}
          {messages.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800">
                <MessageSquareText className="h-6 w-6" />
              </div>
              <h2 className="mt-3 text-base font-bold text-slate-900">
                Ask anything about Karachi civic issues
              </h2>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-600">
                Try asking about open streetlights, manholes, broken roads, or
                fix times in any neighborhood. For active emergencies, always
                call Police on <strong>15</strong>.
              </p>

              <div className="mt-5 grid w-full max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left text-xs font-medium text-slate-800 transition-colors hover:border-emerald-300 hover:bg-emerald-50/60 cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 space-y-4 overflow-y-auto pr-1">
              {messages.map((message) => {
                const isUser = message.role === 'user';
                const toolParts = message.parts.filter((part) =>
                  part.type.startsWith('tool-')
                );
                const textParts = message.parts.filter(
                  (part) => part.type === 'text'
                );

                return (
                  <div
                    key={message.id}
                    className={cn(
                      'flex items-start gap-2.5',
                      isUser ? 'flex-row-reverse' : 'flex-row'
                    )}
                  >
                    <div
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border',
                        isUser
                          ? 'border-emerald-200 bg-emerald-700 text-white'
                          : 'border-slate-200 bg-slate-100 text-slate-700'
                      )}
                    >
                      {isUser ? (
                        <User className="h-4 w-4" />
                      ) : (
                        <Bot className="h-4 w-4" />
                      )}
                    </div>

                    <div
                      className={cn(
                        'max-w-[85%] space-y-2 rounded-2xl px-4 py-3 text-sm leading-relaxed',
                        isUser
                          ? 'bg-emerald-700 text-white'
                          : 'border border-slate-200 bg-slate-50/80 text-slate-900'
                      )}
                    >
                      {/* Tool Execution Badges */}
                      {!isUser && toolParts.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {toolParts.map((part, idx) => {
                            const toolName = part.type.replace(/^tool-/, '');
                            const label =
                              toolName === 'searchIssues'
                                ? 'Searched Karachi issues'
                                : toolName === 'getAreaStats'
                                  ? 'Checked area scorecard'
                                  : `Checked ${toolName}`;
                            return (
                              <span
                                key={`${message.id}-tool-${idx}`}
                                className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-800"
                              >
                                <Database className="h-3 w-3 text-emerald-600" />
                                {label}
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {/* Text Parts */}
                      {textParts.map((part, idx) =>
                        part.type === 'text' ? (
                          <div
                            key={`${message.id}-text-${idx}`}
                            dir="auto"
                            className="whitespace-pre-wrap break-words"
                          >
                            {part.text}
                          </div>
                        ) : null
                      )}
                    </div>
                  </div>
                );
              })}

              {isBusy && (
                <div className="flex items-center gap-2 text-xs text-slate-500 pl-10">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-700" />
                  <span>Checking live Karachi database &amp; drafting reply…</span>
                </div>
              )}

              <div ref={endRef} />
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                <span>
                  {error.message ||
                    'Could not reach Ask MeraMohalla right now.'}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void regenerate()}
                className="h-7 text-xs"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </Button>
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-slate-200 pt-3"
          >
            <input
              type="text"
              dir="auto"
              value={input}
              disabled={isBusy}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask in English, Roman Urdu, or Urdu…"
              className="h-11 flex-1 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:opacity-50"
            />
            {isBusy ? (
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => void stop()}
                className="h-11 shrink-0"
              >
                <Square className="h-4 w-4 fill-current" />
                Stop
              </Button>
            ) : (
              <Button
                type="submit"
                size="lg"
                disabled={!input.trim()}
                className="h-11 shrink-0"
              >
                <Send className="h-4 w-4" />
                Send
              </Button>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
