# Denoxis Bot

## Overview

Denoxis Bot is a Discord bot designed to offer emotional support, gamified economy features, and a leveling system. It integrates AI for emotional assistance, provides a private counseling ticket system, and includes an extensive web dashboard for server configuration, user profiles, and an in-bot economy. The project aims to provide a comprehensive and engaging platform for community interaction and well-being.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Bot Framework
The bot is built with `discord.js v14`, utilizing slash commands, buttons, and message handling. Commands are dynamically loaded and support aliases and prefix commands, configurable per-server.

### AI Integration
The bot leverages **OpenAI API** (GPT-4o-mini) for:
- **Emotional Support**: AI-powered conversational responses with a psychologist persona.
- **Content Analysis**: Emotional summaries, toxicity detection, and inappropriate content filtering.
- **Creative Generation**: AI-generated stories with various genres and lengths.
Strict safety guardrails are implemented to prevent misuse and ensure responsible AI interaction.

### User Watch System
An anti-abuse system (`userWatch.js`) monitors user behavior for infractions like command spam, permission bypass attempts, economy exploits, and AI abuse. Users can be restricted or banned automatically based on flag accumulation, with owner-only commands for management.

### Server Blacklist System
An owner-only blacklist system automatically detects and bans servers violating ToS using keyword filters and AI confirmation. It also identifies bot farms. Blacklisted servers are automatically left, and notifications are sent to relevant parties.

### Data Persistence
All persistent data is stored in **JSON files**: `economy.json`, `xp.json`, `config.json`, `profiles.json`, and `inventory.json`. Dedicated modules manage CRUD operations for each data type.

### Moderation Commands
Moderation commands (ban, kick, mute) include an ephemeral confirmation step with buttons, ensuring intentional actions and preventing accidental moderation.

### Ticket System
A private ticket system creates secure channels for emotional support sessions, with configurable auto-close functionality and staff logging.

### Web Dashboard
A comprehensive web dashboard built with `Express.js v5` and Discord OAuth2 provides:
- **Server Configuration**: Detailed settings for general bot behavior, emotional support, welcome/goodbye messages, moderation, AI moderation, auto-roles, economy, and XP/leveling.
- **User Profiles**: Personal statistics, daily rewards, global leaderboards, achievements, and extensive profile customization (color, bio, banner, avatar frames).
- **Economy & Shop**: In-bot shop for items purchased with virtual currency, and a premium shop for exclusive items.
- **Server VIP System**: Allows server admins to configure and sell VIP plans with custom prices, durations, and role assignments, supporting both manual (Pix) and automatic (MercadoPago) payment processing.
- **Premium Monthly Subscription**: A monthly subscription system providing access to daily rotating premium items (badges, frames) and other benefits, managed via MercadoPago Pix.

### Economy & Leveling
A virtual currency (Dnx) system with commands for balance, work, pay, and rob. Daily rewards are exclusively claimed via the web dashboard. An XP system tracks per-server progress, with leaderboards and rank displays.

## External Dependencies

### APIs & Services
- **Discord API**: Core bot functionality and user authentication.
- **OpenAI API**: AI models for emotional support, content analysis, and generation.
- **MercadoPago API**: Payment processing for premium subscriptions and server VIP plans.

### Environment Variables
- `TOKEN`, `CLIENT_ID`, `CLIENT_SECRET`, `REDIRECT_URI` (Discord)
- `OPENAI_KEY` (OpenAI)
- `SESSION_SECRET` (Express session)
- `DATABASE_URL` (PostgreSQL - for premium inventory)
- `MERCADOPAGO_ACCESS_TOKEN` (MercadoPago)

### NPM Packages
- `discord.js`
- `openai`
- `express`
- `express-session`
- `node-fetch`
- `dotenv`
- `canvas`
- `mercadopago`
- `pg`