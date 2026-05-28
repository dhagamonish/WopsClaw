# Wopsclaw AI

Your WhatsApp-native executive assistant - turn conversations into actions without leaving the chat.

## ✨ What Makes Wopsclaw Different

- **WhatsApp-First**: Works in your existing WhatsApp - no new apps to learn
- **Simple Setup**: Configure in <2 minutes with guided wizard
- **Privacy Built-In**: Self-hosted by default - your data stays on your device
- **Zero Friction**: Natural language understanding, no special commands needed
- **Smart Confirmation**: Review suggestions before any action is taken

## 🚀 Getting Started in 60 Seconds

### 1. One-Command Install
```bash
npm install
```

### 2. Guided Setup (Takes 90 Seconds)
```bash
npm run setup
```

Just answer 3 simple questions:
1. **Your WhatsApp number** (for security - this is who can control the assistant)
2. **AI preference**: Ollama (100% private/local) or OpenAI/Groq/OpenRouter (cloud)
3. **Google integration**: Enable Calendar & Gmail? (y/n - optional)

### 3. Start & Connect
```bash
npm start
```

You'll see a QR code - **scan it once with WhatsApp** and you're done!

### 4. Start Being Productive
Send messages to your own WhatsApp like:
- _"Remind me to water plants at 6pm"_
- _"Schedule coffee with Jess tomorrow at 2pm"_
- _"Draft email to team: Q3 looks great, sending details Friday"_
- _(Send a voice note)_"Hey wopsclaw, remind me to call mom when I leave office"

You'll get a simple confirmation: _"Set reminder for 6pm today? [Yes] [No]"_

That's it. No complex menus, no special syntax. Just talk naturally.

## 🔐 Privacy & Security - By Design

**Your data, your rules:**
- ✅ **Self-hosted**: Runs on your machine - no data leaves unless you enable Google
- ✅ **Whitelist control**: Only messages from YOUR number are processed
- ✅ **Incognito mode**: With Ollama, 100% offline processing
- ✅ **Google least privilege**: If enabled, only calendar create & email draft permissions
- ✅ **No telemetry**: Zero data collection by default
- ✅ **Session secure**: WhatsApp links only to your authorized device

## 💬 How It Actually Works (Simple Version)

1. **You chat**: Send a message or voice note to your own WhatsApp number
2. **Wopsclaw hears it**: Listens only to your self-chat for security
3. **AI understands**: Extracts what you want to do ("set reminder", "schedule meeting")
4. **You confirm**: See a simple Yes/No choice in WhatsApp
5. **Action happens**: Creates calendar event, reminder, or email draft
6. **All done**: You're back to chatting - no app switching needed

## 🛠️ For the Curious User

### Available Commands
```bash
# Start assistant (same as: wopsclaw)
npm start

# Run setup again
npm run setup

# System health check
npm run doctor

# View activity (when debugging)
npm run logs

# Manage Google connection
npm run google --status
npm run google --connect
npm run google --disconnect

# Show version
npm run version
```

### Configuration File
After setup, your settings are in `.env`:
```env
# Your security number (found in WhatsApp Settings → Account)
AUTHORIZED_USER_NUMBER=15551234567

# Your AI choice (ollama = private/local)
LLM_PROVIDER=ollama

# Ollama settings (if using)
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=llama3.3

# Google (blank = disabled)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

## 🙋‍♀️ Frequently Asked Questions

**Do I need to type my number AND scan QR?**
- No! You type your number ONCE during setup for security
- The QR scan is just to link WhatsApp to this instance (like WhatsApp Web)
- After initial link, WhatsApp remembers the device - no repeated scanning

**Why do I see technical logs?**
- During setup: You see only progress messages and simple prompts
- During operation: Only errors and confirmations appear by default
- Technical logs are available via `npm run logs` if you need to debug

**Can I use this without Google?**
- Absolutely! Leave Google fields blank during setup
- Works perfectly with local reminders only
- Add Google integration later anytime with `npm run google --connect`

**What if I want maximum privacy?**
- Choose Ollama during setup (it's the recommended option)
- Install Ollama from ollama.com (one-click installer)
- Run `ollama serve` and `ollama pull llama3.3` once
- Your AI processing stays 100% on your machine - no internet needed for AI

**Is my WhatsApp data safe?**
- Wopsclaw ONLY reads messages sent TO your own number FROM your own number
- It's like having a smart filter on your self-chat - nothing else is accessed
- Think of it as "WhatsApp filters" rather than another app reading your chats

## 🔧 Troubleshooting Made Simple

| If you see... | Just try... |
|---------------|-------------|
| "Not responding to messages" | Verify you're messaging YOUR OWN NUMBER (check WhatsApp Settings → Account) |
| "QR code not scanning" | Make sure your phone camera can see the whole code, increase screen brightness |
| "AI not responding" | If using Ollama: run `ollama serve` in another terminal first |
| "Want to start over" | Run `npm run setup` again - it will guide you through clean setup |

## 💡 Pro Tips

- **Voice notes work great**: Speak naturally - "Remind me to buy milk when I leave work"
- **Be specific**: "Schedule team meeting" → "Schedule team meeting with Alex and Sam Thursday at 3pm about project update"
- **You're in control**: Every action shows a confirmation first - nothing happens without your "Yes"
- **Want to test?**: Try "ping" - should suggest setting a reminder (if configured)
- **Need help?**: `npm run doctor` checks system health in plain English

## 📦 What's Under the Hood (For the Technically Curious)

- **WhatsApp connection**: Uses official Baileys library (same as WhatsApp Web)
- **AI choices**: 
  - Ollama: 100% local, private, free (recommended)
  - OpenAI/Groq: Cloud-based, fastest
  - OpenRouter: Access to 100+ models via single API key
- **Database**: Encrypted SQLite stores reminders & memories locally
- **Extensions**: Plug-in framework makes adding Todoist, Notion, etc. easy
- **Built with**: Node.js/TypeScript, designed for simplicity and reliability

---

## Ready to Reduce Context Switching?

**One-time setup → Forever productivity gains**

*Stop copying from WhatsApp to your calendar/reminder apps.*
*Start letting your conversations create actions automatically.*

[Get started now](#-getting-started-in-60-seconds) → [Setup wizard](#2-guided-setup-takes-90-seconds) → [Productive chatting](#4-start-being-productive)