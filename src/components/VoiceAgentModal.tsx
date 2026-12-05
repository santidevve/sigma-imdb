"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines,
  Check,
  Info,
  Loader2,
  Mic,
  MicOff,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Send,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import { getMoodById } from "@/lib/personalization";
import type {
  CatalogItem,
  LanguageCode,
  MoodId,
  UserProfile,
  VoiceAgentConstraints,
  VoiceAgentProfileContext,
  VoiceAgentResponse,
  VoiceAgentTurn,
  VoiceConstraintChip,
} from "@/lib/types";
import {
  buildConstraintChips,
  buildInitialGreeting,
  createInitialConstraints,
  removeConstraintChip,
} from "@/lib/voice-agent";

// Minimal typed interfaces for browser Web Speech API (Chrome, Safari, Edge)
interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent extends Event {
  error: string;
  message?: string;
}

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

type VoiceOrbStatus = "idle" | "listening" | "thinking" | "speaking";

interface VoiceAgentModalProps {
  profile: UserProfile;
  displayName: string;
  lang: LanguageCode;
  kidsMode: boolean;
  isInWatchlist: (item: CatalogItem) => boolean;
  onToggleWatchlist: (item: CatalogItem) => void;
  onWatchTrailer: (item: CatalogItem) => void;
  onOpenDetail: (item: CatalogItem) => void;
  onChangeMood: (mood: MoodId) => void;
  onClose: () => void;
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  lang: LanguageCode
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const prefix = lang === "es" ? "es" : "en";
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (matching.length === 0) return voices[0] ?? null;

  const preferredKeywords =
    lang === "es"
      ? ["natural", "neural", "google", "dalia", "paulina", "monica", "elena", "sabina", "es-mx", "es-es"]
      : ["natural", "neural", "google", "samantha", "aria", "jenny", "en-us"];

