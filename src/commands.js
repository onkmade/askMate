import { SlashCommandBuilder } from 'discord.js';
export const commandDefinitions = [
  new SlashCommandBuilder().setName('commit').setDescription('Create a commitment').addStringOption(o => o.setName('task').setDescription('What will you do?').setRequired(true)).addStringOption(o => o.setName('duration').setDescription('How long? Example: 2h').setRequired(true)).addStringOption(o => o.setName('interval').setDescription('Check-in frequency. Example: 30m').setRequired(true)),
  new SlashCommandBuilder().setName('commitments').setDescription('Show your active commitments'),
  new SlashCommandBuilder().setName('complete').setDescription('Complete an active commitment').addStringOption(o => o.setName('commitment_id').setDescription('Commitment ID from /commitments').setRequired(true)),
  new SlashCommandBuilder().setName('cancel').setDescription('Cancel an active commitment').addStringOption(o => o.setName('commitment_id').setDescription('Commitment ID from /commitments').setRequired(true)),
  new SlashCommandBuilder().setName('history').setDescription('Show commitment history'),
].map(command => command.toJSON());
