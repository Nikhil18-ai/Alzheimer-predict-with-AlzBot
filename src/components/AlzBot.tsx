import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MessageCircle, X, Send, Bot, Loader2, Sparkles, ChevronDown, KeyRound } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PredictionResult } from "@/lib/predict";

// ─── Types ───────────────────────────────────────────────────────────────────
interface Message {
  role: "user" | "assistant";
  content: string;
}

interface AlzBotProps {
  prediction?: PredictionResult | null;
  formData?: Record<string, string>;
}

// ─── Groq free API call (OpenAI-compatible) ───────────────────────────────────
// Sign up free at: https://console.groq.com  → API Keys
// Free tier: 14,400 requests/day, no credit card needed
async function callGroq(
  messages: Message[],
  systemPrompt: string,
  apiKey: string
): Promise<string> {
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "llama-3.1-8b-instant",   // free, very fast
      max_tokens: 800,
      temperature: 0.7,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const msg = (err as { error?: { message?: string } }).error?.message ?? `HTTP ${response.status}`;
    if (response.status === 401) throw new Error("Invalid API key. Check your Groq key.");
    if (response.status === 429) throw new Error("Rate limit reached. Try again in a moment.");
    throw new Error(msg);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? "Sorry, I could not generate a response.";
}

// ─── System prompt ────────────────────────────────────────────────────────────
function buildSystemPrompt(
  prediction: PredictionResult | null | undefined,
  formData: Record<string, string> | undefined
): string {
  let context = "";

  if (prediction) {
    const prob = (prediction.probability * 100).toFixed(1);
    const conf = (prediction.confidence * 100).toFixed(1);
    const outcome = prediction.positive
      ? "Alzheimer's risk DETECTED"
      : "No Alzheimer's detected (low risk)";
    context += `\n\nCURRENT PREDICTION RESULT:\n- Outcome: ${outcome}\n- Probability: ${prob}%\n- Confidence: ${conf}%`;
  }

  if (formData) {
    const keys = [
      "Age","Gender","MMSE","FunctionalAssessment","ADL",
      "FamilyHistoryAlzheimers","Depression","Diabetes",
      "Hypertension","CardiovascularDisease","Smoking","BMI",
      "MemoryComplaints","Forgetfulness","Confusion","BehavioralProblems",
    ];
    const lines = keys
      .filter((k) => formData[k] !== undefined)
      .map((k) => `  ${k}: ${formData[k]}`)
      .join("\n");
    if (lines) context += `\n\nPATIENT KEY DATA:\n${lines}`;
  }

  return `You are AlzBot, a compassionate and knowledgeable AI health assistant for the AlzPredict Alzheimer's risk assessment tool.

Your job:
- Answer questions about Alzheimer's disease clearly and simply
- Explain the prediction result in plain language
- Give practical, evidence-based lifestyle and health recommendations
- Be warm, supportive, and empathetic — patients and families may be worried
- Always remind users this is an educational tool, not a medical diagnosis
- Keep answers concise: 2-4 short paragraphs or a short bullet list
${context}

Never diagnose. Always recommend consulting a qualified healthcare professional for medical decisions.`;
}

// ─── Suggested questions ─────────────────────────────────────────────────────
const SUGGESTED = [
  "What does this result mean?",
  "What are the key risk factors?",
  "What lifestyle changes can help?",
  "What is an MMSE score?",
  "When should I see a doctor?",
];

// ─── API key storage key ──────────────────────────────────────────────────────
const STORAGE_KEY = "alzbot_groq_key";

// ─── Message bubble ───────────────────────────────────────────────────────────
function Bubble({ msg }: { msg: Message }) {
  const isUser = msg.role === "user";
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cn("flex gap-2 items-end", isUser ? "justify-end" : "justify-start")}
    >
      {!isUser && (
        <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center shrink-0 mb-0.5">
          <Bot className="w-3.5 h-3.5 text-primary" />
        </div>
      )}
      <div
        className={cn(
          "max-w-[84%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
          isUser
            ? "bg-primary text-primary-foreground rounded-br-sm"
            : "bg-muted text-foreground rounded-bl-sm border border-border"
        )}
        style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
      >
        {msg.content}
      </div>
    </motion.div>
  );
}