  const scored = matching
    .map((v) => {
      const hay = `${v.name} ${v.lang}`.toLowerCase();
      let score = 0;
      preferredKeywords.forEach((kw, idx) => {
        if (hay.includes(kw)) score += 20 - idx;
      });
      if (!v.localService) score += 4;
      return { voice: v, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored[0]?.voice ?? matching[0] ?? null;
}

function renderFormattedText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-extrabold text-[#f5c518]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function VoiceAgentModal({
  profile,
  displayName,
  lang,
  kidsMode,
  isInWatchlist,
  onToggleWatchlist,
  onWatchTrailer,
  onOpenDetail,
  onChangeMood,
  onClose,
}: VoiceAgentModalProps) {
  const t = UI_TEXT[lang];

  const profileContext: VoiceAgentProfileContext = useMemo(
    () => ({
      displayName,
      mood: profile.mood,
      traits: profile.traits,
      favoriteTitles: profile.favoriteTitles,
      watchedKeys: (profile.watchedHistory ?? []).map((w) => `${w.mediaType}-${w.id}`),
    }),
    [displayName, profile.mood, profile.traits, profile.favoriteTitles, profile.watchedHistory]
  );

  const initialGreeting = useMemo(
    () => buildInitialGreeting(profileContext, lang),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [turns, setTurns] = useState<VoiceAgentTurn[]>(() => [
    {
      id: "greeting-0",
      role: "assistant",
      text: initialGreeting.reply,
      spokenText: initialGreeting.spokenText,
      timestamp: Date.now(),
    },
  ]);
  const [constraints, setConstraints] = useState<VoiceAgentConstraints>(() =>
    createInitialConstraints(null)
  );
  const [currentPicks, setCurrentPicks] = useState<CatalogItem[]>([]);
  const [suggestedReplies, setSuggestedReplies] = useState<string[]>(
    () => initialGreeting.suggestedReplies
  );
  const [orbStatus, setOrbStatus] = useState<VoiceOrbStatus>("idle");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [inputText, setInputText] = useState("");
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [handsFree, setHandsFree] = useState(true);
  const [micSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [micNotice, setMicNotice] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [detectedMoodOffer, setDetectedMoodOffer] = useState<MoodId | null>(null);
  const [moodSynced, setMoodSynced] = useState(false);

  // Refs to keep async speech callbacks synced with latest React state
  const constraintsRef = useRef(constraints);
  const currentPicksRef = useRef(currentPicks);
  const turnsRef = useRef(turns);
  const handsFreeRef = useRef(handsFree);
  const voiceMutedRef = useRef(voiceMuted);
  const mountedRef = useRef(true);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const finalTranscriptRef = useRef("");
  const latestTranscriptRef = useRef("");
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const autoListenTimerRef = useRef<number | null>(null);
  const actionTimerRef = useRef<number | null>(null);
  const speechWatchdogRef = useRef<number | null>(null);
  const requestSeqRef = useRef(0);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    constraintsRef.current = constraints;
  }, [constraints]);

  useEffect(() => {
    currentPicksRef.current = currentPicks;
  }, [currentPicks]);

  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);

  useEffect(() => {
    handsFreeRef.current = handsFree;
  }, [handsFree]);

  useEffect(() => {
    voiceMutedRef.current = voiceMuted;
  }, [voiceMuted]);

  const clearAutoListenTimer = useCallback(() => {
    if (autoListenTimerRef.current !== null) {
      window.clearTimeout(autoListenTimerRef.current);
      autoListenTimerRef.current = null;
    }
  }, []);

  const clearActionTimer = useCallback(() => {
    if (actionTimerRef.current !== null) {
      window.clearTimeout(actionTimerRef.current);
      actionTimerRef.current = null;
    }
  }, []);

  const clearSpeechWatchdog = useCallback(() => {
    if (speechWatchdogRef.current !== null) {
      window.clearTimeout(speechWatchdogRef.current);
      speechWatchdogRef.current = null;
    }
  }, []);

  const stopAudioVisualizer = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const stopListening = useCallback(
    (abort = false) => {
      clearAutoListenTimer();
      const activeRec = recognitionRef.current;
      if (abort) {
        // Detach reference & clear buffers BEFORE abort() so async onend can never submit a ghost turn
        recognitionRef.current = null;
        finalTranscriptRef.current = "";
        latestTranscriptRef.current = "";
        setInterimTranscript("");
      }
      if (activeRec) {
        try {
          if (abort) activeRec.abort();
          else activeRec.stop();
        } catch {
          // Ignore already stopped recognition
          if (!abort) recognitionRef.current = null;
        }
      }
      stopAudioVisualizer();
    },
    [clearAutoListenTimer, stopAudioVisualizer]
  );

  const stopSpeaking = useCallback(() => {
    clearSpeechWatchdog();
    clearAutoListenTimer();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synthesis cancel errors
      }
    }
  }, [clearSpeechWatchdog, clearAutoListenTimer]);

  const startAudioVisualizer = useCallback(
    async (forRecognition: BrowserSpeechRecognition) => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
      // Avoid concurrent getUserMedia on mobile iOS/Android where it can hijack the mic lock from SpeechRecognition
      if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!mountedRef.current || recognitionRef.current !== forRecognition) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        mediaStreamRef.current = stream;
        const AudioCtx =
          window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;

        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!mountedRef.current || !mediaStreamRef.current) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          const normalized = Math.min(1, avg / 70);
          setAudioLevel(normalized);
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        // Visualizer is progressive enhancement; SpeechRecognition still works without it
      }
    },
    []
  );

  // Forward ref for sendUserMessage so recognition & TTS callbacks can invoke it safely
  const sendMessageRef = useRef<
    (text: string, overrideConstraints?: VoiceAgentConstraints, skipNlu?: boolean) => Promise<void>
  >(async () => {});

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicNotice(t.voiceAgent.micUnsupported);
      return;
    }

    setMicNotice(null);
    clearActionTimer();
    stopSpeaking();
    stopListening(true);

    const recognition = new Ctor();
    recognition.lang = lang === "es" ? "es-MX" : "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    finalTranscriptRef.current = "";
    latestTranscriptRef.current = "";
    setInterimTranscript("");

    recognition.onstart = () => {
      if (!mountedRef.current || recognitionRef.current !== recognition) return;
      setOrbStatus("listening");
      void startAudioVisualizer(recognition);
    };

    recognition.onresult = (event: BrowserSpeechRecognitionEvent) => {
      if (!mountedRef.current || recognitionRef.current !== recognition) return;
      let finalChunk = "";
      let interimChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const piece = res?.[0]?.transcript ?? "";
        if (res.isFinal) {
          finalChunk += piece;
        } else {
          interimChunk += piece;
        }
      }
      if (finalChunk) {
        finalTranscriptRef.current = `${finalTranscriptRef.current} ${finalChunk}`.trim();
      }
      const combined = `${finalTranscriptRef.current} ${interimChunk}`.trim();
      latestTranscriptRef.current = combined;
      setInterimTranscript(combined);
    };

    recognition.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
      if (!mountedRef.current || recognitionRef.current !== recognition) return;
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setMicNotice(t.voiceAgent.micDenied);
      } else if (event.error === "no-speech") {
        setMicNotice(t.voiceAgent.micNoSpeech);
      }
      setOrbStatus("idle");
      stopAudioVisualizer();
    };

    recognition.onend = () => {
      if (!mountedRef.current || recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      stopAudioVisualizer();

      // Fallback to latest interim transcript if user stopped early or browser ended before marking isFinal
      const captured = finalTranscriptRef.current.trim() || latestTranscriptRef.current.trim();
      finalTranscriptRef.current = "";
      latestTranscriptRef.current = "";
      setInterimTranscript("");

      if (captured.length > 0) {
        void sendMessageRef.current(captured);
      } else {
        setOrbStatus((prev) => (prev === "listening" ? "idle" : prev));
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setOrbStatus("idle");
    }
  }, [lang, clearActionTimer, stopSpeaking, stopListening, startAudioVisualizer, stopAudioVisualizer, t.voiceAgent]);

  const speakText = useCallback(
    (text: string, allowAutoListenAfter = true, force = false) => {
      if (
        (!force && voiceMutedRef.current) ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window) ||
        !text.trim()
      ) {
        setOrbStatus("idle");
        return;
      }

      stopSpeaking();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === "es" ? "es-MX" : "en-US";
      utterance.rate = lang === "es" ? 1.04 : 1.02;
      utterance.pitch = 1.0;

      const available =
        voicesRef.current.length > 0
          ? voicesRef.current
          : window.speechSynthesis.getVoices();
      const chosen = pickBestVoice(available, lang);
      if (chosen) {
        utterance.voice = chosen;
        utterance.lang = chosen.lang;
      }

      let settled = false;
      const finishSpeech = (triggerAutoListen: boolean) => {
        if (settled) return;
        settled = true;
        clearSpeechWatchdog();
        if (!mountedRef.current) return;
        setOrbStatus("idle");
        if (triggerAutoListen && allowAutoListenAfter && handsFreeRef.current && getSpeechRecognitionCtor()) {
          autoListenTimerRef.current = window.setTimeout(() => {
            if (mountedRef.current && handsFreeRef.current) {
              startListening();
            }
          }, 600);
        }
      };

      utterance.onstart = () => {
        if (!mountedRef.current) return;
        setOrbStatus("speaking");
        // Watchdog protects against Chrome speechSynthesis bug where onend occasionally never fires
        const estimatedMs = Math.max(8000, Math.min(28000, text.length * 110 + 4000));
        speechWatchdogRef.current = window.setTimeout(() => {
          finishSpeech(false);
        }, estimatedMs);
      };

      utterance.onend = () => finishSpeech(true);
      utterance.onerror = () => finishSpeech(false);

      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        finishSpeech(false);
      }
    },
    [lang, stopSpeaking, clearSpeechWatchdog, startListening]
  );

  const sendUserMessage = useCallback(
    async (
      rawText: string,
      overrideConstraints?: VoiceAgentConstraints,
      skipNlu = false
    ) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;

      clearActionTimer();
      stopListening(true);
      stopSpeaking();
      setMicNotice(null);
      setInputText("");
      setOrbStatus("thinking");

      // Cancel any in-flight request so overlapping turns can never resolve out of order
      if (fetchAbortRef.current) {
        fetchAbortRef.current.abort();
      }
      const controller = new AbortController();
      fetchAbortRef.current = controller;
      const reqId = ++requestSeqRef.current;

      const userTurn: VoiceAgentTurn = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: "user",
        text: cleaned,
        timestamp: Date.now(),
      };
      setTurns((prev) => [...prev, userTurn]);

      try {
        const res = await fetch("/api/voice-agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            message: cleaned,
            history: turnsRef.current.slice(-8).map((item) => ({
              role: item.role,
              text: item.text,
            })),
            constraints: overrideConstraints ?? constraintsRef.current,
            currentPicks: currentPicksRef.current,
            profile: profileContext,
            lang,
            kids: kidsMode,
            skipNlu,
          }),
        });

        if (!mountedRef.current || reqId !== requestSeqRef.current) return;

        if (!res.ok) {
          throw new Error("Voice agent request failed");
        }

        const data = (await res.json()) as VoiceAgentResponse;
        if (!mountedRef.current || reqId !== requestSeqRef.current) return;

        setConstraints(data.constraints);
        if (data.intent === "reset") {
          setCurrentPicks([]);
          setDetectedMoodOffer(null);
          setMoodSynced(false);
        } else if (data.recommendations.length > 0) {
          setCurrentPicks(data.recommendations);
        }

        if (data.suggestedReplies.length > 0) {
          setSuggestedReplies(data.suggestedReplies);
        }

        if (data.detectedMood && data.detectedMood !== profile.mood) {
          setDetectedMoodOffer(data.detectedMood);
          setMoodSynced(false);
        }

        const assistantTurn: VoiceAgentTurn = {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: "assistant",
          text: data.reply,
          spokenText: data.spokenText,
          timestamp: Date.now(),
          recommendations:
            data.intent === "recommend" ||
            data.intent === "refine" ||
            data.intent === "another"
              ? data.recommendations
              : undefined,
          pitchReasons: data.pitchReasons,
          action: data.action,
          detectedMood: data.detectedMood,
        };
        setTurns((prev) => [...prev, assistantTurn]);

        // Execute voice-triggered UI actions cleanly
        if (data.action.type === "save_watchlist") {
          if (!isInWatchlist(data.action.item)) {
            onToggleWatchlist(data.action.item);
          }
          speakText(data.spokenText, true);
        } else if (data.action.type === "play_trailer") {
          const item = data.action.item;
          speakText(data.spokenText, false);
          actionTimerRef.current = window.setTimeout(() => {
            if (!mountedRef.current) return;
            stopSpeaking();
            onClose();
            onWatchTrailer(item);
          }, 950);
        } else if (data.action.type === "open_detail") {
          const item = data.action.item;
          speakText(data.spokenText, false);
          actionTimerRef.current = window.setTimeout(() => {
            if (!mountedRef.current) return;
            stopSpeaking();
            onClose();
            onOpenDetail(item);
          }, 1100);
        } else {
          speakText(data.spokenText, true);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (!mountedRef.current || reqId !== requestSeqRef.current) return;
        const fallback =
          lang === "es"
            ? "Tuve un pequeño corte al consultar el catálogo. ¿Puedes repetirme qué te provoca ver?"
            : "I hit a quick snag querying the catalog. Could you tell me again what you're in the mood for?";
        setTurns((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "assistant",
            text: fallback,
            spokenText: fallback,
            timestamp: Date.now(),
          },
        ]);
        setOrbStatus("idle");
      }
    },
    [
      clearActionTimer,
      stopListening,
      stopSpeaking,
      profileContext,
      lang,
      kidsMode,
      profile.mood,
      isInWatchlist,
      onToggleWatchlist,
      speakText,
      onClose,
      onWatchTrailer,
      onOpenDetail,
    ]
  );

  useEffect(() => {
    sendMessageRef.current = sendUserMessage;
  }, [sendUserMessage]);

  // Load TTS voices & lock body scroll + Escape key
  useEffect(() => {
    mountedRef.current = true;
    document.body.style.overflow = "hidden";

    const loadVoices = () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        voicesRef.current = window.speechSynthesis.getVoices();
      }
    };
    loadVoices();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        clearActionTimer();
        stopListening(true);
        stopSpeaking();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    // Speak warm initial greeting shortly after open
    const greetTimer = window.setTimeout(() => {
      if (mountedRef.current && !voiceMutedRef.current) {
        speakText(initialGreeting.spokenText, false);
      }
    }, 300);

    return () => {
      mountedRef.current = false;
      window.clearTimeout(greetTimer);
      clearActionTimer();
      clearSpeechWatchdog();
      if (fetchAbortRef.current) {
        fetchAbortRef.current.abort();
      }
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
      }
      stopListening(true);
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-scroll conversation feed on new turn
  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [turns, orbStatus, interimTranscript]);

  const handleOrbClick = () => {
    if (orbStatus === "speaking") {
      // Barge-in: interrupt agent and start listening immediately
      stopSpeaking();
      startListening();
      return;
    }
    if (orbStatus === "listening") {
      stopListening(false);
      return;
    }
    if (orbStatus === "thinking") return;
    startListening();
  };

  const handleReset = () => {
    clearActionTimer();
    if (fetchAbortRef.current) {
      fetchAbortRef.current.abort();
    }
    requestSeqRef.current += 1;
    stopListening(true);
    stopSpeaking();
    const freshGreeting = buildInitialGreeting(profileContext, lang);
    setConstraints(createInitialConstraints(null));
    setCurrentPicks([]);
    setDetectedMoodOffer(null);
    setMoodSynced(false);
    setSuggestedReplies(freshGreeting.suggestedReplies);
    setTurns([
      {
        id: `greeting-${Date.now()}`,
        role: "assistant",
        text: freshGreeting.reply,
        spokenText: freshGreeting.spokenText,
        timestamp: Date.now(),
      },
    ]);
    setOrbStatus("idle");
    if (!voiceMutedRef.current) {
      speakText(freshGreeting.spokenText, false);
    }
  };

  const handleRemoveChip = (chip: VoiceConstraintChip) => {
    const updated = removeConstraintChip(constraints, chip);
    setConstraints(updated);
    const msg =
      lang === "es"
        ? `Quité el filtro: ${chip.label}`
        : `Removed filter: ${chip.label}`;
    // Pass skipNlu=true so the removed chip's label is never re-parsed back into constraints
    void sendUserMessage(msg, updated, true);
  };

  const activeChips = useMemo(
    () => buildConstraintChips(constraints, lang),
    [constraints, lang]
  );

  const statusText =
    orbStatus === "listening"
      ? t.voiceAgent.statusListening
      : orbStatus === "thinking"
        ? t.voiceAgent.statusThinking
        : orbStatus === "speaking"
          ? t.voiceAgent.statusSpeaking
          : t.voiceAgent.statusIdle;

  const orbScale =
    orbStatus === "listening"
      ? 1 + audioLevel * 0.28
      : orbStatus === "speaking"
        ? 1.07
        : 1;

  const offeredMoodDef = detectedMoodOffer ? getMoodById(detectedMoodOffer) : null;
  const hasUserMessaged = useMemo(
    () => turns.some((turn) => turn.role === "user"),
    [turns]
  );

  return (
    <div
      onClick={() => {
        clearActionTimer();
        stopListening(true);
        stopSpeaking();
        onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-2 backdrop-blur-md sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.voiceAgent.title}
        onClick={(e) => e.stopPropagation()}
        className="relative flex h-[92vh] max-h-[820px] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-[#0c0c14] shadow-[0_32px_100px_rgba(0,0,0,0.92)] ring-1 ring-[#f5c518]/35"
      >
        {/* Top Ambient Gold Glow */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(ellipse_75%_80%_at_50%_0%,rgba(245,197,24,0.16),transparent_72%)]" />

        {/* Header */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#f5c518] text-[#09090d] shadow-[0_0_24px_rgba(245,197,24,0.45)]">
              <AudioLines className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold tracking-tight text-white sm:text-base">
                  {t.voiceAgent.title}
                </span>
                <span className="hidden rounded-full bg-[#f5c518]/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#f5c518] ring-1 ring-[#f5c518]/35 sm:inline">
                  {t.voiceAgent.badge}
                </span>
              </div>
              <p className="hidden text-xs text-white/55 sm:block">
                {t.voiceAgent.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Hands-free Toggle */}
            {micSupported && (
              <button
                type="button"
                onClick={() =>
                  setHandsFree((prev) => {
                    const nextVal = !prev;
                    if (!nextVal) clearAutoListenTimer();
                    return nextVal;
                  })
                }
                title={handsFree ? t.voiceAgent.handsFreeOn : t.voiceAgent.handsFreeOff}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-bold transition ${
                  handsFree
                    ? "bg-emerald-400/18 text-emerald-300 ring-1 ring-emerald-400/40"
                    : "bg-white/8 text-white/65 ring-1 ring-white/12 hover:bg-white/15"
                }`}
              >
                <Radio className="h-3.5 w-3.5" />
                <span className="hidden md:inline">
                  {handsFree ? t.voiceAgent.handsFreeOn : t.voiceAgent.handsFreeOff}
                </span>
              </button>
            )}

            {/* Voice TTS Mute Toggle */}
            <button
              type="button"
              onClick={() => {
                setVoiceMuted((prev) => {
                  const nextMuted = !prev;
                  if (nextMuted) {
                    stopSpeaking();
                    setOrbStatus((cur) => (cur === "speaking" ? "idle" : cur));
                  }
                  return nextMuted;
                });
              }}
              aria-label={voiceMuted ? t.voiceAgent.voiceOff : t.voiceAgent.voiceOn}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-bold transition ${
                voiceMuted
                  ? "bg-white/8 text-white/55 ring-1 ring-white/12 hover:text-white"
                  : "bg-[#f5c518]/18 text-[#f5c518] ring-1 ring-[#f5c518]/35"
              }`}
            >
              {voiceMuted ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {voiceMuted ? t.voiceAgent.voiceOff : t.voiceAgent.voiceOn}
              </span>
            </button>

            {/* Reset Chat */}
            <button
              type="button"
              onClick={handleReset}
              title={t.voiceAgent.resetChat}
              aria-label={t.voiceAgent.resetChat}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/8 text-white/75 ring-1 ring-white/12 transition hover:bg-white/16 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            {/* Close */}
            <button
              type="button"
              onClick={() => {
                clearActionTimer();
                stopListening(true);
                stopSpeaking();
                onClose();
              }}
              aria-label={t.modal.close}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/15 transition hover:bg-[#f5c518] hover:text-[#09090d]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main Body: Left Orb Console (top on mobile) + Right Dynamic Conversation Feed */}
        <div className="relative z-10 flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-12">
          {/* Voice Orb & Live Vibe Panel */}
          <div
            className={`flex flex-shrink-0 flex-col items-center justify-between border-b border-white/10 bg-[#090910]/70 transition-all lg:col-span-4 lg:border-b-0 lg:border-r lg:px-6 lg:py-7 ${
              hasUserMessaged ? "px-3.5 py-2.5" : "px-4 py-4"
            }`}
          >
            <div
              className={`flex w-full items-center ${
                hasUserMessaged
                  ? "flex-row gap-3 text-left lg:flex-col lg:gap-0 lg:text-center"
                  : "flex-col text-center"
              }`}
            >
              {/* Interactive Reactive Voice Orb */}
              <div
                className={`relative flex flex-shrink-0 items-center justify-center transition-all ${
                  hasUserMessaged
                    ? "h-14 w-14 lg:h-44 lg:w-44"
                    : "h-32 w-32 sm:h-40 sm:w-40 lg:h-44 lg:w-44"
                }`}
              >
                {/* Outer reactive aura rings */}
                <span
                  style={{ transform: `scale(${orbScale * 1.18})` }}
                  className={`pointer-events-none absolute inset-0 rounded-full transition-transform duration-150 ${
                    orbStatus === "listening"
                      ? "bg-[#f5c518]/20 ring-2 ring-[#f5c518]/45"
                      : orbStatus === "speaking"
                        ? "animate-pulse bg-[#f5c518]/18 ring-2 ring-[#f5c518]/40"
                        : orbStatus === "thinking"
                          ? "animate-spin border-2 border-dashed border-[#f5c518]/50 bg-[#f5c518]/8"
                          : "bg-[#f5c518]/8 ring-1 ring-[#f5c518]/20"
                  }`}
                />
                <span
                  style={{ transform: `scale(${orbScale})` }}
                  className={`pointer-events-none absolute rounded-full transition-transform duration-150 ${
                    hasUserMessaged ? "inset-1.5 lg:inset-3" : "inset-3"
                  } ${
                    orbStatus === "listening"
                      ? "bg-[#f5c518]/25 blur-md"
                      : orbStatus === "speaking"
                        ? "bg-[#f5c518]/22 blur-md"
                        : "bg-[#f5c518]/10 blur-sm"
                  }`}
                />

                {/* Core Interactive Button */}
                <button
                  type="button"
                  onClick={handleOrbClick}
                  disabled={orbStatus === "thinking"}
                  aria-label={statusText}
                  className={`relative z-10 flex flex-col items-center justify-center rounded-full shadow-[0_0_45px_rgba(245,197,24,0.45)] transition-all active:scale-95 ${
                    hasUserMessaged
                      ? "h-11 w-11 lg:h-28 lg:w-28"
                      : "h-24 w-24 sm:h-28 sm:w-28"
                  } ${
                    orbStatus === "listening"
                      ? "bg-gradient-to-br from-[#ffe066] via-[#f5c518] to-[#f97316] text-[#09090d]"
                      : orbStatus === "speaking"
                        ? "bg-gradient-to-br from-[#f5c518] to-[#eab308] text-[#09090d]"
                        : orbStatus === "thinking"
                          ? "bg-[#1a1a28] text-[#f5c518] ring-2 ring-[#f5c518]/60"
                          : "bg-gradient-to-br from-[#f5c518] to-[#d9a404] text-[#09090d] hover:scale-105"
                  }`}
                >
                  {orbStatus === "thinking" ? (
                    <Loader2
                      className={`animate-spin ${
                        hasUserMessaged ? "h-5 w-5 lg:h-9 lg:w-9" : "h-9 w-9"
                      }`}
                    />
                  ) : orbStatus === "speaking" || orbStatus === "listening" ? (
                    <div
                      className={`flex h-9 items-center gap-1.5 ${
                        hasUserMessaged ? "scale-75 lg:scale-100" : ""
                      }`}
                    >
                      {[0, 1, 2, 3, 4].map((bar) => (
                        <span
                          key={bar}
                          style={{
                            animationDelay: `${bar * 120}ms`,
                            height:
                              orbStatus === "listening"
                                ? `${Math.round(14 + Math.max(0.25, audioLevel) * (bar === 2 ? 26 : 18))}px`
                                : `${bar === 2 ? 32 : bar === 1 || bar === 3 ? 24 : 16}px`,
                          }}
                          className={`w-1.5 rounded-full bg-[#09090d] ${
                            orbStatus === "speaking" || audioLevel < 0.08
                              ? "animate-voice-wave"
                              : "transition-all duration-75"
                          }`}
                        />
                      ))}
                    </div>
                  ) : micSupported ? (
                    <Mic
                      className={`stroke-[2.3] ${
                        hasUserMessaged ? "h-5 w-5 lg:h-9 lg:w-9" : "h-9 w-9"
                      }`}
                    />
                  ) : (
                    <MicOff
                      className={`stroke-[2.2] ${
                        hasUserMessaged ? "h-5 w-5 lg:h-8 lg:w-8" : "h-8 w-8"
                      }`}
                    />
                  )}
                </button>
              </div>

              {/* Status + Live Interim Transcript */}
              <div className={hasUserMessaged ? "min-w-0 flex-1 lg:w-full lg:flex-none" : "w-full"}>
                <p
                  className={`font-bold text-[#f5c518] ${
                    hasUserMessaged
                      ? "truncate text-xs lg:mt-3 lg:whitespace-normal lg:text-sm"
                      : "mt-3 text-xs sm:text-sm"
                  }`}
                >
                  {statusText}
                </p>

                {interimTranscript && (
                  <div
                    className={`w-full bg-white/8 italic text-white/90 ring-1 ring-[#f5c518]/35 ${
                      hasUserMessaged
                        ? "mt-1 truncate rounded-xl px-2.5 py-1 text-[11px] lg:mt-2 lg:whitespace-normal lg:rounded-2xl lg:px-3.5 lg:py-2 lg:text-xs"
                        : "mt-2 rounded-2xl px-3.5 py-2 text-xs"
                    }`}
                  >
                    “{interimTranscript}”
                  </div>
                )}

                {micNotice && (
                  <p className="mt-1.5 rounded-xl bg-amber-500/12 px-2.5 py-1 text-[11px] font-medium text-amber-200 ring-1 ring-amber-400/25 lg:mt-2 lg:px-3 lg:py-1.5">
                    {micNotice}
                  </p>
                )}

                {!micSupported && !micNotice && (
                  <p
                    className={`text-[11px] leading-relaxed text-white/55 ${
                      hasUserMessaged ? "mt-0.5 line-clamp-1 lg:mt-2 lg:line-clamp-none" : "mt-2"
                    }`}
                  >
                    {t.voiceAgent.micUnsupported}
                  </p>
                )}
              </div>
            </div>

            {/* Active Vibe & Filter Chips + Mood Sync */}
            {(offeredMoodDef || activeChips.length > 0) && (
              <div
                className={`w-full lg:mt-6 lg:space-y-2.5 ${
                  hasUserMessaged ? "mt-2 space-y-1.5" : "mt-3 space-y-2.5"
                }`}
              >
                {offeredMoodDef && detectedMoodOffer && (
                  <div
                    className={`flex items-center justify-between gap-2 rounded-2xl bg-[#f5c518]/12 px-3 ring-1 ring-[#f5c518]/30 ${
                      hasUserMessaged ? "py-1.5 lg:py-2" : "py-2"
                    }`}
                  >
                    <span className="truncate text-[11px] font-bold text-[#f5c518]">
                      {moodSynced
                        ? `✓ ${t.voiceAgent.moodSynced}`
                        : `${t.voiceAgent.syncMoodPrefix} ${offeredMoodDef.emoji} ${
                            lang === "es" ? offeredMoodDef.labelEs : offeredMoodDef.labelEn
                          }`}
                    </span>
                    {!moodSynced && (
                      <button
                        type="button"
                        onClick={() => {
                          onChangeMood(detectedMoodOffer);
                          setMoodSynced(true);
                        }}
                        className="flex-shrink-0 rounded-full bg-[#f5c518] px-2.5 py-1 text-[10px] font-black text-[#09090d] transition hover:bg-[#ffcf2e]"
                      >
                        OK
                      </button>
                    )}
                  </div>
                )}

                {activeChips.length > 0 && (
                  <div className="space-y-1.5">
                    <p
                      className={`text-[10px] font-extrabold uppercase tracking-wider text-white/45 ${
                        hasUserMessaged ? "hidden lg:block" : ""
                      }`}
                    >
                      {t.voiceAgent.activeVibe}
                    </p>
                    <div
                      className={`flex gap-1.5 ${
                        hasUserMessaged
                          ? "no-scrollbar flex-nowrap overflow-x-auto pb-0.5 lg:flex-wrap lg:overflow-visible lg:pb-0"
                          : "flex-wrap"
                      }`}
                    >
                      {activeChips.map((chip, idx) => (
                        <button
                          key={`${chip.key}-${chip.value ?? idx}`}
                          type="button"
                          disabled={orbStatus === "thinking"}
                          onClick={() => handleRemoveChip(chip)}
                          title={t.voiceAgent.clearFilter}
                          className="group inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-white/8 px-2.5 py-1 text-[11px] font-bold text-white/85 ring-1 ring-white/12 transition hover:bg-red-500/20 hover:text-red-200 hover:ring-red-400/35 disabled:opacity-45"
                        >
                          <span>{chip.label}</span>
                          <X className="h-3 w-3 opacity-60 group-hover:opacity-100" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Conversation Stream & Interactive Movie Picks */}
          <div className="flex min-h-0 flex-1 flex-col lg:col-span-8">
            <div
              ref={chatScrollRef}
              className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6"
            >
              {turns.map((turn) => (
                <div
                  key={turn.id}
                  className={`flex flex-col ${
                    turn.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[92%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[86%] ${
                      turn.role === "user"
                        ? "rounded-br-sm bg-[#f5c518] font-semibold text-[#09090d] shadow-md shadow-[#f5c518]/20"
                        : "rounded-bl-sm bg-white/8 text-white/90 ring-1 ring-white/10"
                    }`}
                  >
                    <p>{renderFormattedText(turn.text)}</p>
                    {turn.role === "assistant" && turn.spokenText && (
                      <div className="mt-2 flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() => speakText(turn.spokenText!, false, true)}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-white/45 transition hover:text-[#f5c518]"
                        >
                          <Volume2 className="h-3 w-3" />
                          <span>{t.voiceAgent.replayVoice}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Inline Rich Movie Recommendation Cards */}
                  {turn.recommendations && turn.recommendations.length > 0 && (
                    <div className="mt-3 w-full space-y-2.5">
                      {turn.recommendations.map((item, idx) => {
                        const key = `${item.mediaType}-${item.id}`;
                        const saved = isInWatchlist(item);
                        const isHero = idx === 0;
                        const pitch = turn.pitchReasons?.[key];

                        return (
                          <div
                            key={key}
                            className={`overflow-hidden rounded-2xl transition ${
                              isHero
                                ? "bg-gradient-to-br from-[#191928] to-[#11111c] ring-1 ring-[#f5c518]/45 shadow-[0_14px_38px_rgba(0,0,0,0.65)]"
                                : "bg-white/5 ring-1 ring-white/10 hover:bg-white/8"
                            }`}
                          >
                            <div className="flex gap-3 p-3 sm:gap-4 sm:p-3.5">
                              <button
                                type="button"
                                onClick={() => {
                                  clearActionTimer();
                                  stopListening(true);
                                  stopSpeaking();
                                  onClose();
                                  onOpenDetail(item);
                                }}
                                className="relative flex-shrink-0 overflow-hidden rounded-xl ring-1 ring-white/15"
                              >
                                <img
                                  src={item.posterUrl}
                                  alt={item.title}
                                  className={`object-cover transition hover:scale-105 ${
                                    isHero
                                      ? "h-32 w-22 sm:h-36 sm:w-24"
                                      : "h-24 w-16 sm:h-26 sm:w-18"
                                  }`}
                                />
                                <span className="absolute left-1.5 top-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-black text-[#f5c518]">
                                  #{idx + 1}
                                </span>
                              </button>

                              <div className="flex min-w-0 flex-1 flex-col justify-between">
                                <div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {isHero ? (
                                      <span className="imdb-badge inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] uppercase">
                                        <Sparkles className="h-3 w-3" />
                                        <span>{t.voiceAgent.topPickBadge}</span>
                                      </span>
                                    ) : (
                                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white/65">
                                        {t.voiceAgent.altPickBadge} #{idx + 1}
                                      </span>
                                    )}
                                    {item.matchScore && (
                                      <span className="rounded-full bg-emerald-400/18 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
                                        {item.matchScore}% Match
                                      </span>
                                    )}
                                    <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#f5c518]">
                                      <Star className="h-3 w-3 fill-current" />
                                      {item.rating.toFixed(1)}
                                    </span>
                                    <span className="text-[11px] text-white/55">
                                      {item.releaseYear}
                                    </span>
                                  </div>

                                  <h4 className="mt-1 truncate text-sm font-extrabold text-white sm:text-base">
                                    {item.title}
                                  </h4>

                                  {pitch && (
                                    <p className="mt-0.5 text-[11px] font-semibold text-[#f5c518]/90">
                                      {pitch}
                                    </p>
                                  )}

                                  {isHero && item.overview && (
                                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/65">
                                      {item.overview}
                                    </p>
                                  )}
                                </div>

                                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      clearActionTimer();
                                      stopListening(true);
                                      stopSpeaking();
                                      onClose();
                                      onWatchTrailer(item);
                                    }}
                                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                                      isHero
                                        ? "bg-[#f5c518] text-[#09090d] hover:bg-[#ffcf2e]"
                                        : "bg-white/12 text-white hover:bg-[#f5c518] hover:text-[#09090d]"
                                    }`}
                                  >
                                    <Play className="h-3 w-3 fill-current" />
                                    <span>{t.hero.watchTrailer}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      clearActionTimer();
                                      stopListening(true);
                                      stopSpeaking();
                                      onClose();
                                      onOpenDetail(item);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-full bg-white/8 px-3 py-1.5 text-xs font-bold text-white/85 ring-1 ring-white/12 transition hover:bg-white/16"
                                  >
                                    <Info className="h-3 w-3" />
                                    <span>{t.hero.moreInfo}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => onToggleWatchlist(item)}
                                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                                      saved
                                        ? "bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/35"
                                        : "bg-white/8 text-white/80 ring-1 ring-white/12 hover:bg-white/16"
                                    }`}
                                  >
                                    {saved ? (
                                      <Check className="h-3 w-3" />
                                    ) : (
                                      <Plus className="h-3 w-3" />
                                    )}
                                    <span>{saved ? t.hero.inList : t.hero.addToList}</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}

              {orbStatus === "thinking" && (
                <div className="flex items-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm bg-white/8 px-4 py-2.5 text-xs font-semibold text-white/75 ring-1 ring-white/10">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#f5c518]" />
                    <span>{t.voiceAgent.statusThinking}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Dock: Contextual Quick-Say Chips + Text/Voice Input */}
            <div className="border-t border-white/10 bg-[#0a0a12]/90 px-4 py-3 sm:px-6">
              {suggestedReplies.length > 0 && (
                <div className="no-scrollbar mb-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
                  {suggestedReplies.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={orbStatus === "thinking"}
                      onClick={() => void sendUserMessage(chip)}
                      className="flex-shrink-0 rounded-full bg-white/7 px-3 py-1.5 text-xs font-semibold text-white/85 ring-1 ring-white/12 transition hover:bg-[#f5c518]/20 hover:text-[#f5c518] hover:ring-[#f5c518]/40 disabled:opacity-45"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendUserMessage(inputText);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => {
                    clearAutoListenTimer();
                    setInputText(e.target.value);
                  }}
                  disabled={orbStatus === "thinking"}
                  placeholder={t.voiceAgent.placeholder}
                  className="min-w-0 flex-1 rounded-full bg-white/8 px-4 py-2.5 text-xs text-white placeholder:text-white/40 ring-1 ring-white/12 transition focus:bg-black/60 focus:outline-none focus:ring-[#f5c518]/70 sm:text-sm"
                />

                {micSupported && (
                  <button
                    type="button"
                    onClick={handleOrbClick}
                    disabled={orbStatus === "thinking"}
                    aria-label={t.voiceAgent.statusListening}
                    className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full transition ${
                      orbStatus === "listening"
                        ? "bg-red-500 text-white shadow-[0_0_20px_rgba(239,68,68,0.55)]"
                        : "bg-white/10 text-[#f5c518] ring-1 ring-[#f5c518]/35 hover:bg-[#f5c518] hover:text-[#09090d]"
                    }`}
                  >
                    <Mic className="h-4 w-4" />
                  </button>
                )}

                <button
                  type="submit"
                  disabled={orbStatus === "thinking" || !inputText.trim()}
                  aria-label={t.voiceAgent.send}
                  className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#f5c518] text-[#09090d] shadow-md shadow-[#f5c518]/30 transition hover:bg-[#ffcf2e] disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
