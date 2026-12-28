import cron from 'node-cron';
import { prisma } from './db.js';
import { checkInButtons, deadlineButtons } from './messages.js';
import { formatDate } from './time.js';
const graceMinutes = Number(process.env.CHECKIN_GRACE_MINUTES || 10);
let discordClient;
export function startScheduler(client) { discordClient = client; cron.schedule('* * * * *', () => processDueWork().catch(e => console.error('Scheduler error:', e))); processDueWork().catch(e => console.error('Startup scheduler error:', e)); }
async function getChannel(c) { try { return await discordClient.channels.fetch(c.discordChannelId); } catch (e) { console.error(`Could not fetch channel for ${c.id}:`, e.message); return null; } }
async function mention(c) { const user = await prisma.user.findUnique({ where: { id: c.userId } }); return user ? `<@${user.discordId}>` : 'there'; }
async function processDueWork() {
  const now = new Date();
  const active = await prisma.commitment.findMany({ where: { status: 'ACTIVE' } });
  for (const c of active) { if (c.deadlineAt <= now) await markOverdue(c); else if (c.nextCheckInAt && c.nextCheckInAt <= now) await createAndSendCheckIn(c); }
  const pending = await prisma.checkIn.findMany({ where: { status: 'PENDING', scheduledAt: { lt: new Date(now.getTime() - graceMinutes * 60_000) }, followUpSentAt: null }, include: { commitment: true } });
  for (const checkIn of pending) await markMissedAndFollowUp(checkIn);
}
async function createAndSendCheckIn(c) {
  const scheduledAt = c.nextCheckInAt;
  const checkIn = await prisma.checkIn.upsert({ where: { commitmentId_scheduledAt: { commitmentId: c.id, scheduledAt } }, update: {}, create: { commitmentId: c.id, scheduledAt } });
  await prisma.commitment.update({ where: { id: c.id }, data: { nextCheckInAt: new Date(scheduledAt.getTime() + c.intervalMinutes * 60_000) } });
  if (checkIn.sentAt) return;
  const channel = await getChannel(c); if (!channel?.isTextBased()) return;
  try { const message = await channel.send({ content: `${await mention(c)} Check-in for **${c.task}** (scheduled ${formatDate(scheduledAt)}).`, components: [checkInButtons(checkIn.id)] }); await prisma.checkIn.update({ where: { id: checkIn.id }, data: { sentAt: new Date(), messageId: message.id } }); } catch (e) { console.error(`Could not send check-in ${checkIn.id}:`, e.message); }
}
async function markMissedAndFollowUp(checkIn) {
  const updated = await prisma.checkIn.updateMany({ where: { id: checkIn.id, status: 'PENDING', followUpSentAt: null }, data: { status: 'MISSED', followUpSentAt: new Date() } });
  if (!updated.count) return;
  const channel = await getChannel(checkIn.commitment); if (!channel?.isTextBased()) return;
  try { await channel.send(`${await mention(checkIn.commitment)} I missed your response for **${checkIn.commitment.task}**. No judgment—reply when you can; your next check-in remains scheduled.`); } catch (e) { console.error('Could not send missed follow-up:', e.message); }
}
async function markOverdue(c) {
  const updated = await prisma.commitment.updateMany({ where: { id: c.id, status: 'ACTIVE' }, data: { status: 'POSTPONED', nextCheckInAt: null } });
  if (!updated.count) return;
  const channel = await getChannel(c); if (!channel?.isTextBased()) return;
  try { await channel.send({ content: `${await mention(c)} The deadline for **${c.task}** has passed. What happened?`, components: [deadlineButtons(c.id)] }); } catch (e) { console.error('Could not send deadline follow-up:', e.message); }
}
