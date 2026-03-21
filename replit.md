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
- **Prefix Commands**: All slash commands work with configurable prefix (default: `d.`)
  - Prefix is configurable per-server via dashboard (1-5 characters)
  - Uses universal adapter that converts prefix messages to slash command execution
  - Supports command aliases (e.g., `saldo` -> `balance`, `nivel` -> `rank`)
  - Excluded commands: ticket, atendimento, painel, reload (require interactive UI)

### AI Integration
- **OpenAI API** (GPT-4o-mini model) powers multiple AI features
- AI utilities:
  - `aiPsychologist.js` - Handles conversational responses with a psychologist-like persona
  - `emotionalSummary.js` - Generates objective emotional analysis summaries for staff
  - `toxicityDetector.js` - Analyzes messages for toxic content (score 0-100, categories)
  - `contentFilter.js` - Detects inappropriate content (sexual, violence, drugs, spam, gore, illegal)
  - `storyGenerator.js` - Generates creative stories with 8 genres and 3 length options
- The AI has strict safety guardrails: no diagnoses, crisis escalation protocols, and professional help referrals

### AI Commands
- `/historia` - Generate AI stories with customizable theme, genre (8 options), and length

### Server Blacklist System
- **Owner-only**: Only user `722828613530943569` can manage the blacklist manually
- **Auto-detection on startup**: Bot scans all servers it's in at boot (5s delay) for ToS violations
- **Auto-detection on join**: Every new server is scanned when the bot joins
- **Violation detection** uses two layers:
  1. **Keyword filter** (instant): Checks server name, description, channel names, vanity URL for critical terms (CSAM, raid tools, token grabbers, scam bots, etc.)
  2. **AI confirmation** (OpenAI): If keyword match is non-critical, AI filter confirms before banning
  3. **Bot farm detection**: Flags servers where bots outnumber humans 3:1+
- **On violation found**: Bot leaves server → server added to `blacklist.json` → DM sent to server owner explaining why → DM sent to bot owner
- **Storage**: `blacklist.json` stores guild ID, name, reason, violations, timestamp, and whether auto-detected
- **Commands** (`/blacklist`):
  - `add <guild_id> <motivo>` — Manually blacklist and leave a server
  - `remove <guild_id>` — Remove server from blacklist
  - `info <guild_id>` — See details of a blacklisted server
  - `list` — Show all blacklisted servers
  - `scan <guild_id|todos>` — Manually trigger scan on one or all active servers
- **Utility**: `utils/blacklist.js` — All blacklist logic, keyword lists, and scan functions

### Data Persistence
- **JSON file-based storage** for all persistent data:
  - `economy.json` - User balances and daily reward timestamps
  - `xp.json` / `levels.json` - Per-server XP and level data
  - `config.json` - Bot configuration and feature toggles
  - `profiles.json` - User profile customization (color, bio, banner, frame, settings)
  - `inventory.json` - User purchased items from shop
- Each JSON file has dedicated helper modules (`economy.js`, `levels.js`) with CRUD operations

### Moderation Commands (with Confirmation)
- Commands `ban`, `kick`, and `mute` show an **ephemeral confirmation embed** before executing the action
- Confirmation embed shows: target user, reason, duration (for mute)
- Two buttons: **✅ Confirmar** (red for ban, blue for mute) / **❌ Cancelar**
- 30-second timeout — buttons disable automatically and show "expirado" message
- Only the moderator who ran the command can confirm or cancel
- Pending confirmations stored in `utils/confirmations.js` (in-memory Map, auto-cleared after 30s)
- Button handler prefix: `modconfirm_{type}_{moderatorId}_{timestamp}_{action}` in `index.js`

### Ticket System
- Private support channels created per-user for emotional support sessions
- Channels have restricted permissions (only user, bot, and staff can view)
- Auto-close functionality configurable via `autoCloseTime` setting
- Staff logging channel for session summaries

