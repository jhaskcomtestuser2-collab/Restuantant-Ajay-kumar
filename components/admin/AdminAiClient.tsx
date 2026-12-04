"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BrandLogo from "@/components/BrandLogo";
import type { AiLivePulse } from "@/lib/ai-analyst";
import { AnalystIcon, VoiceOrb } from "./AnalystVisuals";
import styles from "./AdminAiClient.module.css";

type JarvisState = "idle" | "listening" | "thinking" | "speaking" | "paused";

type BrowserSpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; [idx: number]: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

const READY_HINT = "Start with your voice, or type a question.";

const DEFAULT_SUGGESTIONS = [
  "Give me today's sales, expenses, net profit and active tables",
  "Which dishes are top selling and which had zero orders this month?",
  "Who are my top VIP customers and what coupons are active?",
  "Check pending kitchen orders, service requests and unpaid bills",
];

function promptTopic(question: string) {
  if (/kitchen|service requests?|unpaid|booking/i.test(question)) return { title: "Operations", icon: "kitchen", color: "amber" } as const;
  if (/dishes|dish|selling|menu|veg|unsold/i.test(question)) return { title: "Menu performance", icon: "menu", color: "peach" } as const;
  if (/customers?|guests?|coupons?|reviews?/i.test(question)) return { title: "Guest insights", icon: "guests", color: "violet" } as const;
  if (/sales|revenue|profit|expenses?|payments?/i.test(question)) return { title: "Financial overview", icon: "sales", color: "mint" } as const;
  return { title: "Restaurant insights", icon: "spark", color: "violet" } as const;
}

