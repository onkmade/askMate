import 'dotenv/config';
import { Client, GatewayIntentBits, REST, Routes } from 'discord.js';
import { prisma, closeDatabase } from './db.js';
import { commandDefinitions } from './commands.js';
import { commitmentLine } from './messages.js';
import { formatDuration, parseDuration, parseInterval } from './time.js';
import { startScheduler } from './scheduler.js';
for (const key of ['DISCORD_TOKEN', 'DISCORD_CLIENT_ID', 'DATABASE_URL']) if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
const client = new Client({ intents: [GatewayIntentBits.Guilds] });
async function getUser(u) { return prisma.user.upsert({ where: { discordId: u.id }, update: { username: u.username }, create: { discordId: u.id, username: u.username } }); }
async function registerCommands() { const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN); const route = process.env.DISCORD_GUILD_ID ? Routes.applicationGuildCommands(process.env.DISCORD_CLIENT_ID, process.env.DISCORD_GUILD_ID) : Routes.applicationCommands(process.env.DISCORD_CLIENT_ID); await rest.put(route, { body: commandDefinitions }); }
client.once('ready', () => { console.log(`Logged in as ${client.user.tag}`); startScheduler(client); });
client.on('interactionCreate', async interaction => { try { if (interaction.isChatInputCommand()) await handleCommand(interaction); else if (interaction.isButton()) await handleButton(interaction); } catch (e) { console.error('Interaction error:', e); const msg = e.message || 'Something went wrong.'; if (interaction.deferred || interaction.replied) await interaction.editReply(`Error: ${msg}`).catch(() => {}); else await interaction.reply({ content: `Error: ${msg}`, ephemeral: true }).catch(() => {}); } });
async function handleCommand(i) {
  const user = await getUser(i.user);
  if (i.commandName === 'commit') { const task = i.options.getString('task', true).trim(); const duration = parseDuration(i.options.getString('duration', true)); const intervalMinutes = parseInterval(i.options.getString('interval', true)); const now = new Date(); const c = await prisma.commitment.create({ data: { userId: user.id, task, duration: duration.label, intervalMinutes, startedAt: now, deadlineAt: new Date(now.getTime() + duration.minutes * 60_000), nextCheckInAt: new Date(now.getTime() + intervalMinutes * 60_000), discordChannelId: i.channelId } }); await i.reply(`Commitment created: **${task}**. Deadline is in ${duration.label}; I’ll check in every ${formatDuration(intervalMinutes)}. ID: \`${c.id.slice(0, 8)}\``); return; }
  if (i.commandName === 'commitments') { const rows = await prisma.commitment.findMany({ where: { userId: user.id, status: 'ACTIVE' }, orderBy: { deadlineAt: 'asc' } }); await i.reply(rows.length ? rows.map(commitmentLine).join('\n') : 'You have no active commitments.'); return; }
  if (i.commandName === 'history') {
    const rows = await prisma.commitment.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 10 });
    const completed = rows.filter(r => r.status === 'COMPLETED').length;
    const missed = await prisma.checkIn.count({ where: { commitment: { userId: user.id }, status: 'MISSED' } });
    const responses = await prisma.checkInResponse.groupBy({ by: ['type'], where: { userId: user.id }, _count: { _all: true } });
    const responseCounts = Object.fromEntries(responses.map(r => [r.type, r._count._all]));
    const completionTimes = rows.filter(r => r.status === 'COMPLETED' && r.completedAt).map(r => new Date(r.completedAt).getHours());
    const productiveHour = completionTimes.length ? completionTimes.sort((a, b) => completionTimes.filter(h => h === b).length - completionTimes.filter(h => h === a).length)[0] : null;
    const insights = `\n\n**Patterns**\n• Completion rate: **${rows.length ? Math.round(completed / rows.length * 100) : 0}%** (${completed}/${rows.length})\n• Missed check-ins: **${missed}**${responseCounts.CHANGED_PLANS || responseCounts.DEADLINE_POSTPONED ? `\n• Postponed responses: **${(responseCounts.CHANGED_PLANS || 0) + (responseCounts.DEADLINE_POSTPONED || 0)}**` : ''}${productiveHour !== null ? `\n• Most productive completion hour: **${String(productiveHour).padStart(2, '0')}:00** (local server time)` : ''}`;
    await i.reply(rows.length ? `**Recent commitments**\n${rows.map(r => `• **${r.task}** — ${r.status} (ID: \`${r.id.slice(0, 8)}\`)`).join('\n')}${insights}` : 'No commitment history yet.');
    return;
  }
  if (i.commandName === 'complete' || i.commandName === 'cancel') { const id = i.options.getString('commitment_id', true); const c = await prisma.commitment.findFirst({ where: { userId: user.id, status: 'ACTIVE', OR: [{ id }, { id: { startsWith: id } }] } }); if (!c) throw new Error('Active commitment not found. Use the ID from /commitments.'); const status = i.commandName === 'complete' ? 'COMPLETED' : 'CANCELLED'; await prisma.commitment.update({ where: { id: c.id }, data: { status, completedAt: status === 'COMPLETED' ? new Date() : null, nextCheckInAt: null } }); await i.reply(`Commitment **${c.task}** marked ${status.toLowerCase()}.`); }
}
async function handleButton(i) {
  const [kind, id, responseType] = i.customId.split(':'); const user = await getUser(i.user);
  if (kind === 'checkin') { const checkIn = await prisma.checkIn.findUnique({ where: { id }, include: { commitment: true } }); if (!checkIn || checkIn.commitment.userId !== user.id) throw new Error('This check-in is not yours.'); if (checkIn.status !== 'PENDING') return i.reply({ content: 'This check-in was already handled.', ephemeral: true }); await prisma.$transaction([prisma.checkIn.update({ where: { id }, data: { status: 'RESPONDED', respondedAt: new Date() } }), prisma.checkInResponse.create({ data: { checkInId: id, userId: user.id, type: responseType } })]); if (responseType === 'COMPLETED') await prisma.commitment.update({ where: { id: checkIn.commitmentId }, data: { status: 'COMPLETED', completedAt: new Date(), nextCheckInAt: null } }); if (responseType === 'CHANGED_PLANS') await prisma.commitment.update({ where: { id: checkIn.commitmentId }, data: { status: 'POSTPONED', nextCheckInAt: null } }); await i.update({ content: `Recorded: **${responseType.replaceAll('_', ' ').toLowerCase()}**.`, components: [] }); return; }
  if (kind === 'deadline') {
    const c = await prisma.commitment.findUnique({ where: { id } });
    if (!c || c.userId !== user.id) throw new Error('This commitment is not yours.');
    const status = responseType === 'DEADLINE_COMPLETED' ? 'COMPLETED' : responseType === 'DEADLINE_ABANDONED' ? 'ABANDONED' : 'POSTPONED';
    let checkIn = await prisma.checkIn.findFirst({ where: { commitmentId: id }, orderBy: { createdAt: 'desc' } });
    if (!checkIn) checkIn = await prisma.checkIn.create({ data: { commitmentId: id, scheduledAt: new Date() } });
    await prisma.$transaction([
      prisma.commitment.update({ where: { id }, data: { status, completedAt: status === 'COMPLETED' ? new Date() : null, nextCheckInAt: null } }),
      prisma.checkInResponse.create({ data: { checkInId: checkIn.id, userId: user.id, type: responseType } }),
    ]);
    await i.update({ content: `Recorded: **${status.toLowerCase()}**.`, components: [] });
  }
}
await registerCommands();
await client.login(process.env.DISCORD_TOKEN);
process.on('SIGINT', async () => { await closeDatabase(); client.destroy(); process.exit(0); });
process.on('SIGTERM', async () => { await closeDatabase(); client.destroy(); process.exit(0); });