### Web Dashboard
- **Express.js v5** server with Discord OAuth2 authentication
- Session persistence via localStorage (auto-restore on page refresh)
- Modern Loritta-inspired design with purple/blue gradient theme
- **Bot emoji nav icons**: Sidebar navigation uses custom Discord emoji images from the bot's emoji server, loaded dynamically via `/api/bot-emojis`; bot avatar shown at top of sidebar
  - `emoji_urls.json` is saved by the bot on startup via `utils/emojis.js`
  - Fallback to Unicode emoji chars if no custom emoji exists for a nav key
- Dashboard pages organized in sections:
  - **Principal:**
    - **Servidores** - Server configuration management
    - **Estatísticas** - Personal stats (Dnx balance, XP, level, active servers)
    - **Recompensa Diária** - Daily Dnx claim (exclusive to dashboard)
  - **Comunidade:**
    - **Ranking** - Global leaderboard with Top Dnx and Top XP tabs
    - **Conquistas** - 9 achievements to unlock based on progress
    - **Servidores Parceiros** - Partner servers page; Premium subscribers can register one server for promotion; shown as cards with icon, description, and invite button
  - **Extras:**
    - **Loja** - Buy items (titles, badges, boosts, frames) with Dnx currency
    - **Loja Premium** - Buy exclusive items with real money (Stripe integration)
    - **Personalização** - Profile customization (color, bio, banner, avatar frame, privacy settings, notification settings)
    - **Comandos** - Bot commands reference
- Per-server configuration categories:
  - **Configurações Gerais** - Bot prefix (configurable per-server, default: d.)
  - **Atendimento Emocional** - Ticket system settings, auto-close time, log channel, custom ticket message
  - **Boas-vindas e Despedida** - Welcome/goodbye messages with variables ({user}, {username}, {server}, {memberCount})
  - **Moderação** - Anti-link, anti-spam (configurable limit), anti-palavrões, mod logs
  - **Moderação com IA** - Detector de toxicidade, filtro de conteúdo inapropriado (ambos via OpenAI)
  - **Auto-Role** - Automatic role assignment on member join
  - **Economia** - Toggle, work min/max values, work cooldown, rob success chance
  - **XP e Níveis** - Level up channel, XP per message, XP multiplier, level notifications, custom level up message

### Profile Customization
- **Avatar Frames**: 8 frame options (none, gold, fire, ice, emerald, ruby, amethyst, silver) + diamond (premium, 3000₦)
- **Colors**: Custom profile accent color via color picker
- **Banners**: 6 gradient banner options
- **Bio**: Custom bio text (max 100 characters)
- **Privacy Settings**: Hide balance, hide level on public profile
- **Notification Settings**: DM notifications, level up notifications

### Economy & Leveling
- Virtual currency (Dnx) system with commands: balance, work, pay, rob
- **Daily rewards are claimed exclusively through the web dashboard** (not Discord commands)
- Daily values are fixed at 1,000 Dnx (not configurable)
- Dashboard shows wallet with current balance and daily claim button with cooldown timer
- XP system with per-server tracking and title progression
- Leaderboard and rank display commands
- Titles unlock at level milestones (1, 20, 40, 70, 90, 110, 140, 200)

### Server VIP System
- **Per-server VIP plans** allow server admins to create and sell VIP subscriptions
- Each server can configure multiple VIP plans with custom names, prices, and durations
- **VIP configuration is done exclusively via web dashboard** (not Discord commands)
- Dashboard VIP settings include:
  - **Chave Pix (Manual)** - Any Pix key (CPF, email, phone, random) for manual confirmation
  - **Token MercadoPago (Automático)** - Access token for automatic QR code generation
  - Plan management: create, edit, activate/deactivate, delete plans
  - Plan fields: name, description, price (R$), duration (days), role to assign
- **Two payment modes:**
  - **Automático (MercadoPago)**: QR code and Copia e Cola generated automatically, VIP activated upon payment
  - **Manual (Chave Pix)**: Shows Pix key to user, admin confirms payment manually with `/vip confirmar`
