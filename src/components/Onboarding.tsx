import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import {
  loadOnboardingRecovery,
  saveOnboardingRecovery,
  clearOnboardingRecovery,
} from '@/lib/onboardingRecovery';
import { motion, AnimatePresence } from 'motion/react';
import {
  PaperPlaneRight as Send,
  CaretRight as ChevronRight,
  Sparkle as Sparkles,
  CheckCircle as CheckCircle2,
  CircleNotch as Loader2,
  Robot,
} from '@phosphor-icons/react';
import BrandIcon from './BrandIcon';
import { cn } from '../lib/utils';
import { AuthExpiredError } from '../lib/apiClient';
import { db, serverTimestamp, handleFirestoreError, OperationType, apiFetch } from '../firebase';
import { doc, getDoc, runTransaction } from 'firebase/firestore';
import Confetti from './Confetti';
import {
  ONBOARDING_IN_PROGRESS,
  OnboardingConflictError,
  type OnboardingAnswers,
  type OnboardingBrandKit,
} from '@/lib/onboardingState';
import MysticalNicheSparks, { NicheSpark, NicheSparksData } from './MysticalNicheSparks';

interface OnboardingProps {
  // Phase 1: async so the app can ensure the saved First Dollar journey
  // exists (first_dollar_journeys/{uid}) before the modal closes into Today.
  onComplete: (answers?: OnboardingAnswers, kit?: OnboardingBrandKit) => Promise<void>;
  isCurrent: () => boolean;
  user: any;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface Summary {
  niche: string;
  audience: string;
  vibe: string;
}

function repliesSummary(messages: Message[]): Summary {
  const replies = messages.filter((message) => message.role === 'user');
  return {
    niche: replies[0]?.content.replace(/^I'd love to make videos about:\s*/i, '') || '',
    audience: replies[1]?.content || '',
    vibe: replies[2]?.content || '',
  };
}

function safeSummary(value: any, messages: Message[]): Summary {
  if (
    value &&
    ['niche', 'audience', 'vibe'].every(
      (key) => typeof value[key] === 'string' && value[key].length <= 1000,
    )
  )
    return { niche: value.niche, audience: value.audience, vibe: value.vibe };
  return repliesSummary(messages);
}

/**
 * Caches the user's chosen niche spark into their local branding project profile
 * document (`projects/brand_${user.uid}`) in Firestore with `status: 'draft'`.
 * This preserves the selection across reloads and tab navigations while preventing premature modal closure.
 */
export const cacheNicheToBrandProfile = async (
  user: any,
  spark: NicheSpark,
  isCurrent: () => boolean = () => true,
) => {
  if (!user?.uid || !isCurrent()) return;
  try {
    const brandRef = doc(db, 'projects', `brand_${user.uid}`);
    const userRef = doc(db, 'users', user.uid);
    await runTransaction(db, async (transaction) => {
      if (!isCurrent()) return;
      const profile = await transaction.get(userRef);
      if (!isCurrent()) return;
      const brand = await transaction.get(brandRef);
      if (!isCurrent() || !profile.exists()) return;
      const answers = profile.data().onboardingAnswers;
      if (answers?.summary !== ONBOARDING_IN_PROGRESS || Object.keys(answers).length !== 1) return;
      if (
        brand.exists() &&
        (brand.data().userId !== user.uid || brand.data().status === 'completed')
      )
        return;
      transaction.set(
        brandRef,
        {
          userId: user.uid,
          name: spark.title?.slice(0, 95) || 'Draft Brand Profile',
          type: 'brand_kit',
          status: 'draft',
          draft: {
            niche: spark.title,
            pitch: spark.pitch || '',
            dreamViewer: spark.dreamViewer || '',
            vibe: spark.vibe || '',
            badge: spark.badge || '',
            type: spark.type || 'trending',
            cachedAt: new Date().toISOString(),
          },
          ...(!brand.exists() ? { createdAt: serverTimestamp() } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/brand_${user.uid}`);
  }
};

export default function Onboarding({ onComplete, isCurrent, user }: OnboardingProps) {
  const activityRevision = useRef(0);
  const [recovery] = useState(() => loadOnboardingRecovery(user.uid));
  const recoveredMessages = recovery?.pendingReply
    ? recovery.messages.slice(0, -1)
    : recovery?.messages;
  const recoveredInput =
    recovery?.pendingReply && recovery.messages.at(-1)?.role === 'user'
      ? recovery.messages.at(-1)?.content || ''
      : recovery?.inputValue || '';
  const [phase, setPhase] = useState<'welcome' | 'interview' | 'success' | 'generating'>(
    recovery?.phase || 'welcome',
  );
  const [messages, setMessages] = useState<Message[]>(
    recoveredMessages || [
      {
        role: 'assistant',
        content:
          "Welcome! Let's build your perfect Creator Profile together. To start, what topic or niche excites you the most for your channel?",
      },
    ],
  );
  const [inputValue, setInputValue] = useState(recoveredInput);
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(recovery?.summary || null);
  const [transitionBusy, setTransitionBusy] = useState(false);
  const [transitionError, setTransitionError] = useState('');
  const [inputError, setInputError] = useState('');
  const pendingKit = useRef<OnboardingBrandKit | null>(recovery?.pendingKit || null);
  const [storageError, setStorageError] = useState(false);
  const completed = useRef(false);
  useLayoutEffect(() => {
    if (!isCurrent() || completed.current || phase === 'welcome') return;
    const saved = saveOnboardingRecovery(user.uid, {
      phase: summary || phase === 'generating' ? 'success' : phase,
      messages,
      inputValue,
      summary,
      pendingKit: pendingKit.current,
      pendingReply: isAiTyping,
    });
    setStorageError(!saved);
  }, [user.uid, phase, messages, inputValue, summary, isAiTyping, isCurrent]);
  const useExistingProfile = useRef(false);
  const requestController = useRef(new AbortController());
  const requestOnboarding = async (url: string, options: RequestInit) => {
    const uid = user?.uid;
    const ownerIsCurrent = isCurrent;
    if (!uid || !ownerIsCurrent()) throw new DOMException('Account changed', 'AbortError');
    const response = await apiFetch(url, options, { uid, isCurrent: ownerIsCurrent });
    return response.json();
  };
  useEffect(() => {
    const controller = new AbortController();
    requestController.current = controller;
    return () => controller.abort();
  }, [user?.uid]);

  // Phase 1: every "go to Today" path funnels through onComplete, which
  // ensures the journey doc before resolving. A failure here keeps the
  // onboarding open with a retry-able error instead of stranding the user.
  const continueToToday = async () => {
    if (transitionBusy || !isCurrent()) return;
    setTransitionBusy(true);
    setTransitionError('');
    try {
      const replies = messages.filter((message) => message.role === 'user');
      const answers = summary
        ? {
            niche: summary.niche || '',
            audience: summary.audience || '',
            vibe: summary.vibe || '',
            summary: '',
          }
        : replies.length
          ? {
              niche: replies[0]?.content.replace(/^I'd love to make videos about:\s*/i, '') || '',
              audience: replies[1]?.content || '',
              vibe: replies[2]?.content || '',
              summary: '',
            }
          : undefined;
      if (answers && pendingKit.current) answers.summary = pendingKit.current.tagline || '';
      await onComplete(
        useExistingProfile.current ? undefined : answers,
        pendingKit.current || undefined,
      );
      if (isCurrent()) {
        completed.current = true;
        clearOnboardingRecovery(user.uid);
      }
    } catch (error) {
      if (!isCurrent()) return;
      if (error instanceof OnboardingConflictError) {
        pendingKit.current = null;
        useExistingProfile.current = true;
      }
      setTransitionError(
        `Your journey could not be saved. Please try again. ${error instanceof Error ? error.message : ''}`,
      );
    } finally {
      if (isCurrent()) setTransitionBusy(false);
    }
  };

  // In-Stream Conversational Muse state for blank-page paralysis
  const [sparksData, setSparksData] = useState<NicheSparksData | null>(null);
  const [isLoadingSparks, setIsLoadingSparks] = useState(false);
  const [showSparks, setShowSparks] = useState(false);
  const [hasTriggeredSparks, setHasTriggeredSparks] = useState(false);
  const [selectedSparkTitle, setSelectedSparkTitle] = useState<string | null>(null);
  const [restoredFromDraft, setRestoredFromDraft] = useState<string | null>(null);
  const [idleSeconds, setIdleSeconds] = useState(0);

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const sparksTopRef = useRef<HTMLDivElement>(null);

  // Automatically restore previously cached niche from brand profile if user refreshed
  useEffect(() => {
    let isMounted = true;
    const revision = activityRevision.current;
    const restorePersistedNiche = async () => {
      if (!user?.uid || recovery || !isMounted || !isCurrent()) return;
      try {
        const brandRef = doc(db, 'projects', `brand_${user.uid}`);
        if (!isMounted || !isCurrent()) return;
        const snap = await getDoc(brandRef);
        if (!isMounted || !isCurrent() || activityRevision.current !== revision) return;
        if (snap.exists()) {
          const projectData = snap.data();
          if (projectData.status === 'draft' && projectData.draft?.niche) {
            const draft = projectData.draft;
            setSelectedSparkTitle(draft.niche);
            setRestoredFromDraft(draft.niche);
            setPhase('interview');
            setMessages([
              {
                role: 'assistant',
                content:
                  "Welcome! Let's build your perfect Creator Profile together. To start, what topic or niche excites you the most for your channel?",
              },
              {
                role: 'user',
                content: `I'd love to make videos about: ${draft.niche}`,
              },
              {
                role: 'assistant',
                content: `Welcome back! We've restored your chosen direction: "${draft.niche}". Next, who is your dream audience or target viewer?`,
              },
            ]);
          }
        }
      } catch (error) {
        if (isMounted && isCurrent())
          console.warn('Could not restore cached branding project draft:', error);
      }
    };
    restorePersistedNiche();
    return () => {
      isMounted = false;
    };
  }, [user?.uid]);

  // Automatically scroll chat container intelligently
  useEffect(() => {
    if (showSparks && sparksTopRef.current && chatContainerRef.current) {
      // Small timeout allows framer-motion entry animation to paint and stabilize height
      const timer = setTimeout(() => {
        const container = chatContainerRef.current;
        const element = sparksTopRef.current;
        if (container && element) {
          const containerRect = container.getBoundingClientRect();
          const elementRect = element.getBoundingClientRect();
          const relativeTop = elementRect.top - containerRect.top + container.scrollTop;
          container.scrollTo({
            top: Math.max(0, relativeTop - 12),
            behavior: 'smooth',
          });
        }
      }, 100);
      return () => clearTimeout(timer);
    } else if (!showSparks) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isAiTyping, showSparks, sparksData]);

  // Monitor idle hesitation on Question 1 (60 seconds)
  useEffect(() => {
    if (phase !== 'interview' || messages.length > 1 || hasTriggeredSparks) {
      return;
    }

    // If user is actively typing, don't interrupt them
    if (inputValue.trim().length > 0) {
      return;
    }

    const timer = setInterval(() => {
      setIdleSeconds((prev) => {
        const next = prev + 1;
        if (next >= 60 && !hasTriggeredSparks) {
          triggerSparks();
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [phase, messages.length, hasTriggeredSparks, inputValue]);

  const triggerSparks = async () => {
    if (!isCurrent()) return;
    setHasTriggeredSparks(true);
    setShowSparks(true);
    setIsLoadingSparks(true);
    try {
      const res = await requestOnboarding('/api/onboarding/niche-sparks', {
        signal: requestController.current.signal,
      });
      if (!isCurrent()) return;
      if (res && res.sparks) {
        setSparksData(res);
      }
    } catch (err) {
      if (!isCurrent()) return;
      if (err instanceof AuthExpiredError) {
        setShowSparks(false);
        return;
      }
      console.warn('Sparks fetch error:', err);
      setSparksData({
        museMessage:
          "Take a breath—day zero is the hardest step because the canvas is blank. You don't have to guess: here are high-momentum niches thriving right now.",
        sparks: [
          {
            type: 'trending',
            badge: 'Trending Today',
            title: 'AI Workflows for Solo Creators',
            pitch:
              'Creators are booming by breaking down simple prompts, free AI tools, and everyday productivity shortcuts.',
            dreamViewer: 'Freelancers, students & creators saving time',
            vibe: 'Clear, actionable, and exciting',
          },
          {
            type: 'underserved',
            badge: 'Underserved Goldmine',
            title: 'Micro-Budget Studio Gear Reviews',
            pitch:
              'Massive search volume with low competition: testing budget $30 microphones and smartphone lighting setups.',
            dreamViewer: 'Beginner creators who want quality without spending thousands',
            vibe: 'Honest, resourceful, and grounded',
          },
          {
            type: 'trending',
            badge: 'High Growth',
            title: 'Cozy Tech & Mindful Productivity',
            pitch:
              'Audiences fatigued by hustle culture are loving desk setups, calm focus sessions, and intentional tech.',
            dreamViewer: 'Remote workers and students craving peace',
            vibe: 'Calm, aesthetic, and supportive',
          },
        ],
      });
    } finally {
      setIsLoadingSparks(false);
    }
  };

  const handleSelectSpark = async (spark: NicheSpark) => {
    if (isAiTyping || !isCurrent()) return;
    if (spark.title.length > 1000) {
      setInputError(
        'That suggestion exceeds 1000 characters. Please choose another or type a shorter response.',
      );
      return;
    }
    setInputError('');
    setSelectedSparkTitle(spark.title);

    // Automatically cache the selected niche into the user's branding project profile in Firestore
    cacheNicheToBrandProfile(user, spark, isCurrent);

    // Smoothly dismiss the sparks card after brief affirmation
    const dismissTimer = setTimeout(() => {
      setShowSparks(false);
    }, 1000);

    // Send selected niche spark as user's response
    const userText = `I'd love to make videos about: ${spark.title}`;
    const updatedMessages: Message[] = [...messages, { role: 'user', content: userText }];
    setMessages(updatedMessages);
    setIsAiTyping(true);

    try {
      const data = await requestOnboarding('/api/onboarding/chat', {
        method: 'POST',
        signal: requestController.current.signal,
        body: JSON.stringify({ messages: updatedMessages }),
      });
      if (!isCurrent()) return;

      if (data?.message) {
        setMessages((prev) => [...prev, { role: 'assistant', content: data.message }]);
      }

      if (data?.isComplete) {
        setSummary(safeSummary(data.summary, updatedMessages));
        setTimeout(() => {
          setPhase('success');
        }, 2200);
      }
    } catch (error) {
      if (!isCurrent()) return;
      if (error instanceof AuthExpiredError) {
        clearTimeout(dismissTimer);
        setMessages(messages);
        setShowSparks(true);
        setInputError('Sign in again, then select your idea to retry.');
        return;
      }
      console.warn(
        'Network issue during onboarding chat after selecting spark, using local fallback:',
        error,
      );
      // Fallback message to prevent conversational freezing
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Fantastic choice! Focusing on "${spark.title}" is a winning angle. Who is your dream viewer or target audience for these videos?`,
        },
      ]);
    } finally {
      setIsAiTyping(false);
    }
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isAiTyping || !isCurrent()) return;

    const userText = inputValue.trim();
    if (userText.length > 1000) {
      setInputError('Please shorten your response to 1000 characters or fewer before sending.');
      return;
    }
    setInputError('');
    setInputValue('');

    // Add user message
    const updatedMessages: Message[] = [...messages, { role: 'user', content: userText }];
    setMessages(updatedMessages);
    setIsAiTyping(true);

    try {
      const data = await requestOnboarding('/api/onboarding/chat', {
        method: 'POST',
        signal: requestController.current.signal,
        body: JSON.stringify({ messages: updatedMessages }),
      });
      if (!isCurrent()) return;

      // Add AI reply
      if (data?.message) {
        setMessages((prev) => [...prev, { role: 'assistant', content: data.message }]);
      }

      if (data?.isComplete) {
        setSummary(safeSummary(data.summary, updatedMessages));
        // Transition after a brief delay so they see the final message
        setTimeout(() => {
          setPhase('success');
        }, 2200);
      }
    } catch (error) {
      if (!isCurrent()) return;
      if (error instanceof AuthExpiredError) {
        setMessages(messages);
        setInputValue(userText);
        setInputError('Sign in again, then send your reply to retry.');
        return;
      }
      console.warn('Network issue during onboarding chat, using local fallback:', error);
      const userCount = updatedMessages.filter((m) => m.role === 'user').length;
      if (userCount === 1) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content:
              'The AI is unavailable, but your reply is kept. Who is your dream audience or target viewer?',
          },
        ]);
      } else if (userCount === 2) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content:
              'Got it! That gives us a really clear target. Lastly, what should the style and mood of your content feel like? (e.g., friendly and easy to follow, calm and aesthetic, or energetic and bold?)',
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content:
              "Fantastic! I have all the details needed to architect your custom Creator Profile. Click 'Build My Brand Kit' below!",
          },
        ]);
        setSummary(repliesSummary(updatedMessages));
        setTimeout(() => {
          setPhase('success');
        }, 2200);
      }
    } finally {
      setIsAiTyping(false);
    }
  };

  const handleBuildBrandKit = async () => {
    if (!isCurrent()) return;
    setPhase('generating');
    try {
      // 1. Call `/api/onboarding/generate-brand` with the gathered info
      const kit = await requestOnboarding('/api/onboarding/generate-brand', {
        method: 'POST',
        signal: requestController.current.signal,
        body: JSON.stringify({
          niche: summary?.niche || '',
          audience: summary?.audience || '',
          vibe: summary?.vibe || '',
        }),
      });

      if (!isCurrent()) return;
      if (kit.tagline != null && (typeof kit.tagline !== 'string' || kit.tagline.length > 1000)) {
        throw new Error(
          'The generated tagline exceeds 1000 characters. Please retry or continue without it.',
        );
      }
      // Keep the generated kit for an exact retry if journey or transaction fails.
      pendingKit.current = kit;
      saveOnboardingRecovery(user.uid, {
        phase: 'success',
        messages,
        inputValue,
        summary,
        pendingKit: kit,
        pendingReply: false,
      });
      await onComplete(
        {
          niche: summary?.niche || '',
          audience: summary?.audience || '',
          vibe: summary?.vibe || '',
          summary: kit.tagline || '',
        },
        kit,
      );
      if (isCurrent()) {
        completed.current = true;
        clearOnboardingRecovery(user.uid);
      }
    } catch (error) {
      if (!isCurrent()) return;
      if (error instanceof OnboardingConflictError) {
        pendingKit.current = null;
        useExistingProfile.current = true;
      }
      console.error('Error generating brand kit during onboarding:', error);
      setTransitionError(
        `Could not finish the brand kit. You can still go to Today. ${error instanceof Error ? error.message : ''}`,
      );
      setPhase('success');
    }
  };

  // Progress calculations based on user replies
  const userMessagesCount = messages.filter((m) => m.role === 'user').length;
  const progressPercent = Math.min(100, Math.round((userMessagesCount / 3) * 100));

  return (
    <div
      onClickCapture={() => {
        activityRevision.current++;
      }}
      onChangeCapture={() => {
        activityRevision.current++;
      }}
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-12 overflow-hidden"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/60 backdrop-blur-3xl"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 30 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 30 }}
        transition={{ type: 'spring', damping: 26, stiffness: 190 }}
        className="relative w-full max-w-4xl bg-[var(--bg-secondary)] rounded-[40px] shadow-2xl overflow-hidden flex flex-col md:flex-row h-full max-h-[92vh] md:max-h-[720px] lg:max-h-[760px] border border-white/10"
      >
        {/* Left Side: Visual Guide / Status Panel */}
        <div className="hidden md:flex md:w-[280px] lg:w-[320px] shrink-0 relative bg-black/40 flex-col justify-between p-6 lg:p-8 border-r border-white/5 overflow-y-auto">
          {/* Subtle decorative glow */}
          <div className="absolute -top-24 -left-24 w-48 h-48 bg-[var(--accent)] rounded-full filter blur-[100px] opacity-20 pointer-events-none" />

          <div className="z-10 space-y-4 lg:space-y-6">
            <div className="p-2.5 lg:p-3 bg-white/10 backdrop-blur-xl rounded-2xl border border-white/10 w-fit">
              <BrandIcon size={26} className="text-white animate-pulse" />
            </div>

            <div className="space-y-2">
              <span className="text-[10px] lg:text-[11px] font-bold uppercase tracking-[0.2em] text-white/40 block">
                Creator Profile
              </span>
              <h3 className="text-lg lg:text-xl font-serif font-semibold text-white tracking-tight leading-snug">
                Architect Your Identity
              </h3>
              <p className="text-xs lg:text-[13px] text-white/60 leading-relaxed font-normal">
                We're tailoring a unique channel voice, customized color palette, templates, and
                script generators just for you.
              </p>
            </div>
          </div>

          <div className="z-10 space-y-3 lg:space-y-4 pt-4">
            <div className="flex justify-between items-end">
              <span className="text-xs font-semibold text-white/40">Profile Setup</span>
              <span className="text-xs font-bold text-white/80">{progressPercent}% Done</span>
            </div>
            <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-[var(--accent)]"
                initial={{ width: '0%' }}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
              />
            </div>

            <div className="flex gap-2">
              <div
                className={cn(
                  'w-2 h-2 rounded-full transition-colors duration-500',
                  phase === 'welcome' ? 'bg-white' : 'bg-white/20',
                )}
              />
              <div
                className={cn(
                  'w-2 h-2 rounded-full transition-colors duration-500',
                  phase === 'interview' ? 'bg-white' : 'bg-white/20',
                )}
              />
              <div
                className={cn(
                  'w-2 h-2 rounded-full transition-colors duration-500',
                  phase === 'success' || phase === 'generating' ? 'bg-white' : 'bg-white/20',
                )}
              />
            </div>
          </div>
        </div>

        {/* Right Side: Interactive Panel */}
        <div className="flex-1 flex flex-col min-w-0 bg-[var(--bg-secondary)] relative h-full overflow-y-auto">
          {storageError && (
            <p role="alert" className="p-3 text-sm text-red-300">
              Browser draft storage is unavailable. Your answers can survive sign-in in this tab,
              but copy them before reloading or closing it.
            </p>
          )}
          <AnimatePresence mode="wait">
            {/* WELCOME PHASE */}
            {phase === 'welcome' && (
              <motion.div
                key="welcome"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.4 }}
                className="flex-1 flex flex-col p-8 sm:p-14 space-y-8"
              >
                <div className="space-y-4">
                  <h1 className="font-serif text-[42px] sm:text-[48px] font-semibold tracking-[-0.025em] leading-[1.1] text-balance">
                    Let's Build Your Channel Style
                  </h1>
                  <p className="text-[18px] sm:text-[20px] text-[var(--label-secondary)] leading-relaxed font-medium">
                    Skip the blank-page paralysis. Speak with our AI Brand Architect to discover
                    your ideal niche, audience, and creative style in seconds.
                  </p>
                </div>

                <div className="pt-4">
                  <button
                    onClick={() => setPhase('interview')}
                    className="ios-button ios-button-filled w-full h-14 text-[17px] font-semibold"
                  >
                    Let's Begin!
                    <ChevronRight size={22} strokeWidth={2} />
                  </button>

                  <button
                    onClick={continueToToday}
                    disabled={transitionBusy}
                    className="ios-button ios-button-tinted w-full h-14 mt-3 text-[15px] font-medium text-[var(--label-secondary)] border-0 bg-transparent"
                  >
                    {transitionBusy ? 'Opening Today…' : 'Go to Today without a brand kit'}
                  </button>
                  {transitionError && (
                    <p role="alert" className="mt-3 text-sm text-red-300">
                      {transitionError}
                    </p>
                  )}
                </div>
              </motion.div>
            )}

            {/* INTERVIEW CHAT PHASE */}
            {phase === 'interview' && (
              <motion.div
                key="interview"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.4 }}
                className="flex-1 flex flex-col h-full overflow-hidden"
              >
                {/* Header of Chat */}
                <div className="px-6 py-4 border-b border-[var(--separator)] flex items-center justify-between bg-[var(--bg-tertiary)]/50 backdrop-blur-md">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[var(--accent)]/10 rounded-xl flex items-center justify-center text-[var(--accent)]">
                      <Robot size={22} weight="duotone" />
                    </div>
                    <div>
                      <h4 className="text-[15px] font-semibold">AI Brand Architect</h4>
                      <span className="text-[11px] font-medium text-[var(--label-secondary)] block">
                        Online • Creator Interview
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={transitionBusy}
                    onClick={continueToToday}
                    className="text-xs font-semibold text-[var(--accent)] hover:underline"
                  >
                    {transitionBusy ? 'Opening…' : 'Go to Today'}
                  </button>
                  {restoredFromDraft && (
                    <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs font-medium">
                      <Sparkles size={13} weight="fill" className="text-amber-300 animate-pulse" />
                      <span className="truncate max-w-[180px]">Restored: {restoredFromDraft}</span>
                    </div>
                  )}
                </div>

                {/* Chat Area */}
                <div
                  ref={chatContainerRef}
                  className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar"
                >
                  {messages.map((msg, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                      className={cn(
                        'flex w-full',
                        msg.role === 'user' ? 'justify-end' : 'justify-start',
                      )}
                    >
                      <div
                        className={cn(
                          'max-w-[85%] rounded-[22px] px-5 py-3.5 text-[15px] leading-relaxed font-medium shadow-sm',
                          msg.role === 'user'
                            ? 'bg-[var(--accent)] text-[var(--brand-on-accent)] rounded-br-[4px]'
                            : 'bg-[var(--bg-tertiary)] text-[var(--label-primary)] rounded-bl-[4px]',
                        )}
                      >
                        {msg.content}
                      </div>
                    </motion.div>
                  ))}

                  {/* Scroll Anchor to ensure sparks are never decapitated */}
                  <div ref={sparksTopRef} className="scroll-mt-4" />

                  {/* In-Stream Conversational Muse Sparks (Option 3) */}
                  <AnimatePresence>
                    {(showSparks || isLoadingSparks) && (
                      <MysticalNicheSparks
                        data={sparksData}
                        isLoading={isLoadingSparks}
                        onSelectSpark={handleSelectSpark}
                        onRefresh={triggerSparks}
                        onDismiss={() => setShowSparks(false)}
                        selectedSparkTitle={selectedSparkTitle}
                        disabled={isAiTyping || messages.length > 1}
                      />
                    )}
                  </AnimatePresence>

                  {isAiTyping && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex justify-start"
                    >
                      <div className="bg-[var(--bg-tertiary)] text-[var(--label-secondary)] rounded-[22px] rounded-bl-[4px] px-5 py-3.5 flex items-center gap-2">
                        <span
                          className="w-1.5 h-1.5 bg-[var(--label-secondary)] rounded-full animate-bounce"
                          style={{ animationDelay: '0ms' }}
                        />
                        <span
                          className="w-1.5 h-1.5 bg-[var(--label-secondary)] rounded-full animate-bounce"
                          style={{ animationDelay: '150ms' }}
                        />
                        <span
                          className="w-1.5 h-1.5 bg-[var(--label-secondary)] rounded-full animate-bounce"
                          style={{ animationDelay: '300ms' }}
                        />
                      </div>
                    </motion.div>
                  )}

                  <div ref={chatEndRef} />
                </div>

                {/* Hesitation Helper Pill above input */}
                {messages.length === 1 && !showSparks && (
                  <div className="px-6 py-2 border-t border-[var(--separator)]/50 bg-[var(--bg-tertiary)]/20 flex items-center justify-between text-xs">
                    <button
                      onClick={triggerSparks}
                      className="group inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-400/20 text-[11px] font-medium transition-all active:scale-95"
                    >
                      <Sparkles
                        size={12}
                        weight="fill"
                        className="text-amber-300 group-hover:rotate-12 transition-transform"
                      />
                      <span>Blank page? Tap for trending niche sparks</span>
                      {idleSeconds > 0 && idleSeconds < 60 && (
                        <span className="text-[10px] text-purple-300/60 font-mono">
                          ({60 - idleSeconds}s)
                        </span>
                      )}
                    </button>
                    <span className="text-[10px] text-[var(--label-secondary)]/60 hidden sm:inline">
                      Auto-summons after 60s hesitation
                    </span>
                  </div>
                )}

                {transitionError && (
                  <p role="alert" className="px-6 py-2 text-sm text-red-300">
                    {transitionError}
                  </p>
                )}
                {inputError && (
                  <p role="alert" className="px-6 py-2 text-sm text-red-300">
                    {inputError}
                  </p>
                )}
                {/* Input Bar */}
                <div className="p-4 border-t border-[var(--separator)] bg-[var(--bg-tertiary)]/30 backdrop-blur-md flex gap-2 items-center">
                  <input
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSendMessage();
                    }}
                    placeholder="Type your response here..."
                    disabled={isAiTyping}
                    className="flex-1 bg-[var(--bg-secondary)] border border-[var(--separator)] rounded-2xl px-4 py-3 text-[15px] focus:outline-none focus:border-[var(--accent)] transition-colors text-[var(--label-primary)] disabled:opacity-60"
                  />
                  <button
                    onClick={handleSendMessage}
                    disabled={!inputValue.trim() || isAiTyping}
                    className="w-12 h-12 bg-[var(--accent)] text-[var(--brand-on-accent)] rounded-2xl flex items-center justify-center hover:opacity-90 active:scale-95 transition-all disabled:opacity-40 disabled:scale-100 flex-shrink-0"
                  >
                    <Send size={18} weight="bold" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* SUCCESS PHASE */}
            {phase === 'success' && (
              <motion.div
                key="success"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4 }}
                className="flex-1 flex flex-col p-8 sm:p-14 space-y-8"
              >
                <Confetti count={100} />
                <div className="space-y-3">
                  <div className="w-14 h-14 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center mb-2">
                    <CheckCircle2 size={32} weight="duotone" />
                  </div>
                  <h2 className="font-serif text-[36px] sm:text-[40px] font-semibold tracking-[-0.020em] leading-tight">
                    {summary?.niche && summary?.audience && summary?.vibe
                      ? 'Your Profile is Ready!'
                      : 'Your Profile is Incomplete'}
                  </h2>
                  <p className="text-[16px] text-[var(--label-secondary)] leading-relaxed font-medium">
                    {summary?.niche && summary?.audience && summary?.vibe
                      ? "Here's a summary of what we've discovered:"
                      : 'Some details are missing. You can continue to Today with the information provided.'}
                  </p>
                </div>

                <div className="bg-[var(--bg-tertiary)] rounded-2xl border border-[var(--separator)] p-6 space-y-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--label-secondary)]">
                      Niche / Topic
                    </span>
                    <p className="text-[16px] font-semibold mt-0.5 text-[var(--label-primary)]">
                      {summary?.niche}
                    </p>
                  </div>
                  <div className="border-t border-[var(--separator)] pt-4">
                    <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--label-secondary)]">
                      Dream Viewers
                    </span>
                    <p className="text-[16px] font-semibold mt-0.5 text-[var(--label-primary)]">
                      {summary?.audience}
                    </p>
                  </div>
                  <div className="border-t border-[var(--separator)] pt-4">
                    <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--label-secondary)]">
                      Channel Vibe
                    </span>
                    <p className="text-[16px] font-semibold mt-0.5 text-[var(--label-primary)]">
                      {summary?.vibe}
                    </p>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    onClick={continueToToday}
                    disabled={transitionBusy}
                    className="ios-button ios-button-filled w-full h-14 text-[17px] font-semibold"
                  >
                    {transitionBusy ? 'Opening Today…' : 'Continue to Today'}
                    <ChevronRight size={22} strokeWidth={2} className="ml-2" />
                  </button>
                  <button
                    onClick={handleBuildBrandKit}
                    disabled={transitionBusy || useExistingProfile.current}
                    className="ios-button ios-button-tinted w-full h-12 mt-3 text-sm font-semibold"
                  >
                    Build my channel style first
                    <Sparkles size={17} weight="fill" className="ml-2" />
                  </button>
                  {transitionError && (
                    <p role="alert" className="mt-3 text-sm text-red-300">
                      {transitionError}
                    </p>
                  )}
                </div>
              </motion.div>
            )}

            {/* GENERATING LOAD SCREEN */}
            {phase === 'generating' && (
              <motion.div
                key="generating"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex-1 flex flex-col items-center p-8 sm:p-14 space-y-6"
              >
                <div className="relative">
                  <div className="absolute inset-0 bg-[var(--accent)] rounded-full filter blur-xl opacity-25 animate-pulse" />
                  <Loader2 size={48} className="text-[var(--accent)] animate-spin relative z-10" />
                </div>

                <div className="text-center space-y-2">
                  <h3 className="font-serif text-2xl font-semibold tracking-tight text-[var(--label-primary)]">
                    Architecting Your Channel Style
                  </h3>
                  <p className="text-[15px] text-[var(--label-secondary)] max-w-sm mx-auto font-medium leading-relaxed">
                    Analyzing niche patterns, compiling target palettes, drafting custom script
                    hooks and choosing matching typography...
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