export default function AdminAiClient({
  staffName,
  restaurantName,
}: {
  staffName: string;
  staffEmail: string;
  restaurantName: string;
}) {
  const router = useRouter();
  const [jarvisState, setJarvisState] = useState<JarvisState>("idle");
  const [suggestions, setSuggestions] = useState<string[]>(DEFAULT_SUGGESTIONS);
  const [speechLang, setSpeechLang] = useState<"en-IN" | "hi-IN">("en-IN");
  const [micSupported, setMicSupported] = useState(true);
  const [showTextBar, setShowTextBar] = useState(false);
  const [typedQuestion, setTypedQuestion] = useState("");
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [statusNote, setStatusNote] = useState(READY_HINT);
  const [showAnswer, setShowAnswer] = useState(true);
  const [reply, setReply] = useState<{ question: string; answer: string; sources: string[]; timing: string } | null>(null);
  const questionHistory = useRef<string[]>([]);
  const [pendingQuestion, setPendingQuestion] = useState("");
  const [errorNote, setErrorNote] = useState<string | null>(null);

  const textInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const isListeningRef = useRef(false);
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const restartTimerRef = useRef<number | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const meterDecayTimerRef = useRef<number | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const fallbackSpeechRef = useRef(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const voiceRequest = useRef<AbortController | null>(null);
  const jarvisStateRef = useRef<JarvisState>("idle");

  useEffect(() => {
    jarvisStateRef.current = jarvisState;
  }, [jarvisState]);

  const stopMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (meterDecayTimerRef.current !== null) {
      window.clearTimeout(meterDecayTimerRef.current);
      meterDecayTimerRef.current = null;
    }
    setVoiceLevel(0);
  }, []);

  const stopBrowserRecognition = useCallback((abortOnly = false) => {
    isListeningRef.current = false;
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec.onend = null;
      rec.onerror = null;
      rec.onresult = null;
      rec.onspeechend = null;
      try {
        if (abortOnly) rec.abort();
        else rec.stop();
      } catch {
        // Ignore already-stopped errors
      }
    }
    stopMeter();
  }, [stopMeter]);

  const stopAllSpeech = useCallback(() => {
    voiceRequest.current?.abort();
    voiceRequest.current = null;
    stopMeter();
    fallbackSpeechRef.current = false;
    if (utteranceRef.current) {
      utteranceRef.current.onend = null;
      utteranceRef.current.onerror = null;
      utteranceRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.onplay = null;
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, [stopMeter]);

  const startSimulatedMeter = useCallback(() => {
    stopMeter();
    let t = 0;
    const tick = () => {
      if (jarvisStateRef.current !== "speaking") {
        setVoiceLevel(0);
        return;
      }
      t += 0.22;
      const level = 0.28 + Math.abs(Math.sin(t) * Math.cos(t * 0.7)) * 0.72;
      setVoiceLevel(level);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [stopMeter]);

  const speakWithBrowserFallback = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setJarvisState("idle");
        setStatusNote("Audio is unavailable. Use Show answer below to read the reply.");
        return;
      }
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/\*\*(.*?)\*\*/g, "$1").replace(/₹\s*/g, "rupees ");
      const utterance = new SpeechSynthesisUtterance(cleaned);
      utteranceRef.current = utterance;
      utterance.lang = speechLang;
      utterance.rate = 1.03;
      fallbackSpeechRef.current = true;
      setJarvisState("speaking");
      setStatusNote("Playing your answer aloud.");
      startSimulatedMeter();

      utterance.onend = () => {
        fallbackSpeechRef.current = false;
        stopMeter();
        setJarvisState("idle");
        setStatusNote(READY_HINT);
      };
      utterance.onerror = () => {
        fallbackSpeechRef.current = false;
        stopMeter();
        setJarvisState("idle");
        setStatusNote("Voice playback is unavailable. Use Show answer below to read the reply.");
      };
      window.speechSynthesis.speak(utterance);
    },
    [speechLang, startSimulatedMeter, stopMeter],
  );

  const startAudioAnalyser = useCallback(
    (audio: HTMLAudioElement) => {
      stopMeter();
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) {
          startSimulatedMeter();
          return;
        }
        const ctx = audioCtxRef.current ?? new AudioCtx();
        audioCtxRef.current = ctx;
        if (ctx.state === "suspended") {
          void ctx.resume();
        }
        const source = ctx.createMediaElementSource(audio);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        analyser.connect(ctx.destination);
        const bins = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (jarvisStateRef.current !== "speaking" || audio.paused) {
            setVoiceLevel(0);
            return;
          }
          analyser.getByteFrequencyData(bins);
          let sum = 0;
          for (let i = 0; i < bins.length; i++) sum += bins[i];
          const avg = sum / bins.length / 180;
          setVoiceLevel(Math.min(1, Math.max(0.08, avg)));
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        startSimulatedMeter();
      }
    },
    [startSimulatedMeter, stopMeter],
  );

  const playAudioBlob = useCallback(
    async (blob: Blob, answerText: string) => {
      stopAllSpeech();
      const objectUrl = URL.createObjectURL(blob);
      audioUrlRef.current = objectUrl;
      const audio = new Audio(objectUrl);
      audioRef.current = audio;
      fallbackSpeechRef.current = false;

      audio.onplay = () => {
        setJarvisState("speaking");
        setStatusNote("Playing your answer aloud.");
        startAudioAnalyser(audio);
      };
      audio.onpause = () => {
        if (!audio.ended && jarvisStateRef.current === "paused") {
          stopMeter();
        }
      };
      audio.onended = () => {
        stopAllSpeech();
        setJarvisState("idle");
        setStatusNote(READY_HINT);
      };
      const useFallback = () => {
        if (audioRef.current !== audio) return;
        stopAllSpeech();
        speakWithBrowserFallback(answerText);
      };
      audio.onerror = useFallback;
      await audio.play().catch(useFallback);
    },
    [speakWithBrowserFallback, startAudioAnalyser, stopAllSpeech, stopMeter],
  );

  const togglePauseResume = useCallback(() => {
    const state = jarvisStateRef.current;

    if (audioRef.current) {
      if (state === "speaking" && !audioRef.current.paused) {
        audioRef.current.pause();
        stopMeter();
        setJarvisState("paused");
        setStatusNote("Resume when you’re ready.");
        return;
      }
      if (state === "paused" && audioRef.current.paused) {
        setJarvisState("speaking");
        setStatusNote("Playing your answer aloud.");
        void audioRef.current.play().catch(() => {
          setJarvisState("paused");
          setStatusNote("Playback could not resume. Your written answer is available below.");
        });
        return;
      }
    }

    if (fallbackSpeechRef.current && typeof window !== "undefined" && "speechSynthesis" in window) {
      if (state === "speaking") {
        window.speechSynthesis.pause();
        stopMeter();
        setJarvisState("paused");
        setStatusNote("Resume when you’re ready.");
      } else if (state === "paused") {
        window.speechSynthesis.resume();
        setJarvisState("speaking");
        setStatusNote("Playing your answer aloud.");
        startSimulatedMeter();
      }
    }
  }, [startSimulatedMeter, stopMeter]);

  const askJarvis = useCallback(
    async (rawQuestion: string) => {
      const question = rawQuestion.trim();
      if (!question || requestRef.current) return;

      const request = new AbortController();
      requestRef.current = request;
      stopAllSpeech();
      setErrorNote(null);
      setPendingQuestion(question);
      setJarvisState("thinking");
      setStatusNote("Checking your restaurant data and preparing a reply.");

      try {
        const res = await fetch("/api/admin/ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: request.signal,
          body: JSON.stringify({ question, includeAudio: false,
            history: questionHistory.current.map(content => ({ role: "user", content })),
          }),
        });

        if (res.status === 401 || res.status === 403) {
          router.push("/auth?redirect=/admin/ai");
          return;
        }

        const data = (await res.json()) as {
          answer?: string;
          error?: string;
          sourcesQueried?: string[];
          followUpQuestions?: string[];
          timings?: { analysisMs: number; ttsMs: number; totalMs: number };
        };
        if (!res.ok) throw new Error(data.error || "Could not query database");

        if (Array.isArray(data.followUpQuestions) && data.followUpQuestions.length > 0) {
          setSuggestions(data.followUpQuestions.slice(0, 4));
        }
        const answerText = data.answer?.trim();
        if (!answerText) throw new Error("Jarvis returned an empty answer. Please try again.");
        questionHistory.current = data.sourcesQueried?.length ? [...questionHistory.current, question].slice(-4) : [];
        setReply({
          question, answer: answerText, sources: data.sourcesQueried ?? [],
          timing: data.timings ? `Analysis ${(data.timings.analysisMs / 1000).toFixed(1)}s` : "",
        });
        setJarvisState("idle");
        setStatusNote("Answer ready. Preparing voice playback.");
        const voice = new AbortController();
        voiceRequest.current = voice;
        void fetch("/api/admin/ai/tts", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: answerText.slice(0, 650) }),
          signal: AbortSignal.any([voice.signal, AbortSignal.timeout(5000)]),
        }).then(async response => {
          if (!response.ok) throw new Error("Voice unavailable");
          const blob = await response.blob();
          if (!voice.signal.aborted) await playAudioBlob(blob, answerText);
        }).catch(() => {
          if (!voice.signal.aborted) speakWithBrowserFallback(answerText);
        });
      } catch (err) {
        if (request.signal.aborted) return;
        setJarvisState("idle");
        const msg = err instanceof Error ? err.message : "Failed to reach database";
        setErrorNote(msg);
        setStatusNote(READY_HINT);
      } finally {
        if (requestRef.current === request) {
          requestRef.current = null;
          setPendingQuestion("");
        }
      }
    },
    [playAudioBlob, router, speakWithBrowserFallback, stopAllSpeech],
  );

  const submitCapturedSpeech = useCallback(() => {
    if (!isListeningRef.current) return;
    const captured = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim();
    stopBrowserRecognition(false);
    if (captured) {
      void askJarvis(captured);
    } else {
      setJarvisState("idle");
      setErrorNote("No speech heard. Check your mic input and try speaking again.");
      setStatusNote(READY_HINT);
    }
  }, [askJarvis, stopBrowserRecognition]);

  const toggleMic = useCallback(() => {
    // If already listening, stop and submit the captured speech immediately
    if (isListeningRef.current) {
      submitCapturedSpeech();
      return;
    }

    stopAllSpeech();
    setErrorNote(null);

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setErrorNote("Voice input is unavailable. Select Type a question to continue.");
      return;
    }

    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    isListeningRef.current = true;
    setJarvisState("listening");
    setStatusNote("Speak naturally. Pause when you’re ready to send.");

    const scheduleAutoSubmit = (delayMs: number) => {
      if (silenceTimerRef.current !== null) {
        window.clearTimeout(silenceTimerRef.current);
      }
      silenceTimerRef.current = window.setTimeout(() => {
        if (!isListeningRef.current) return;
        const captured = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim();
        if (captured) {
          submitCapturedSpeech();
        }
      }, delayMs);
    };

    const launchRecognition = () => {
      if (!isListeningRef.current) return;
      try {
        const rec = new RecognitionCtor();
        rec.lang = speechLang;
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        rec.onstart = () => {
          if (isListeningRef.current) {
            setStatusNote("Speak naturally. Pause when you’re ready to send.");
          }
        };

        rec.onspeechstart = () => {
          if (isListeningRef.current) {
            setStatusNote("Pause for a moment to send your question.");
            setVoiceLevel(0.65);
          }
        };

        rec.onspeechend = () => {
          if (!isListeningRef.current) return;
          const captured = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`.trim();
          if (captured) {
            scheduleAutoSubmit(800);
          }
        };

        rec.onresult = (event) => {
          let interim = "";
          let sawFinal = false;
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const chunk = event.results[i]?.[0]?.transcript || "";
            if (event.results[i].isFinal) {
              finalTranscriptRef.current = `${finalTranscriptRef.current} ${chunk}`.trim();
              sawFinal = true;
            } else {
              interim = `${interim} ${chunk}`.trim();
            }
          }
          interimTranscriptRef.current = interim;

          const combined = `${finalTranscriptRef.current} ${interim}`.trim();
          if (isListeningRef.current) {
            setStatusNote("Pause for a moment to send your question.");
            setVoiceLevel(0.85);
            if (meterDecayTimerRef.current !== null) {
              window.clearTimeout(meterDecayTimerRef.current);
            }
            meterDecayTimerRef.current = window.setTimeout(() => {
              if (isListeningRef.current) setVoiceLevel(0.2);
            }, 350);

            if (combined) {
              scheduleAutoSubmit(sawFinal ? 950 : 1500);
            }
          }
        };

        rec.onerror = (ev) => {
          if (!isListeningRef.current) return;
          if (ev.error === "no-speech") {
            // Do not turn off mic on silence; onend will keep it alive
            return;
          }
          if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
            stopBrowserRecognition(true);
            setJarvisState("idle");
            setErrorNote("Allow microphone access in your browser, or select Type a question.");
            setStatusNote(READY_HINT);
            return;
          }
          if (ev.error === "audio-capture") {
            stopBrowserRecognition(true);
            setJarvisState("idle");
            setErrorNote("Check your microphone connection, or select Type a question.");
            setStatusNote(READY_HINT);
            return;
          }
          if (ev.error === "network") {
            stopBrowserRecognition(true);
            setJarvisState("idle");
            setErrorNote("The speech service couldn’t connect. Try again or type your question.");
            setStatusNote(READY_HINT);
          }
        };

        rec.onend = () => {
          if (isListeningRef.current) {
            const pendingInterim = interimTranscriptRef.current.trim();
            if (pendingInterim) {
              finalTranscriptRef.current = `${finalTranscriptRef.current} ${pendingInterim}`.trim();
              interimTranscriptRef.current = "";
            }
            if (finalTranscriptRef.current.trim()) {
              submitCapturedSpeech();
            } else {
              // Still waiting for first words; keep mic alive
              restartTimerRef.current = window.setTimeout(launchRecognition, 120);
            }
          }
        };

        recognitionRef.current = rec;
        rec.start();
      } catch (err) {
        stopBrowserRecognition(true);
        setJarvisState("idle");
        setErrorNote(err instanceof Error ? err.message : "Could not start browser microphone.");
        setStatusNote(READY_HINT);
      }
    };

    launchRecognition();
  }, [speechLang, stopAllSpeech, stopBrowserRecognition, submitCapturedSpeech]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (active) {
        const win = window as unknown as {
          SpeechRecognition?: new () => BrowserSpeechRecognition;
          webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        };
        setMicSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
      }
      try {
        const res = await fetch("/api/admin/ai", { cache: "no-store" });
        if (res.status === 401 || res.status === 403) {
          router.push("/auth?redirect=/admin/ai");
          return;
        }
        const data = (await res.json()) as { pulse?: AiLivePulse };
        if (active && data.pulse?.starterQuestions?.length) {
          setSuggestions(data.pulse.starterQuestions.slice(0, 4));
        }
      } catch {
        // Keep default suggestions
      }
    };
    void init();

    return () => {
      active = false;
      requestRef.current?.abort();
      requestRef.current = null;
      stopBrowserRecognition(true);
      stopAllSpeech();
    };
  }, [router, stopAllSpeech, stopBrowserRecognition]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.repeat) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.matches("input, textarea, select") || target.isContentEditable);

      if (e.key === "/" && !isTyping && !isListeningRef.current && !requestRef.current) {
        e.preventDefault();
        setShowTextBar(true);
        requestAnimationFrame(() => textInputRef.current?.focus());
        return;
      }

      if (e.key === "Escape") {
        if (isListeningRef.current) {
          e.preventDefault();
          stopBrowserRecognition(true);
          setJarvisState("idle");
          setStatusNote(READY_HINT);
          return;
        }
        if (showTextBar) {
          e.preventDefault();
          setShowTextBar(false);
          textInputRef.current?.blur();
        }
        return;
      }

      if (target?.closest("button, a, summary")) return;
      if (e.key === "Enter" && !isTyping && isListeningRef.current) {
        e.preventDefault();
        toggleMic();
        return;
      }

      if (e.code === "Space" && !isTyping) {
        if (jarvisStateRef.current === "speaking" || jarvisStateRef.current === "paused") {
          e.preventDefault();
          togglePauseResume();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showTextBar, stopBrowserRecognition, toggleMic, togglePauseResume]);

  const handleSignOut = () => {
    stopBrowserRecognition(true);
    stopAllSpeech();
    localStorage.removeItem("zcafe_access_token");
    document.cookie = "restaurant_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    router.push("/auth");
  };

  const isListening = jarvisState === "listening";
  const isBusy = jarvisState === "thinking";
  const isPlaying = jarvisState === "speaking" || jarvisState === "paused";
  const stateLabel = { idle: "Ready", listening: "Listening", thinking: "Thinking", speaking: "Speaking", paused: "Paused" }[jarvisState];
  const sessionTitle = {
    idle: "How can I help?",
    listening: "I’m listening",
    thinking: "Finding your answer",
    speaking: "Here’s what I found",
    paused: "Playback paused",
  }[jarvisState];
  const initials = staffName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const toggleTextBar = () => {
    if (!showTextBar) requestAnimationFrame(() => textInputRef.current?.focus());
    setShowTextBar(!showTextBar);
  };

  return (
    <div className={styles.page} data-state={jarvisState}>
      <header className={styles.topbar}>
        <div className={styles.navInner}>
          <div className={styles.brand}>
            <BrandLogo name={restaurantName} compact size="sm" href="/admin" inverse />
            <span className={styles.restaurantName}>{restaurantName}</span>
            <span className={styles.navDivider} />
            <span className={styles.navContext}>Admin workspace</span>
          </div>
          <nav className={styles.navActions} aria-label="Account and navigation">
            <Link href="/admin" className={styles.dashboardLink} aria-label="Admin dashboard">
              <AnalystIcon name="dashboard" size={15} /><span>Dashboard</span>
            </Link>
            <span className={styles.profile} title={staffName} aria-label={staffName}>{initials || "A"}</span>
            <button type="button" className={styles.iconButton} title="Sign out" aria-label="Sign out" onClick={handleSignOut}>
              <AnalystIcon name="exit" size={17} />
            </button>
          </nav>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.intro}>
          <div>
            <h1>Jarvis <span>workspace</span></h1>
            <p>Your voice assistant for restaurant sales, menu insights, and daily operations.</p>
          </div>
          <span className={styles.access}><AnalystIcon name="shield" size={15} />Read-only access</span>
        </div>

        <div className={styles.layout}>
          <section className={styles.console} aria-labelledby="voice-console-title">
            <header className={styles.panelHeader}>
              <div className={styles.panelHeading}>
                <span className={styles.consoleIcon}><AnalystIcon name="wave" size={19} /></span>
                <h2 id="voice-console-title">Voice console</h2>
              </div>
              <span className={styles.status} role="status"><i />{stateLabel}</span>
            </header>

            <div className={styles.session}>
              <div className={styles.sky} aria-hidden="true" />
              <div className={styles.level} style={{ "--level": voiceLevel } as React.CSSProperties}>
                <VoiceOrb />
              </div>
              <div className={styles.sessionCopy}>
                <h3>{sessionTitle}</h3>
                <p>{!micSupported && jarvisState === "idle" && statusNote === READY_HINT ? "Voice input is unavailable in this browser. Type a question to begin." : statusNote}</p>
              </div>
              <div className={styles.controls}>
                <button type="button" className={styles.primaryButton}
                  disabled={isBusy || (!isPlaying && !micSupported)}
                  onClick={isPlaying ? togglePauseResume : toggleMic}>
                  <AnalystIcon name={isPlaying ? (jarvisState === "paused" ? "play" : "pause") : isListening ? "stop" : "mic"} size={18} />
                  {isPlaying ? (jarvisState === "paused" ? "Resume voice" : "Pause voice") : isListening ? "Finish speaking" : "Start speaking"}
                </button>
                <button type="button" className={styles.secondaryButton} onClick={toggleTextBar}
                  disabled={isListening || isBusy} aria-expanded={showTextBar} aria-controls="jarvis-composer">
                  <AnalystIcon name="keyboard" size={17} />Type a question
                </button>
                {isPlaying && micSupported && (
                  <button type="button" className={styles.iconButton} onClick={toggleMic} title="Ask a new voice question" aria-label="Ask a new voice question"><AnalystIcon name="mic" /></button>
                )}
                {isListening && (
                  <button type="button" className={styles.iconButton} onClick={() => {
                    stopBrowserRecognition(true);
                    setJarvisState("idle");
                    setStatusNote(READY_HINT);
                  }} title="Cancel recording" aria-label="Cancel recording"><AnalystIcon name="close" /></button>
                )}
              </div>
              {showTextBar && (
                <form id="jarvis-composer" className={styles.composer} onSubmit={(e) => {
                  e.preventDefault();
                  if (!typedQuestion.trim() || isBusy || isListening) return;
                  void askJarvis(typedQuestion);
                  setTypedQuestion("");
                  setShowTextBar(false);
                }}>
                  <input ref={textInputRef} aria-label="Your question" placeholder="Ask Jarvis a question…" maxLength={600}
                    value={typedQuestion} onChange={(e) => setTypedQuestion(e.target.value)} disabled={isBusy || isListening} />
                  <button type="submit" disabled={!typedQuestion.trim() || isBusy || isListening}>Ask <AnalystIcon name="enter" size={14} /></button>
                </form>
              )}
              {errorNote && <p className={styles.error} role="alert">{errorNote}</p>}
            </div>

            <div className={styles.preferences}>
              <div className={styles.language}>
                <AnalystIcon name="globe" size={16} />
                <select aria-label="Voice language" value={speechLang} disabled={isListening}
                  onChange={(e) => setSpeechLang(e.target.value as "en-IN" | "hi-IN")}>
                  <option value="en-IN">English (IN)</option><option value="hi-IN">Hindi (IN)</option>
                </select>
                <AnalystIcon name="down" size={13} />
              </div>
              <button type="button" role="switch" aria-checked={showAnswer} aria-controls="jarvis-answer" className={styles.answerSwitch} onClick={() => setShowAnswer(!showAnswer)}>
                Show answer below <span className={styles.switchTrack} aria-hidden="true"><i /></span>
              </button>
            </div>
          </section>

          <aside className={styles.prompts} aria-labelledby="prompt-title">
            <header className={styles.promptsHeader}>
              <span className={styles.promptSpark}><AnalystIcon name="spark" size={19} /></span>
              <h2 id="prompt-title">Suggested questions</h2>
            </header>
            <p className={styles.promptHint}>Pick a question to ask Jarvis.</p>
            <div className={styles.promptList}>
              {suggestions.slice(0, 4).map((q) => {
                const topic = promptTopic(q);
                return <button key={q} type="button" className={styles.prompt} data-tone={topic.color} disabled={isBusy || isListening} onClick={() => void askJarvis(q)}>
                  <span className={styles.topicIcon}><AnalystIcon name={topic.icon} size={19} /></span>
                  <span className={styles.promptText}><strong>{topic.title}</strong><span>{q}</span></span>
                </button>;
              })}
            </div>
          </aside>

          <section id="jarvis-answer" aria-labelledby="answer-title" className={styles.answer} hidden={!showAnswer}>
            <div className={styles.panelHeading}><span className={styles.consoleIcon}><AnalystIcon name="text" size={17} /></span><h2 id="answer-title">Jarvis’s answer</h2></div>
            <div aria-live="polite" aria-atomic="true">
              {isBusy ? <><p className={styles.question}>{pendingQuestion}</p><p className={styles.answerHint}>Preparing your answer…</p></>
                : reply ? <><p className={styles.question}>{reply.question}</p><p className={styles.reply}>{reply.answer}</p></>
                : <p className={styles.answerHint}>Ask a question to see the written reply here.</p>}
            </div>
            {!isBusy && reply && (reply.sources.length > 0 || reply.timing) && <details className={styles.details}>
              <summary>Response details</summary>
              {reply.sources.length > 0 && <div className={styles.sources}><span>Data sources</span>{reply.sources.map((source) => <code key={source}>{source}</code>)}</div>}
              {reply.timing && <p>{reply.timing}</p>}
            </details>}
          </section>
        </div>

        <footer className={styles.shortcuts}>
          <span><AnalystIcon name="keyboard" size={16} />Keyboard shortcuts</span>
          <span><kbd>/</kbd> Type a question</span>
          <span><kbd>Space</kbd> Pause or resume</span>
          <span><kbd>Esc</kbd> Cancel</span>
        </footer>
      </main>
    </div>
  );
}
