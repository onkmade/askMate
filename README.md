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


---

## Project flow

1. PM2 starts `src/index.js`.

2. `src/index.js` loads `.env` using `dotenv`.

3. The bot connects to PostgreSQL through Prisma using `src/db.js`.

4. The bot registers these Discord slash commands from `src/commands.js`:

```text
/commit
/commitments
/complete
/cancel
/history
```

5. The bot logs in to Discord.

6. After login, the scheduler starts from `src/scheduler.js`.

7. The scheduler runs every minute using `node-cron`.

---

## Creating a commitment

When a user runs:

```text
/commit task:Study JavaScript duration:2h interval:30m
```

The bot:

1. Creates or finds the Discord user in the `User` table.

2. Creates a record in the `Commitment` table.

3. Stores:

```text
Task: Study JavaScript
Duration: 2h
Deadline: current time + 2 hours
Check-in interval: 30 minutes
Next check-in: current time + 30 minutes
Discord channel ID
Status: ACTIVE
```

4. Saves everything in PostgreSQL.

---

## Scheduled check-ins

Every minute, the scheduler checks active commitments.

If `nextCheckInAt` has passed:

1. It creates a `CheckIn` record.

2. The database prevents duplicate check-ins using:

```text
commitmentId + scheduledAt
```

3. The bot sends a Discord message with buttons:

```text
Still working
Need a break
Got distracted
Completed
Changed plans
```

4. The check-in is marked as sent.

5. The commitment receives a new `nextCheckInAt`.

The button interface is created in `src/messages.js`.

---

## Responding to a check-in

When the user clicks a button:

1. Discord sends the button interaction to the bot.

2. The bot confirms the check-in belongs to that user.

3. The `CheckIn` is marked as `RESPONDED`.

4. A `CheckInResponse` record is saved.

5. The bot updates the original Discord message.

Special responses:

```text
Completed       → commitment becomes COMPLETED
Changed plans   → commitment becomes POSTPONED
Still working   → commitment stays ACTIVE
Need a break    → commitment stays ACTIVE
Got distracted  → commitment stays ACTIVE
```

The interaction logic is in `src/index.js`.

---

## Missed check-ins

The scheduler checks pending check-ins.

If a user does not respond within `CHECKIN_GRACE_MINUTES`:

1. The check-in becomes `MISSED`.

2. `followUpSentAt` is saved.

3. The bot sends a follow-up message.

4. The next check-in remains scheduled.

The bot does not automatically label the user as procrastinating.

---

## Overdue commitments

If the deadline passes while the commitment is still active:

1. The commitment is moved to `POSTPONED`.

2. The next scheduled check-in is removed.

3. The bot sends three buttons:

```text
Completed
Postponed
Abandoned
```

4. The selected response is stored as a `CheckInResponse`.

---

## Manual commands

### `/commitments`

Shows active commitments, deadlines, next check-ins, and short IDs.

### `/complete`

Marks an active commitment as `COMPLETED`.

### `/cancel`

Marks an active commitment as `CANCELLED`.

### `/history`

Shows:

- Previous commitments
- Commitment statuses
- Completion rate
- Missed check-ins
- Postponed responses
- Most common completion hour

---

## Database structure

The schema is defined in `prisma/schema.prisma`.

```text
User
 └── Commitment
      └── CheckIn
           └── CheckInResponse
```

### User

Stores the Discord user.

### Commitment

Stores the task, deadline, interval, channel, and current status.

### CheckIn

Stores each scheduled check-in and whether it was sent, answered, or missed.

### CheckInResponse

Stores every button response for historical analysis.

---

## Restart behavior

The scheduler does not depend only on memory.

Important times are stored in PostgreSQL:

```text
deadlineAt
nextCheckInAt
scheduledAt
sentAt
respondedAt
```

When the bot restarts:

1. PM2 starts `src/index.js`.

2. The bot reconnects to Discord.

3. The scheduler reads all active commitments from PostgreSQL.

4. Missed and due check-ins are processed again.

5. Existing check-ins are protected by the database uniqueness constraint.

PM2 configuration is in `ecosystem.config.cjs`.

---

## Environment variables

Your `.env` controls the runtime configuration:

```env
DISCORD_TOKEN=your-bot-token
DISCORD_CLIENT_ID=your-application-id
DISCORD_GUILD_ID=your-server-id
DATABASE_URL=your-postgresql-connection
CHECKIN_GRACE_MINUTES=10
```

The `.env` file stays private and is excluded from GitHub.

---

## Running in production

PM2 runs AskMate in the background:

```bash
pm2 status
pm2 logs askmate
pm2 restart askmate
pm2 stop askmate
```

The bot needs:

- PostgreSQL running
- PM2 process running
- Internet access to Discord
- Correct Discord token and IDs

If PostgreSQL stops, the bot cannot read or save commitments. If the bot stops, scheduled messages will not be sent until PM2 restarts it.