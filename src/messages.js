import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { formatDate } from './time.js';
export function checkInButtons(id) { return new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId(`checkin:${id}:STILL_WORKING`).setLabel('Still working').setStyle(ButtonStyle.Primary),
  new ButtonBuilder().setCustomId(`checkin:${id}:NEED_BREAK`).setLabel('Need a break').setStyle(ButtonStyle.Secondary),
  new ButtonBuilder().setCustomId(`checkin:${id}:DISTRACTED`).setLabel('Got distracted').setStyle(ButtonStyle.Danger),
  new ButtonBuilder().setCustomId(`checkin:${id}:COMPLETED`).setLabel('Completed').setStyle(ButtonStyle.Success),
  new ButtonBuilder().setCustomId(`checkin:${id}:CHANGED_PLANS`).setLabel('Changed plans').setStyle(ButtonStyle.Secondary)); }
export function deadlineButtons(id) { return new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId(`deadline:${id}:DEADLINE_COMPLETED`).setLabel('Completed').setStyle(ButtonStyle.Success),
  new ButtonBuilder().setCustomId(`deadline:${id}:DEADLINE_POSTPONED`).setLabel('Postponed').setStyle(ButtonStyle.Primary),
  new ButtonBuilder().setCustomId(`deadline:${id}:DEADLINE_ABANDONED`).setLabel('Abandoned').setStyle(ButtonStyle.Danger)); }
export function commitmentLine(c) { return `**${c.task}** (ID: \`${c.id.slice(0, 8)}\`) — due ${formatDate(c.deadlineAt)}, next check-in ${c.nextCheckInAt ? formatDate(c.nextCheckInAt) : 'none'}`; }
