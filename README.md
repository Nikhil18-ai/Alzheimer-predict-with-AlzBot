# AlzPredict — with AlzBot AI Chatbot 🧠💬

Everything from the original project is **identical**. The only additions are:

| File | What changed |
|---|---|
| `src/components/AlzBot.tsx` | **NEW** — floating chatbot component |
| `src/pages/PredictPage.tsx` | `<AlzBot />` added at the bottom (2 lines); nudge text in result card |
| `vite.config.ts` | Anthropic API proxy added |
| `server/proxy.ts` | Rewired to inject `ANTHROPIC_API_KEY` server-side |
| `.env.example` | `VITE_ANTHROPIC_API_KEY` added |

---

## Setup (same as before + 1 extra step)

```powershell
# 1. Install dependencies (unchanged)
npm install

# 2. Copy env file
copy .env.example .env.local

# 3. Open .env.local and add your Anthropic key
#    VITE_ANTHROPIC_API_KEY=sk-ant-...
#    Get a key at: https://console.anthropic.com/

# 4. Run dev server (unchanged)
npm run dev
```

Open http://localhost:5173

---

## How AlzBot works

1. A **💬 chat button** floats in the bottom-right corner of the Predict page.
2. After running a prediction, the result card shows a nudge to open AlzBot.
3. AlzBot receives the **prediction result + form data** as context — so its
   answers are personalised to the patient.
4. Users can ask follow-up questions, get plain-English explanations, lifestyle
   tips, and recommendations.
5. The API key is injected by the Vite dev-server proxy — it never appears in
   the browser bundle.

---

## Original features — 100% unchanged

- React 18 + Vite + TypeScript
- Three themes (Light / Dark / Purple Aurora)
- Animated neural background
- Animated BrainIcon
- 32-field assessment form with tooltips
- Client-side logistic regression (83% accuracy)
- Loading page animation
- Responsive Navbar
- Home page (Hero / About / Features / CTA / Footer)
