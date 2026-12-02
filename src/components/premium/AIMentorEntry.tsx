import { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import {
  Sparkle,
  ChatCircle,
  PaperPlaneRight,
  WarningCircle,
  ArrowClockwise,
} from '@phosphor-icons/react';
import { apiFetch } from '../../firebase';
import { getFriendlyError } from '../../lib/friendlyError';
import {
  buildMentorContents,
  MENTOR_INPUT_PLACEHOLDER,
  MENTOR_MODEL,
  MENTOR_SUGGESTION_CHIPS,
  type MentorMessage,
} from './mentorChat';

interface AIMentorEntryProps {
  className?: string;
}

/**
 * Dashboard AI Mentor — an inline chat panel powered by the same
 * /api/gemini/generate plumbing as the Studio prompts feature
 * (PerfectPromptCopilot): authenticated apiFetch, same model, framing
 * preamble inside the contents string. Conversation state is
 * session-only (component state); nothing is persisted.
 */
export function AIMentorEntry({ className }: AIMentorEntryProps) {
  const [messages, setMessages] = useState<MentorMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputId = useId();

  // Keep the newest message in view as the conversation grows.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, isPending]);

  const requestReply = async (conversation: MentorMessage[]) => {
    setIsPending(true);
    setError(null);
    setCanRetry(false);
    try {
      const response = await apiFetch('/api/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: MENTOR_MODEL,
          contents: buildMentorContents(conversation),
        }),
      });
      const data = await response.json();
      const reply = typeof data?.text === 'string' ? data.text.trim() : '';
      if (!reply) {
        setError("The mentor didn't return a reply. Please try again.");
        setCanRetry(true);
        return;
      }
      setMessages([...conversation, { role: 'mentor', text: reply }]);
    } catch (err) {
      console.error('AI Mentor request failed:', err);
      setError(getFriendlyError(err));
      setCanRetry(true);
    } finally {
      setIsPending(false);
    }
  };

  const send = (rawText: string) => {
    const text = rawText.trim();
    if (!text || isPending) return;
    const conversation: MentorMessage[] = [...messages, { role: 'user', text }];
    setMessages(conversation);
    setDraft('');
    void requestReply(conversation);
  };

  const retry = () => {
    // `messages` already ends with the user turn that failed; re-request it.
    if (isPending || messages.length === 0) return;
    void requestReply(messages);
  };

  return (
    <motion.div
      className={`card-hero p-5 relative overflow-hidden ${className || ''}`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.25 }}
      role="region"
      aria-label="AI Mentor"
    >
      <div
        className="pointer-events-none absolute right-0 top-0 h-32 w-32 bg-[var(--accent-soft)] rounded-full blur-2xl"
        aria-hidden="true"
      />

      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]"
            aria-hidden="true"
          >
            <Sparkle size={16} weight="fill" />
          </div>
          <span className="text-micro font-semibold uppercase tracking-wider text-[var(--accent)]">
            AI Mentor
          </span>
        </div>
        <span
          className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--system-green)]/10 text-[var(--system-green)] border border-[var(--system-green)]/20"
          aria-label="Online"
        >
          Online
        </span>
      </div>

      {messages.length === 0 ? (
        <>
          <p className="text-caption font-medium text-[var(--label-secondary)] mb-4">
            Instant strategic guidance tailored to your First Dollar stage.
          </p>

          {/* Suggested prompt chips — clicking one sends it as a message */}
          <div className="flex flex-wrap gap-2 mb-4" role="list" aria-label="Suggested prompts">
            {MENTOR_SUGGESTION_CHIPS.map((chip) => (
              <motion.button
                key={chip}
                type="button"
                onClick={() => send(chip)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/10 bg-white/5 hover:bg-[var(--accent-soft)] hover:border-[var(--accent)]/30 text-micro font-medium text-[var(--label-primary)] transition-all focus-ring"
                whileTap={{ scale: 0.97 }}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3, type: 'spring', stiffness: 300, damping: 20 }}
                role="listitem"
              >
                <ChatCircle
                  size={12}
                  weight="bold"
                  style={{ color: 'var(--accent)' }}
                  aria-hidden="true"
                />
                {chip}
              </motion.button>
            ))}
          </div>
        </>
      ) : (
        <div
          ref={scrollRef}
          className="custom-scrollbar mb-4 max-h-80 space-y-3 overflow-y-auto pr-1"
          aria-live="polite"
          aria-label="Conversation with the AI Mentor"
        >
          {messages.map((message, idx) =>
            message.role === 'user' ? (
              <div key={idx} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-md border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-3.5 py-2.5">
                  <p className="text-caption leading-relaxed whitespace-pre-wrap text-[var(--label-primary)]">
                    {message.text}
                  </p>
                </div>
              </div>
            ) : (
              <div key={idx} className="flex justify-start">
                <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-white/10 bg-white/5 px-3.5 py-2.5">
                  <div className="prose prose-sm dark:prose-invert max-w-none text-[var(--label-primary)] [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                    <ReactMarkdown>{message.text}</ReactMarkdown>
                  </div>
                </div>
              </div>
            ),
          )}

          {isPending && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-white/10 bg-white/5 px-3.5 py-2.5 text-caption text-[var(--label-secondary)]">
                <span
                  className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent"
                  aria-hidden="true"
                />
                Mentor is thinking…
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <div
          className="mb-4 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-caption font-medium text-red-400"
          role="alert"
        >
          <WarningCircle size={16} weight="fill" className="mt-0.5 shrink-0 text-red-500" />
          <span className="flex-1">{error}</span>
          {canRetry && (
            <button
              type="button"
              onClick={retry}
              disabled={isPending}
              className="flex shrink-0 items-center gap-1 rounded-lg border border-red-500/30 px-2 py-1 text-micro font-semibold text-red-400 transition-all hover:bg-red-500/10 disabled:opacity-50 focus-ring"
            >
              <ArrowClockwise size={12} weight="bold" aria-hidden="true" />
              Retry
            </button>
          )}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
        className="flex items-end gap-2"
      >
        <label htmlFor={inputId} className="sr-only">
          Ask the AI Mentor
        </label>
        <textarea
          id={inputId}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send(draft);
            }
          }}
          placeholder={MENTOR_INPUT_PLACEHOLDER}
          rows={1}
          disabled={isPending}
          className="max-h-28 flex-1 resize-none rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-caption text-[var(--label-primary)] placeholder:text-[var(--label-tertiary)] focus:border-[var(--accent)]/40 focus:outline-none disabled:opacity-60"
        />
        <motion.button
          type="submit"
          disabled={isPending || !draft.trim()}
          aria-label="Send message"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-black transition-all hover:opacity-90 disabled:opacity-40 focus-ring"
          whileTap={{ scale: 0.95 }}
        >
          <PaperPlaneRight size={16} weight="fill" aria-hidden="true" />
        </motion.button>
      </form>
    </motion.div>
  );
}
