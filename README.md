# Wopsclaw EA

A privacy-first, open-source personal executive assistant that runs in your terminal and works through WhatsApp.

## Overview
Wopsclaw EA is a self-hosted AI assistant that turns your WhatsApp voice notes and messages into structured actions—Google Calendar events, Gmail drafts, and reminders—without compromising privacy. It runs locally on your machine, giving you full control over your data and AI provider.

## ✨ Key Features
- **Terminal-First Interface**: Run `npx wopsclaw` or install globally—everything works in your command prompt.
- **Privacy by Default**: All data stays on your machine. No telemetry, no hidden tracking.
- **Flexible AI Providers**: Use Ollama (100% local, free), OpenAI, or Groq—swap with one command.
- **WhatsApp-Native**: Operates in your WhatsApp self-chat—no extra apps to install.
- **Action Approval**: Zero external actions without your explicit confirmation (👍 reaction or "confirm").
- **Optional Google Integration**: Enable Calendar events and Gmail drafts only when you want them.
- **Offline-Capable**: With Ollama, works completely offline—no internet needed for AI processing.

## 🛠️ How It Works
1. You send a voice note or text to your WhatsApp self-chat.
2. Wopsclaw picks it up via Baileys (local WhatsApp Web).
3. Audio is transcribed (if voice) using Whisper (via OpenAI API or local alternative).
4. Your chosen LLM (Ollama/OpenAI/Groq/OpenRouter) extracts intent: *"Schedule meeting with Alex tomorrow at 3pm"*.
5. The system proposes an action and waits for your WhatsApp confirmation.
6. Upon 👍, it creates a Calendar event or Gmail draft via Google APIs (if enabled).
7. All reminders/context are stored in a local SQLite database.