- **Private ticket system for purchases**: When user clicks to buy VIP, a private channel (vip-compra-{userId}) is created for the transaction
  - Only the buyer and bot can see the channel
  - Payment details are displayed privately
  - Ticket can be closed by owner or admins with ManageChannels/ManageGuild permissions
- Automatic role assignment when VIP is purchased/confirmed
- Database tables:
  - `server_vip_config` - Stores VIP plan configuration per server (name, price, duration, role, mp_access_token, pix_key)
  - `server_vip_purchases` - Tracks purchases with payment status and expiration
  - `vip_pending_purchases` - Tracks manual Pix purchases awaiting admin confirmation
- Discord Commands:
  - `/vip loja` - Show available VIP plans for purchase
  - `/vip status` - Check current VIP status and expiration
  - `/vip pendentes` - [Admin] List pending manual purchases awaiting confirmation
  - `/vip confirmar id:<id>` - [Admin] Confirm a manual Pix payment
- Security features:
  - `checkGuildAccessAsync()` validates user has MANAGE_GUILD permission for API endpoints
  - Per-server payment tokens (servers configure their own MercadoPago accounts or Pix keys)
  - Atomic idempotency with unique mp_payment_id index
  - External reference validation
  - Payment amount verification
  - Role assignment fallback in status check

### Premium Mensal (Subscription System)
- Monthly subscription at R$ 14,99/month via MercadoPago (Pix)
- Replaces the old per-item premium store
- **Daily rotating items**: 30-entry rotation array cycles through 12 badges + 8 frames
  - `getTodayRotation()` uses `Math.floor(Date.now()/86400000) % 30`
  - Rotation defined in `subscriptionUtils.js` (shared between server.js and profile.js)
- **Auto-apply**: Active subscribers automatically get today's badge shown on their profile
  - Frame auto-applies if the user has no custom frame set
  - Badge is appended to `getPremiumBadges()` result for rendering
- **Dashboard page** ("Premium Mensal" in nav): shows today's rotation, subscription status, subscription offer with Pix payment
- **API endpoints**:
  - `GET /api/subscription/status` — returns active status, expiry, today's rotation, price
  - `POST /api/subscription/checkout` — generates MercadoPago Pix payment
- **Webhook**: handles `subscription_` prefixed external references in MercadoPago webhook
- **Database tables**:
  - `premium_subscriptions` — stores active subscriptions (user_id, expires_at, mp_payment_id, renewed_count)
  - `premium_purchases` / `premium_inventory` — legacy tables still used for manual badge deliveries
- **Shared module**: `subscriptionUtils.js` exports `DAILY_ROTATION`, `getTodayRotation()`, `getActiveSubscription(userId)`

## External Dependencies

### APIs & Services
- **Discord API** - Bot functionality and OAuth2 authentication
- **OpenAI API** - GPT-4o-mini for AI-powered emotional support responses
- **MercadoPago API** - Payment processing for premium store (Pix, Cartão, Boleto)

### Environment Variables Required
- `TOKEN` - Discord bot token
- `CLIENT_ID` - Discord application client ID
- `CLIENT_SECRET` - Discord OAuth2 client secret
- `REDIRECT_URI` - OAuth2 callback URL
- `OPENAI_KEY` - OpenAI API key
- `SESSION_SECRET` - Express session encryption key
- `DATABASE_URL` - PostgreSQL connection string (for premium inventory)
- `MERCADOPAGO_ACCESS_TOKEN` - MercadoPago access token for payments

### NPM Packages
- `discord.js` - Discord bot framework
- `openai` - OpenAI API client
- `express` - Web server
- `express-session` - Session management
- `node-fetch` - HTTP requests for OAuth2
- `dotenv` - Environment variable loading
- `canvas` - Image generation for profile cards
- `mercadopago` - MercadoPago API client for payments
- `pg` - PostgreSQL client for premium inventory
