# Discord Accountability Bot

Functional Node.js + discord.js + Prisma/PostgreSQL MVP for commitments, scheduled check-ins, missed-check-in follow-ups, history, and basic behavioral metrics.

## Setup

1. Create a PostgreSQL database and copy `.env.example` to `.env`.
2. Fill in `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, and `DATABASE_URL`. `DISCORD_GUILD_ID` is recommended for instant slash-command registration during development; omit it for global commands.
3. Invite the Discord application with the `bot` and `applications.commands` scopes and permission to send messages.

```bash
npm install
npx prisma migrate dev --name init
npm start
```

Use `/commit task:"write report" duration:2h interval:30m`. Durations support `m`, `h`, and `d`.

## Commands

- `/commit` creates a persistent commitment.
- `/commitments` lists active commitments and short IDs.
- `/complete` and `/cancel` accept the short ID.
- `/history` shows recent commitments, completion rate, and missed check-ins.

The scheduler runs every minute, uses persisted `nextCheckInAt` values, creates check-ins with a database uniqueness constraint, and resumes active commitments after restarts. A check-in is marked missed after `CHECKIN_GRACE_MINUTES` and gets a non-judgmental follow-up. At a passed deadline the user is asked to mark the commitment completed, postponed, or abandoned.