// ─── API key entry screen ─────────────────────────────────────────────────────
function KeyScreen({ onSave }: { onSave: (key: string) => void }) {
  const [val, setVal] = useState("");
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-5 gap-4 text-center">
      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
        <KeyRound className="w-6 h-6 text-primary" />
      </div>
      <div>
        <p className="font-heading font-semibold text-foreground text-sm mb-1">Connect AlzBot</p>
        <p className="text-xs text-muted-foreground leading-relaxed">
          AlzBot uses <strong>Groq</strong> — 100% free, no credit card needed.
        </p>
      </div>
      <a
        href="https://console.groq.com/keys"
        target="_blank"
        rel="noopener noreferrer"
        className="text-xs text-primary underline underline-offset-2 hover:text-primary/80 transition-colors"
      >
        1. Get your free API key at console.groq.com →
      </a>
      <div className="w-full">
        <p className="text-xs text-muted-foreground mb-1.5 text-left">2. Paste it here:</p>
        <input
          type="password"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && val.trim() && onSave(val.trim())}
          placeholder="gsk_..."
          className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary"
        />
      </div>
      <button
        onClick={() => val.trim() && onSave(val.trim())}
        disabled={!val.trim()}
        className={cn(
          "w-full py-2 rounded-lg text-sm font-medium transition-all",
          val.trim()
            ? "bg-primary text-primary-foreground hover:bg-primary/90"
            : "bg-muted text-muted-foreground cursor-not-allowed"
        )}
      >
        Connect — it's free ✓
      </button>
      <p className="text-[10px] text-muted-foreground">
        Key saved locally in your browser. Never sent anywhere except Groq.
      </p>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function AlzBot({ prediction, formData }: AlzBotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [apiKey, setApiKey] = useState<string>(() => {
    try { return localStorage.getItem(STORAGE_KEY) ?? ""; } catch { return ""; }
  });
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const saveKey = (key: string) => {
    try { localStorage.setItem(STORAGE_KEY, key); } catch {}
    setApiKey(key);
    setMessages([]);
  };

  // Welcome message on first open (after key is set)
  useEffect(() => {
    if (isOpen && apiKey && messages.length === 0) {
      setMessages([{
        role: "assistant",
        content: prediction
          ? `Hi! I'm AlzBot 🧠\n\nI can see your prediction result. Ask me anything about it — what it means, what the risk factors are, or what lifestyle changes could help.`
          : `Hi! I'm AlzBot 🧠\n\nI'm your free AI assistant for this Alzheimer's risk tool. Run the prediction first for personalised answers, or ask me anything about Alzheimer's disease right now!`,
      }]);
    }
  }, [isOpen, apiKey]);

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Focus input
  useEffect(() => {
    if (isOpen && apiKey) setTimeout(() => inputRef.current?.focus(), 300);
  }, [isOpen, apiKey]);

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading || !apiKey) return;
    setInput("");
    setError(null);
    setShowSuggestions(false);

    const userMsg: Message = { role: "user", content: trimmed };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setIsLoading(true);

    try {
      const systemPrompt = buildSystemPrompt(prediction, formData);
      const reply = await callGroq(updated, systemPrompt, apiKey);
      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setError(msg);
      // If key is invalid, let user re-enter it
      if (msg.toLowerCase().includes("invalid api key") || msg.includes("401")) {
        setApiKey("");
        try { localStorage.removeItem(STORAGE_KEY); } catch {}
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* ── Floating button ── */}
      <motion.button
        onClick={() => setIsOpen((o) => !o)}
        className={cn(
          "fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full shadow-2xl",
          "flex items-center justify-center transition-colors duration-200",
          isOpen ? "bg-destructive hover:bg-destructive/90" : "bg-primary hover:bg-primary/90"
        )}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.94 }}
        aria-label="Toggle AlzBot"
      >
        <AnimatePresence mode="wait">
          {isOpen ? (
            <motion.div key="x" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.18 }}>
              <X className="w-6 h-6 text-white" />
            </motion.div>
          ) : (
            <motion.div key="chat" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }} transition={{ duration: 0.18 }} className="relative">
              <MessageCircle className="w-6 h-6 text-white" />
              {prediction && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-secondary rounded-full border-2 border-white" />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.button>

      {/* ── Chat panel ── */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="fixed bottom-24 right-6 z-50 w-[360px] max-w-[calc(100vw-24px)] flex flex-col rounded-2xl overflow-hidden shadow-2xl border border-border"
            style={{ height: "520px", background: "hsl(var(--card))" }}
          >
            {/* Header */}
            <div
              className="flex items-center gap-3 px-4 py-3 border-b border-border shrink-0"
              style={{ background: "linear-gradient(135deg, hsl(var(--primary)/0.15) 0%, hsl(var(--secondary)/0.10) 100%)" }}
            >
              <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center">
                <Bot className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-heading font-semibold text-sm text-foreground">AlzBot</span>
                  <Sparkles className="w-3.5 h-3.5 text-secondary" />
                  <span className="text-[10px] bg-success/20 text-success border border-success/30 rounded-full px-1.5 py-0.5 font-medium">FREE</span>
                </div>
                <p className="text-xs text-muted-foreground">Powered by Groq · Llama 3.1</p>
              </div>
              {prediction && (
                <span className={cn(
                  "text-xs font-medium px-2 py-0.5 rounded-full border shrink-0",
                  prediction.positive
                    ? "bg-destructive/10 text-destructive border-destructive/20"
                    : "bg-success/10 text-success border-success/20"
                )}>
                  {prediction.positive ? "Risk detected" : "Low risk"}
                </span>
              )}
              <div className="flex items-center gap-1 ml-1">
                {apiKey && (
                  <button
                    onClick={() => { setApiKey(""); try { localStorage.removeItem(STORAGE_KEY); } catch {} setMessages([]); }}
                    title="Change API key"
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                  </button>
                )}
                <button onClick={() => setIsOpen(false)} className="text-muted-foreground hover:text-foreground transition-colors">
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            {!apiKey ? (
              <KeyScreen onSave={saveKey} />
            ) : (
              <>
                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-0">
                  {messages.map((msg, i) => <Bubble key={i} msg={msg} />)}

                  {isLoading && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-2 items-end">
                      <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                        <Bot className="w-3.5 h-3.5 text-primary" />
                      </div>
                      <div className="bg-muted border border-border rounded-2xl rounded-bl-sm px-4 py-3 flex gap-1.5 items-center">
                        {[0, 1, 2].map((i) => (
                          <motion.div key={i} className="w-1.5 h-1.5 rounded-full bg-muted-foreground"
                            animate={{ y: [0, -4, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }} />
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {error && (
                    <div className="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2">
                      ⚠️ {error}
                    </div>
                  )}
                  <div ref={bottomRef} />
                </div>

                {/* Suggested questions */}
                <AnimatePresence>
                  {showSuggestions && messages.length <= 1 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="px-4 pb-2 shrink-0"
                    >
                      <p className="text-xs text-muted-foreground mb-2">Quick questions:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {SUGGESTED.map((q) => (
                          <button key={q} onClick={() => send(q)}
                            className="text-xs bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 rounded-full px-2.5 py-1 transition-colors">
                            {q}
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Input */}
                <div className="px-3 pb-3 pt-2 border-t border-border shrink-0">
                  <div className="flex gap-2 items-center bg-muted rounded-xl px-3 py-2">
                    <input
                      ref={inputRef}
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
                      placeholder="Ask about the results or Alzheimer's…"
                      disabled={isLoading}
                      className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none disabled:opacity-50 min-w-0"
                    />
                    <button
                      onClick={() => send(input)}
                      disabled={!input.trim() || isLoading}
                      className={cn(
                        "w-7 h-7 rounded-lg flex items-center justify-center transition-all shrink-0",
                        input.trim() && !isLoading
                          ? "bg-primary hover:bg-primary/90 text-primary-foreground"
                          : "bg-muted-foreground/20 text-muted-foreground cursor-not-allowed"
                      )}
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-[10px] text-muted-foreground text-center mt-1.5">
                    Free via Groq · Not a substitute for medical advice
                  </p>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