## 🚀 Getting Started (Zero to Running in 2 Minutes)

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- WhatsApp installed on your phone
- (Optional but recommended) [Ollama](https://ollama.com/) for local AI

### Installation
```bash
# Option 1: Run directly with npx (no install needed)
npx wopsclaw

# Option 2: Install globally
npm install -g wopsclaw
wopsclaw
```

### First-Time Setup Wizard
The first run launches an interactive setup:
1. **Your WhatsApp Number**: Enter the number (with country code) that will control the assistant.
2. **AI Provider**: Choose Ollama (recommended, private), OpenAI, or Groq.
   - If Ollama: The wizard verifies `http://localhost:11434` is running and suggests `ollama pull llama3.3`.
   - If OpenAI/Groq: Enter your API key.
3. **Google Workspace** (Optional): 
   - Type `y` to enable Calendar/Gmail integration.
   - Follow the browser-based OAuth flow (limited scopes: create/edit events, draft emails only).
4. **Done**: The wizard saves a `.env` file in your project directory (or `~/.wopsclaw/` for global installs).

### Running
After setup, simply run:
```bash
wopsclaw
```
You'll see:
```
🟢 Wopsclaw EA Active | Listening to WhatsApp...
📱 Scan the QR code below with your WhatsApp to link:
[QR CODE DISPLAYED IN TERMINAL]
```
Scan the QR with WhatsApp → Settings → Linked Devices → Link a Device.

Once linked, send a voice note or message to your **WhatsApp self-chat** (chat with your own number) and watch it work!

## 🔐 Privacy & Security
- **Data Lives With You**: Memories, sessions, and configs stored locally (SQLite + encrypted files).
- **No Telemetry**: By default, zero data leaves your machine. Enable `ENABLE_TELEMETRY=true` only if you wish to help improve the tool.
- **Minimal Google Scopes**: If enabled, Wopsclaw only requests:
  - `https://www.googleapis.com/auth/calendar.events` (create/edit)
  - `https://www.googleapis.com/auth/gmail.compose` (drafts only—no sending/reading access)
- **WhatsApp Disclaimer**: This tool uses unofficial WhatsApp Web APIs. Use at your own risk—we are not affiliated with WhatsApp/Meta.

## ⚙️ Configuration & Customization
All settings live in `.env` (or `~/.wopsclaw/config.env` for global installs). Key options:

```env
# Core
AUTHORIZED_USER_NUMBER=15551234567   # Your WhatsApp number (country code, no +)
LLM_PROVIDER=ollama                  # ollama | openai | groq

# Ollama (Local AI)
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=llama3.3

# OpenAI (Cloud)
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini

# Groq (Cloud)
GROQ_API_KEY=...
GROQ_MODEL=llama-3.3-70b-versatile

# Google (Optional - leave blank to disable)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3000/oauth2callback

# Embeddings/Memory
EMBEDDING_PROVIDER=ollama            # ollama | openai | none
OLLAMA_EMBEDDING_MODEL=nomic-embed-text

# Server
DASHBOARD_PORT=3000                  # Set 0 to disable dashboard
ENABLE_TELEMETRY=false
```

### Switching AI Providers
```bash
# To use OpenAI instead of Ollama:
wopsclaw config set LLM_PROVIDER openai
wopsclaw config set OPENAI_API_KEY your_key_here
# Then restart

# To pull a different Ollama model:
ollama pull mistral
wopsclaw config set OLLAMA_MODEL mistral
```

### Commands
```bash
wopsclaw               # Start the assistant (same as: wopsclaw start)
wopsclaw start         # Start the Wopsclaw EA server/daemon
wopsclaw setup         # Run the interactive setup wizard
wopsclaw onboard       # Alias for setup (WhatsApp onboarding focus)
wopsclaw config        # Manage configuration (view/edit/set/list)
wopsclaw doctor        # Run system diagnostics
wopsclaw logs          # View recent activity logs
wopsclaw google        # Manage Google Workspace integration
wopsclaw google:status     # Check Google authorization status
wopsclaw google:connect    # Authorize Google Workspace access
wopsclaw google:disconnect # Revoke Google access
wopsclaw google:scopes     # Show requested Google API scopes
wopsclaw version       # Show version number
wopsclaw help          # Show help documentation
```

## 📦 Technology Stack
- **Runtime**: Node.js + TypeScript (ESM)
- **WhatsApp**: [Baileys](https://github.com/whiskeysockets/baileys) (official WhatsApp Web)
- **AI Providers**: 
  - Local: Ollama (via REST API)
  - Cloud: OpenAI, Groq APIs
- **Speech-to-Text**: OpenAI Whisper API (configurable; future: local Whisper.cpp)
- **Database**: SQLite (via better-sqlite3) for persistence
- **Google**: `@googleapis` library (limited scopes)
- **Terminal**: Built-in Node.js `readline` + `qrcode-terminal` for QR codes
- **Optional Dashboard**: Express.js + Socket.IO (port 3000)

## 🤝 Contributing
We welcome contributions! See [CONTRIBUTING.md](.github/CONTRIBUTING.md) for:
- Development setup
- Code style guidelines
- How to add new LLM providers
- Adding new integrations (Todoist, Notion, etc.)

## 📄 License
MIT License – see [LICENSE](LICENSE) for details.

## ❓ Frequently Asked Questions

**Q: Does this read my WhatsApp chats?**  
A: It only monitors your **self-chat** (chat with your own number) for security and privacy. It does not access other conversations.

**Q: Can I run this on a server/VPS?**  
A: Yes! Use the manual pairing option during setup (enter your number instead of scanning QR). You'll receive a verification code via WhatsApp.

**Q: What if I don't want Google integration?**  
A: Simply leave `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` blank during setup—the related features are disabled automatically.

**Q: Is my data safe if I use Ollama?**  
A: Absolutely. With Ollama, all LLM processing happens locally on your machine—no data leaves your computer.

**Q: How do I completely remove Wopsclaw from my system?**  
A: 
1. Stop the process (`Ctrl+C`)
2. Delete the `.wopsclaw` directory (`rm -rf ~/.wopsclaw`)
3. If installed globally: `npm uninstall -g wopsclaw`

## 🙏 Acknowledgments
- [Baileys](https://github.com/whiskeysockets/baileys) for WhatsApp Web implementation
- [Ollama](https://ollama.com/) for making local LLMs accessible
- The open-source AI community for models like Llama 3

---
*Built with ❤️ for founders who value focus, privacy, and getting things done.*
