# InterviewAI — AI-Powered Mock Interview Platform

A full-stack AI mock interview platform with real-time voice conversations powered by Google Gemini. The AI interviewer listens, adapts, follows up on weak answers, and generates detailed feedback reports.

**100% Free Stack** · No credit card required

---

## ⚡ Setup in 5 Commands

```bash
# 1. Clone and enter the directory
cd interview-platform

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.local.example .env.local
# Then edit .env.local with your keys (see below)

# 4. Run the dev server
npm run dev

# 5. Open in Chrome (required for voice)
# http://localhost:3000
```

---

## 🔑 Environment Variables

Edit `.env.local` with the following values:

### MongoDB Atlas (Free M0 Cluster)
1. Go to [mongodb.com/atlas](https://www.mongodb.com/atlas) → Create free account
2. Create a **Free M0 Cluster**
3. Add a database user (username + password)
4. Add your IP to Network Access (or `0.0.0.0/0` for all)
5. Get the connection string: **Connect → Drivers → Copy**

```env
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/interview-platform?retryWrites=true&w=majority
```

### Google Gemini API Key (Free Tier)
1. Go to [aistudio.google.com](https://aistudio.google.com)
2. Click **Get API Key** → Create API key
3. Copy the key

```env
GEMINI_API_KEY=AIza...your-key-here
```

### JWT Secret
Generate a random string:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

```env
JWT_SECRET=your-generated-secret-here
```

---

## 🏗️ Tech Stack

| Layer | Technology | Cost |
|-------|-----------|------|
| Frontend | Next.js 14 + Tailwind CSS | Free |
| Backend | Next.js API Routes | Free |
| Database | MongoDB Atlas M0 | Free |
| LLM | Google Gemini 2.0 Flash | Free (~1500 req/day) |
| STT | Browser Web Speech API | Free |
| TTS | Browser SpeechSynthesis | Free |

**Total: $0/month**

---

## 🎙️ How the Voice Interview Works

```
Candidate speaks
    → Browser SpeechRecognition (STT, free)
    → POST /api/sessions/[id]/turn
    → LangGraph Engine (6 nodes)
    → Google Gemini 2.0 Flash
    → AI response text
    → Browser SpeechSynthesis (TTS, free)
    → Mic re-activates automatically
```

The conversation engine maintains full context and decides whether to:
- **Follow up** (score ≤ 2/5 → "Can you be more specific about X?")
- **Move on** (score ≥ 3/5 → Next topic)
- **Close** (after 7+ questions or 28+ minutes)

---

## 📋 Interview Types

| Type | AI Persona | Focus |
|------|-----------|-------|
| Behavioral | Alex | STAR method, leadership, conflict |
| Technical | Sam | Depth, debugging, tradeoffs |
| System Design | Jordan | Architecture, scale, bottlenecks |
| HR / Culture | Riley | Values, motivation, judgment |

---

## ⚠️ Browser Requirement

The voice interview requires **Google Chrome** or **Microsoft Edge**. Firefox does not support the Web Speech API. The app shows a warning if an unsupported browser is detected.

---

## 📁 Project Structure

```
app/
├── api/                  # Next.js API routes
│   ├── auth/             # signup, login
│   ├── sessions/         # create, turn, end, list
│   └── reports/          # feedback report
├── auth/                 # Login & Signup pages
├── setup/                # Interview type selection
├── interview/            # Voice interview UI
├── report/[id]/          # Feedback report
└── dashboard/            # Session history

lib/
├── engine/
│   ├── graph.ts          # LangGraph conversation engine
│   └── types.ts          # State schemas, personas, topics
├── mongodb.ts            # DB connection
├── auth.ts               # JWT utilities
└── gemini.ts             # Gemini API client

models/                   # Mongoose schemas
hooks/                    # React hooks (STT, TTS, interview loop)
```
