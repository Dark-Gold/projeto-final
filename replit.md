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
- **OpenAI API** (GPT-4o-mini model) powers multiple AI features
- AI utilities:
  - `aiPsychologist.js` - Handles conversational responses with a psychologist-like persona
  - `emotionalSummary.js` - Generates objective emotional analysis summaries for staff
  - `toxicityDetector.js` - Analyzes messages for toxic content (score 0-100, categories)
  - `contentFilter.js` - Detects inappropriate content (sexual, violence, drugs, spam, gore, illegal)
  - `roleplayAI.js` - Chat with fictional characters (10 characters: Naruto, Goku, Luffy, Pikachu, etc)
  - `storyGenerator.js` - Generates creative stories with 8 genres and 3 length options
  - `rpgMaster.js` - Interactive RPG adventures with HP/gold/XP/inventory system
- The AI has strict safety guardrails: no diagnoses, crisis escalation protocols, and professional help referrals

### AI Commands
- `/roleplay chat` - Converse with 10 fictional characters (Naruto, Goku, Luffy, Pikachu, Vegeta, Sakura, Batman, Homem-Aranha, Wednesday, Elsa)
- `/roleplay lista` - View available characters
- `/roleplay limpar` - Clear conversation history with a character
- `/historia` - Generate AI stories with customizable theme, genre (8 options), and length
- `/rpg iniciar` - Start interactive RPG adventure with 5 scenarios and 6 character classes
- `/rpg status` - View character stats (HP, level, XP, gold, inventory)
- `/rpg encerrar` - End current adventure
- RPG uses interactive buttons for choices instead of text commands

### Data Persistence
- **JSON file-based storage** for all persistent data:
  - `economy.json` - User balances and daily reward timestamps
  - `xp.json` / `levels.json` - Per-server XP and level data
  - `config.json` - Bot configuration and feature toggles
  - `profiles.json` - User profile customization (color, bio, banner)
  - `data/rpg_sessions.json` - Active RPG adventure sessions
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
- Dashboard pages organized in sections:
  - **Principal:**
    - **Servidores** - Server configuration management
    - **Estatísticas** - Personal stats (Noxis balance, XP, level, active servers)
    - **Recompensa Diária** - Daily Noxis claim (exclusive to dashboard)
  - **Comunidade:**
    - **Ranking** - Global leaderboard with Top Noxis and Top XP tabs
    - **Conquistas** - 10 achievements to unlock based on progress
  - **Extras:**
    - **Meu RPG** - View RPG character status, HP, inventory, gold
    - **Loja** - Buy items (titles, badges, boosts) with Noxis currency
    - **Personalização** - Profile customization (color, bio, banner)
    - **Comandos** - Bot commands reference
- Per-server configuration categories:
  - **Atendimento Emocional** - Ticket system settings, auto-close time, log channel, custom ticket message
  - **Boas-vindas e Despedida** - Welcome/goodbye messages with variables ({user}, {username}, {server}, {memberCount})
  - **Moderação** - Anti-link, anti-spam (configurable limit), anti-palavrões, mod logs
  - **Moderação com IA** - Detector de toxicidade, filtro de conteúdo inapropriado (ambos via OpenAI)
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