# Denoxis Bot

## Overview

Denoxis Bot is a Discord bot built with discord.js v14 that provides emotional support services, economy features, and leveling systems. The bot includes an AI-powered emotional support assistant using OpenAI's GPT models, a ticket-based private counseling system, and gamification elements like XP, levels, and virtual currency.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Bot Framework
- **Discord.js v14** handles all Discord interactions including slash commands, buttons, and message handling
- Commands are organized in the `/commands` directory and loaded dynamically
- The bot uses a Collection-based command handler pattern standard for discord.js bots

### AI Integration
- **OpenAI API** (GPT-4o-mini model) powers the emotional support assistant
- Two AI utilities exist:
  - `aiPsychologist.js` - Handles conversational responses with a psychologist-like persona
  - `emotionalSummary.js` - Generates objective emotional analysis summaries for staff
- The AI has strict safety guardrails: no diagnoses, crisis escalation protocols, and professional help referrals

### Data Persistence
- **JSON file-based storage** for all persistent data:
  - `economy.json` - User balances and daily reward timestamps
  - `xp.json` / `levels.json` - Per-server XP and level data
  - `config.json` - Bot configuration and feature toggles
- Each JSON file has dedicated helper modules (`economy.js`, `levels.js`) with CRUD operations

### Ticket System
- Private support channels created per-user for emotional support sessions
- Channels have restricted permissions (only user, bot, and staff can view)
- Auto-close functionality configurable via `autoCloseTime` setting
- Staff logging channel for session summaries

### Web Dashboard
- **Express.js v5** server with Discord OAuth2 authentication
- Session persistence via localStorage (auto-restore on page refresh)
- Modern Loritta-inspired design with purple/blue gradient theme
- Dashboard pages:
  - **Servidores** - Server configuration management
  - **Recompensa Diária** - Daily Noxis claim (exclusive to dashboard)
- Per-server configuration categories:
  - **Atendimento Emocional** - Ticket system settings, auto-close time, log channel, custom ticket message
  - **Boas-vindas e Despedida** - Welcome/goodbye messages with variables ({user}, {username}, {server}, {memberCount})
  - **Moderação** - Anti-link, anti-spam (configurable limit), anti-palavrões, mod logs
  - **Auto-Role** - Automatic role assignment on member join
  - **Economia** - Toggle, work min/max values, work cooldown, rob success chance
  - **XP e Níveis** - Level up channel, XP per message, XP multiplier, level notifications, custom level up message

### Economy & Leveling
- Virtual currency (Noxis) system with commands: balance, work, pay, rob
- **Daily rewards are claimed exclusively through the web dashboard** (not Discord commands)
- Daily values are random between 300-700 Noxis (not configurable)
- Dashboard shows wallet with current balance and daily claim button with cooldown timer
- XP system with per-server tracking and title progression
- Leaderboard and rank display commands
- Titles unlock at level milestones (1, 20, 40, 70, 90, 110, 140, 200)

## External Dependencies

### APIs & Services
- **Discord API** - Bot functionality and OAuth2 authentication
- **OpenAI API** - GPT-4o-mini for AI-powered emotional support responses

### Environment Variables Required
- `TOKEN` - Discord bot token
- `CLIENT_ID` - Discord application client ID
- `CLIENT_SECRET` - Discord OAuth2 client secret
- `REDIRECT_URI` - OAuth2 callback URL
- `OPENAI_KEY` - OpenAI API key
- `SESSION_SECRET` - Express session encryption key

### NPM Packages
- `discord.js` - Discord bot framework
- `openai` - OpenAI API client
- `express` - Web server
- `express-session` - Session management
- `node-fetch` - HTTP requests for OAuth2
- `dotenv` - Environment variable loading