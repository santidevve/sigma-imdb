"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Info,
  Keyboard,
  Mic,
  MicOff,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Send,
  Star,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type {
  CatalogItem,
  LanguageCode,
  MoodId,
  UserProfile,
  VoiceAgentConstraints,
  VoiceAgentProfileContext,
  VoiceAgentResponse,
  VoiceAgentTurn,
} from "@/lib/types";
import { createInitialConstraints } from "@/lib/voice-agent";
import { ParticleVoiceWave, type ParticleWaveStatus } from "./ParticleVoiceWave";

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

  for (const kw of preferredKeywords) {
    const found = matching.find(
      (v) => v.name.toLowerCase().includes(kw) || v.lang.toLowerCase().includes(kw)
    );
    if (found) return found;
  }
  return matching[0] ?? null;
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
  const firstName = useMemo(() => {
    const clean = (displayName || "").trim();
    if (!clean) return lang === "es" ? "Cinéfilo" : "there";
    return clean.split(/\s+/)[0].slice(0, 22);
  }, [displayName, lang]);

  const [status, setStatus] = useState<ParticleWaveStatus>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [turns, setTurns] = useState<VoiceAgentTurn[]>([]);
  const [constraints, setConstraints] = useState<VoiceAgentConstraints>(() =>
    createInitialConstraints(null)
  );
  const [currentPicks, setCurrentPicks] = useState<CatalogItem[]>([]);
  const [pitchReasons, setPitchReasons] = useState<Record<string, string>>({});
  const [suggestedReplies, setSuggestedReplies] = useState<string[]>(() =>
    lang === "es"
      ? [
          "Algo de ciencia ficción que me vuele la cabeza",
          "Una comedia ligera para hoy",
          "Películas de Christopher Nolan",
        ]
      : [
          "A mind-bending sci-fi movie",
          "A light comedy for tonight",
          "Christopher Nolan films",
        ]
  );

  const [liveUserText, setLiveUserText] = useState("");
  const [assistantSubtitle, setAssistantSubtitle] = useState("");
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceStyle, setVoiceStyle] = useState<"female" | "male">(() => {
    if (typeof window === "undefined") return "female";
    return window.localStorage.getItem("sigma_voice_style") === "male" ? "male" : "female";
  });
  const [handsFree, setHandsFree] = useState(true);
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [draftInput, setDraftInput] = useState("");
  const [speechSupported] = useState(() => Boolean(getSpeechRecognitionCtor()));
  const [micError, setMicError] = useState<string | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const meterRafRef = useRef<number>(0);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const handsFreeRef = useRef(handsFree);
  const voiceEnabledRef = useRef(voiceEnabled);
  const voiceStyleRef = useRef(voiceStyle);
  const mountedRef = useRef(true);
  const startListeningRef = useRef<() => void>(() => {});
  const sendMessageRef = useRef<(text: string) => Promise<void>>(async () => {});
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    handsFreeRef.current = handsFree;
  }, [handsFree]);

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled;
  }, [voiceEnabled]);

  useEffect(() => {
    voiceStyleRef.current = voiceStyle;
    if (typeof window !== "undefined") {
      window.localStorage.setItem("sigma_voice_style", voiceStyle);
    }
  }, [voiceStyle]);

  const profileContext: VoiceAgentProfileContext = useMemo(
    () => ({
      displayName: displayName || "",
      mood: profile.mood,
      traits: profile.traits,
      favoriteTitles: profile.favoriteTitles,
      watchedKeys: (profile.watchedHistory ?? []).map((w) => `${w.mediaType}:${w.id}`),
      watchlist: (profile.watchlist ?? []).slice(0, 20),
    }),
    [
      displayName,
      profile.favoriteTitles,
      profile.mood,
      profile.traits,
      profile.watchedHistory,
      profile.watchlist,
    ]
  );

  const stopAudioMeter = useCallback(() => {
    cancelAnimationFrame(meterRafRef.current);
    meterRafRef.current = 0;
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startAudioMeter = useCallback(async (onBargeIn?: () => void) => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      micStreamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const startedAt = performance.now();
      let hotFrames = 0;
      let bargeTriggered = false;

      const tick = () => {
        if (!mountedRef.current || !audioCtxRef.current) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length / 180;
        setAudioLevel(Math.min(1, avg));

        // Low-latency voice barge-in while Sigma is speaking (ignores first 450ms)
        if (onBargeIn && !bargeTriggered && performance.now() - startedAt > 450) {
          if (avg > 0.26) {
            hotFrames += 1;
            if (hotFrames >= 3) {
              bargeTriggered = true;
              onBargeIn();
              return;
            }
          } else {
            hotFrames = 0;
          }
        }

        meterRafRef.current = requestAnimationFrame(tick);
      };
      meterRafRef.current = requestAnimationFrame(tick);
    } catch {
      // Fallback: wave still animates smoothly without raw mic analyser
    }
  }, []);

  const cancelSpeech = useCallback(() => {
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (audioElRef.current) {
      try {
        audioElRef.current.onended = null;
        audioElRef.current.onerror = null;
        audioElRef.current.onplay = null;
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      audioElRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    stopAudioMeter();
  }, [stopAudioMeter]);

  const speakWithBrowserFallback = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setStatus("idle");
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === "es" ? "es-MX" : "en-US";
      utterance.rate = 1.03;
      utterance.pitch = 1.0;

      const voices =
        voicesRef.current.length > 0
          ? voicesRef.current
          : window.speechSynthesis.getVoices();
      const best = pickBestVoice(voices, lang);
      if (best) utterance.voice = best;

      utterance.onstart = () => {
        if (!mountedRef.current) return;
        setStatus("speaking");
        if (handsFreeRef.current && speechSupported) {
          void startAudioMeter(() => {
            if (!mountedRef.current) return;
            cancelSpeech();
            stopAudioMeter();
            startListeningRef.current();
          });
        }
      };
      utterance.onend = () => {
        if (!mountedRef.current) return;
        stopAudioMeter();
        setStatus("idle");
        if (handsFreeRef.current && speechSupported) {
          setTimeout(() => {
            if (mountedRef.current && handsFreeRef.current) {
              startListeningRef.current();
            }
          }, 120);
        }
      };
      utterance.onerror = () => {
        if (!mountedRef.current) return;
        stopAudioMeter();
        setStatus("idle");
      };

      setStatus("speaking");
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        stopAudioMeter();
        setStatus("idle");
      }
    },
    [cancelSpeech, lang, speechSupported, startAudioMeter, stopAudioMeter]
  );

  const speakText = useCallback(
    (text: string) => {
      if (!voiceEnabledRef.current || !text.trim()) {
        setStatus("idle");
        if (handsFreeRef.current && mountedRef.current && speechSupported) {
          setTimeout(() => {
            if (mountedRef.current && handsFreeRef.current) {
              startListeningRef.current();
            }
          }, 220);
        }
        return;
      }

      cancelSpeech();
      const controller = new AbortController();
      ttsAbortRef.current = controller;
      setStatus("speaking");

      void (async () => {
        try {
          const res = await fetch("/api/voice-tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text,
              lang,
              voiceStyle: voiceStyleRef.current,
            }),
            signal: controller.signal,
          });

          if (!res.ok) throw new Error("TTS_HTTP_ERROR");
          const blob = await res.blob();
          if (!mountedRef.current || controller.signal.aborted) return;

          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          const audio = new Audio(url);
          audio.preload = "auto";
          audioElRef.current = audio;

          audio.onplay = () => {
            if (!mountedRef.current) return;
            setStatus("speaking");
            if (handsFreeRef.current && speechSupported) {
              void startAudioMeter(() => {
                if (!mountedRef.current) return;
                cancelSpeech();
                stopAudioMeter();
                startListeningRef.current();
              });
            }
          };

          audio.onended = () => {
            if (!mountedRef.current) return;
            stopAudioMeter();
            if (audioUrlRef.current === url) {
              URL.revokeObjectURL(url);
              audioUrlRef.current = null;
            }
            audioElRef.current = null;
            setStatus("idle");
            if (handsFreeRef.current && speechSupported) {
              setTimeout(() => {
                if (mountedRef.current && handsFreeRef.current) {
                  startListeningRef.current();
                }
              }, 120);
            }
          };

          audio.onerror = () => {
            if (!mountedRef.current || controller.signal.aborted) return;
            stopAudioMeter();
            if (audioUrlRef.current === url) {
              URL.revokeObjectURL(url);
              audioUrlRef.current = null;
            }
            audioElRef.current = null;
            speakWithBrowserFallback(text);
          };

          await audio.play();
        } catch {
          if (!mountedRef.current || controller.signal.aborted) return;
          speakWithBrowserFallback(text);
        }
      })();
    },
    [
      cancelSpeech,
      lang,
      speakWithBrowserFallback,
      speechSupported,
      startAudioMeter,
      stopAudioMeter,
    ]
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;

      cancelSpeech();
      stopListening();
      setMicError(null);
      setLiveUserText(text);
      setDraftInput("");
      setStatus("thinking");

      const userTurn: VoiceAgentTurn = {
        id: `u-${Date.now()}`,
        role: "user",
        text,
        timestamp: Date.now(),
      };
      const nextHistory = [...turns, userTurn].map((t) => ({
        role: t.role,
        text: t.text,
      }));
      setTurns((prev) => [...prev, userTurn]);

      try {
        const res = await fetch("/api/voice-agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            history: nextHistory.slice(-10),
            constraints,
            currentPicks,
            profile: profileContext,
            lang,
            kids: kidsMode,
          }),
        });

        if (!res.ok) {
          throw new Error("VOICE_AGENT_HTTP_ERROR");
        }

        const data = (await res.json()) as VoiceAgentResponse;
        if (!mountedRef.current) return;

        const assistantTurn: VoiceAgentTurn = {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.reply,
          spokenText: data.spokenText,
          timestamp: Date.now(),
          recommendations: data.recommendations,
          pitchReasons: data.pitchReasons,
          action: data.action,
          detectedMood: data.detectedMood,
        };

        setTurns((prev) => [...prev, assistantTurn]);
        setConstraints(data.constraints);
        if (data.recommendations.length > 0 || data.intent === "reset") {
          setCurrentPicks(data.recommendations);
          setPitchReasons(data.pitchReasons ?? {});
        }
        if (data.suggestedReplies?.length > 0) {
          setSuggestedReplies(data.suggestedReplies.slice(0, 3));
        }
        setAssistantSubtitle(data.reply);
        setLiveUserText("");

        if (data.detectedMood) {
          onChangeMood(data.detectedMood);
        }

        // Execute voice UI actions directly
        if (data.action && data.action.type !== "none") {
          if (data.action.type === "save_watchlist") {
            if (!isInWatchlist(data.action.item)) {
              onToggleWatchlist(data.action.item);
            }
          } else if (data.action.type === "play_trailer") {
            const target = data.action.item;
            speakText(data.spokenText || data.reply);
            setTimeout(() => {
              if (mountedRef.current) {
                cancelSpeech();
                stopListening();
                onWatchTrailer(target);
              }
            }, 950);
            return;
          } else if (data.action.type === "open_detail") {
            const target = data.action.item;
            speakText(data.spokenText || data.reply);
            setTimeout(() => {
              if (mountedRef.current) {
                cancelSpeech();
                stopListening();
                onOpenDetail(target);
              }
            }, 950);
            return;
          }
        }

        speakText(data.spokenText || data.reply);
      } catch {
        if (!mountedRef.current) return;
        const fallback =
          lang === "es"
            ? "Tuve un pequeño corte de señal. ¿Me repites qué te provoca ver?"
            : "I hit a brief snag. Could you repeat what you're in the mood for?";
        setAssistantSubtitle(fallback);
        setStatus("idle");
      }
    },
    [
      cancelSpeech,
      constraints,
      currentPicks,
      isInWatchlist,
      kidsMode,
      lang,
      onChangeMood,
      onOpenDetail,
      onToggleWatchlist,
      onWatchTrailer,
      profileContext,
      speakText,
      stopListening,
      turns,
    ]
  );

  useEffect(() => {
    sendMessageRef.current = sendMessage;
  }, [sendMessage]);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setShowKeyboard(true);
      setMicError(
        lang === "es"
          ? "Tu navegador no soporta micrófono directo; puedes escribir abajo."
          : "Your browser doesn't support live speech recognition; type below."
      );
      return;
    }

    // Barge-in: immediately interrupt Sigma if speaking
    cancelSpeech();
    stopListening();
    setMicError(null);
    setLiveUserText("");

    const recognition = new Ctor();
    recognition.lang = lang === "es" ? "es-MX" : "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let finalCaptured = "";

    recognition.onstart = () => {
      if (!mountedRef.current) return;
      setStatus("listening");
      startAudioMeter();
    };

    recognition.onresult = (event) => {
      if (!mountedRef.current) return;
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res[0]?.transcript ?? "";
        if (res.isFinal) {
          finalCaptured += transcript;
        } else {
          interim += transcript;
        }
      }
      setLiveUserText((finalCaptured + interim).trim());
    };

    recognition.onerror = (event) => {
      if (!mountedRef.current) return;
      stopAudioMeter();
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setMicError(
          lang === "es"
            ? "Permite el acceso al micrófono o usa el teclado."
            : "Allow microphone access or use the keyboard."
        );
        setHandsFree(false);
        setShowKeyboard(true);
      }
      setStatus("idle");
    };

    recognition.onend = () => {
      if (!mountedRef.current) return;
      recognitionRef.current = null;
      stopAudioMeter();
      const committed = finalCaptured.trim();
      if (committed.length > 0) {
        void sendMessageRef.current(committed);
      } else {
        setStatus("idle");
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setStatus("idle");
    }
  }, [cancelSpeech, lang, startAudioMeter, stopAudioMeter, stopListening]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  // Load voices + auto-start listening on open when hands-free is on
  useEffect(() => {
    mountedRef.current = true;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const loadVoices = () => {
        voicesRef.current = window.speechSynthesis.getVoices();
      };
      loadVoices();
      window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
    }

    const autoStartTimer = setTimeout(() => {
      if (mountedRef.current && handsFreeRef.current && speechSupported) {
        startListeningRef.current();
      }
    }, 450);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        cancelSpeech();
        stopListening();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      mountedRef.current = false;
      clearTimeout(autoStartTimer);
      window.removeEventListener("keydown", onKeyDown);
      cancelSpeech();
      stopListening();
    };
  }, [cancelSpeech, onClose, speechSupported, stopListening]);

  const handleWaveOrMicTap = () => {
    if (status === "listening") {
      stopListening();
      setStatus("idle");
      return;
    }
    // If speaking or idle, tap triggers immediate barge-in & listening
    startListening();
  };

  const handleReset = () => {
    cancelSpeech();
    stopListening();
    setTurns([]);
    setConstraints(createInitialConstraints(null));
    setCurrentPicks([]);
    setPitchReasons({});
    setAssistantSubtitle("");
    setLiveUserText("");
    setMicError(null);
    setStatus("idle");
  };

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftInput.trim() || status === "thinking") return;
    void sendMessage(draftInput);
  };

  const isImmersiveIntro =
    turns.length === 0 && !assistantSubtitle && currentPicks.length === 0;

  const statusLabel =
    status === "listening"
      ? lang === "es"
        ? "Escuchando..."
        : "Listening..."
      : status === "thinking"
        ? lang === "es"
          ? "Buscando en el catálogo..."
          : "Thinking..."
        : status === "speaking"
          ? lang === "es"
            ? "Toca la onda para interrumpir"
            : "Tap the wave to interrupt"
          : lang === "es"
            ? "Toca la onda para hablar"
            : "Tap the wave to speak";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === "es" ? "Agente de voz Sigma" : "Sigma Voice Agent"}
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto bg-black text-white"
    >
      {/* Ultra-minimal top bar */}
      <header className="relative z-20 flex items-center justify-between px-5 py-4 sm:px-8 sm:py-6">
        <div className="flex items-center gap-2 text-xs tracking-wide text-white/35">
          <span
            className={`h-2 w-2 rounded-full transition-colors ${
              status === "listening"
                ? "bg-emerald-400 shadow-[0_0_10px_#34d399]"
                : status === "speaking"
                  ? "bg-cyan-400 shadow-[0_0_10px_#22d3ee]"
                  : status === "thinking"
                    ? "bg-amber-400 shadow-[0_0_10px_#fbbf24]"
                    : "bg-white/25"
            }`}
          />
          <span className="font-medium text-white/50">Sigma</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setVoiceStyle((prev) => (prev === "female" ? "male" : "female"))}
            title={lang === "es" ? "Cambiar timbre de voz" : "Switch voice timbre"}
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-white/65 transition hover:border-white/25 hover:text-white"
          >
            <span>
              {voiceStyle === "female"
                ? lang === "es"
                  ? "Voz F"
                  : "Voice F"
                : lang === "es"
                  ? "Voz M"
                  : "Voice M"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setHandsFree((prev) => !prev);
            }}
            title={lang === "es" ? "Manos libres continuo" : "Continuous hands-free"}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium transition ${
              handsFree
                ? "bg-white/10 text-emerald-300"
                : "text-white/40 hover:bg-white/[0.06] hover:text-white/75"
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {lang === "es" ? "Manos libres" : "Hands-free"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !voiceEnabled;
              setVoiceEnabled(next);
              if (!next) cancelSpeech();
            }}
            title={voiceEnabled ? "Mute voice" : "Unmute voice"}
            aria-label={voiceEnabled ? "Mute voice" : "Unmute voice"}
            className="rounded-full p-2 text-white/45 transition hover:bg-white/[0.06] hover:text-white"
          >
            {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {!isImmersiveIntro && (
            <button
              type="button"
              onClick={handleReset}
              title={lang === "es" ? "Nueva conversación" : "New conversation"}
              aria-label={lang === "es" ? "Nueva conversación" : "New conversation"}
              className="rounded-full p-2 text-white/45 transition hover:bg-white/[0.06] hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              cancelSpeech();
              stopListening();
              onClose();
            }}
            aria-label={lang === "es" ? "Cerrar" : "Close"}
            className="rounded-full p-2 text-white/50 transition hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-5 w-5 stroke-[1.6]" />
          </button>
        </div>
      </header>

      {/* Main Immersive Stage */}
      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 pb-6 sm:px-8">
        {/* Greeting (pure video aesthetic when opening) */}
        {isImmersiveIntro ? (
          <div className="mb-2 text-center transition-all duration-500">
            <p className="text-[28px] font-light leading-tight tracking-tight text-white/45 sm:text-[42px]">
              {lang === "es" ? `Hola ${firstName},` : `Hey ${firstName},`}
            </p>
            <h2 className="mt-1 text-[28px] font-light leading-tight tracking-tight text-white sm:text-[42px]">
              {lang === "es" ? "¿En qué puedo ayudarte?" : "How can I help you?"}
            </h2>
          </div>
        ) : null}

        {/* Luminous Particle Wave (shifts smoothly to compact mode when showing results) */}
        <div
          className={`w-full max-w-3xl transition-all duration-700 ${
            isImmersiveIntro ? "my-2" : "mb-4 mt-0"
          }`}
        >
          <ParticleVoiceWave
            status={status}
            audioLevel={audioLevel}
            compact={!isImmersiveIntro}
            onClick={handleWaveOrMicTap}
            ariaLabel={statusLabel}
          />
        </div>

        {/* Live Transcript / Assistant Subtitle */}
        <div className="mx-auto min-h-[48px] max-w-2xl text-center">
          {liveUserText ? (
            <p className="text-base font-light italic text-white/75 sm:text-xl">
              “{liveUserText}”
            </p>
          ) : assistantSubtitle ? (
            <p className="text-base font-light leading-relaxed text-white/90 sm:text-xl">
              {assistantSubtitle}
            </p>
          ) : (
            <p className="text-xs font-normal tracking-wide text-white/32">{statusLabel}</p>
          )}
          {micError && (
            <p className="mt-2 text-xs text-amber-300/85">{micError}</p>
          )}
        </div>

        {/* Floating Minimalist Movie Cards */}
        {currentPicks.length > 0 && (
          <div className="mt-6 grid w-full max-w-4xl grid-cols-1 gap-3 sm:grid-cols-3">
            {currentPicks.slice(0, 3).map((item, idx) => {
              const key = `${item.mediaType}:${item.id}`;
              const saved = isInWatchlist(item);
              const reason = pitchReasons[key];
              return (
                <div
                  key={key}
                  className="group relative flex flex-row gap-3 overflow-hidden rounded-2xl border border-white/[0.1] bg-white/[0.04] p-3 backdrop-blur-xl transition hover:border-white/25 hover:bg-white/[0.07] sm:flex-col"
                >
                  <button
                    type="button"
                    onClick={() => {
                      cancelSpeech();
                      stopListening();
                      onOpenDetail(item);
                    }}
                    className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl bg-white/5 sm:h-44 sm:w-full"
                  >
                    <img
                      src={item.posterUrl}
                      alt={item.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white/90 backdrop-blur-md">
                      #{idx + 1}
                    </span>
                    <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-[#f5c518] backdrop-blur-md">
                      <Star className="h-2.5 w-2.5 fill-[#f5c518]" />
                      {item.rating.toFixed(1)}
                    </span>
                  </button>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <h3 className="truncate text-sm font-medium text-white">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-white/45">
                        {item.releaseYear} · {item.mediaType === "tv" ? "TV" : lang === "es" ? "Película" : "Movie"}
                      </p>
                      {reason && (
                        <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-white/60">
                          {reason}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          cancelSpeech();
                          stopListening();
                          onWatchTrailer(item);
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/12 px-2.5 py-1.5 text-[11px] font-medium text-white transition hover:bg-white/20"
                      >
                        <Play className="h-3 w-3 fill-white" />
                        <span>{lang === "es" ? "Tráiler" : "Trailer"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleWatchlist(item)}
                        aria-label={saved ? "Saved" : "Save"}
                        className={`inline-flex items-center justify-center rounded-lg border px-2.5 py-1.5 text-[11px] transition ${
                          saved
                            ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                            : "border-white/12 bg-white/[0.04] text-white/75 hover:border-white/25 hover:text-white"
                        }`}
                      >
                        {saved ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          cancelSpeech();
                          stopListening();
                          onOpenDetail(item);
                        }}
                        aria-label={lang === "es" ? "Detalles" : "Details"}
                        className="inline-flex items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-white/70 transition hover:border-white/25 hover:text-white"
                      >
                        <Info className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Bottom Minimalist Voice / Keyboard Dock */}
      <footer className="relative z-20 mx-auto w-full max-w-2xl px-4 pb-6 pt-2 sm:pb-8">
        {/* Subtle Suggested Replies */}
        {suggestedReplies.length > 0 && status !== "listening" && status !== "thinking" && (
          <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
            {suggestedReplies.slice(0, 3).map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendMessage(prompt)}
                className="rounded-full border border-white/[0.1] bg-white/[0.03] px-3.5 py-1.5 text-[11px] text-white/60 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {/* Expandable Keyboard Input */}
        {showKeyboard && (
          <form onSubmit={handleSubmitText} className="mb-4 flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={draftInput}
              onChange={(e) => {
                if (status === "speaking") cancelSpeech();
                setDraftInput(e.target.value);
              }}
              placeholder={
                lang === "es"
                  ? "Describe una trama, actor, director o ánimo..."
                  : "Describe a plot, actor, director, or mood..."
              }
              className="flex-1 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-white/35 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draftInput.trim() || status === "thinking"}
              aria-label={lang === "es" ? "Enviar" : "Send"}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        )}

        {/* Discreet Mic + Keyboard Controls */}
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => {
              setShowKeyboard((prev) => {
                const next = !prev;
                if (next) {
                  setTimeout(() => inputRef.current?.focus(), 60);
                }
                return next;
              });
            }}
            aria-label={lang === "es" ? "Mostrar teclado" : "Toggle keyboard"}
            className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
              showKeyboard
                ? "border-white/30 bg-white/15 text-white"
                : "border-white/12 bg-white/[0.04] text-white/55 hover:border-white/25 hover:text-white"
            }`}
          >
            <Keyboard className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleWaveOrMicTap}
            aria-label={statusLabel}
            className={`relative flex h-14 w-14 items-center justify-center rounded-full border transition ${
              status === "listening"
                ? "border-emerald-400/70 bg-emerald-400/15 text-emerald-300 shadow-[0_0_28px_rgba(52,211,153,0.4)]"
                : status === "speaking"
                  ? "border-cyan-400/60 bg-cyan-400/15 text-cyan-200 shadow-[0_0_24px_rgba(34,211,238,0.3)]"
                  : "border-white/20 bg-white/[0.08] text-white hover:border-white/40 hover:bg-white/[0.14]"
            }`}
          >
            {status === "listening" ? (
              <MicOff className="h-5 w-5" />
            ) : (
              <Mic className="h-5 w-5" />
            )}
          </button>

          <div className="h-11 w-11" aria-hidden="true" />
        </div>
      </footer>
    </div>
  );
}
