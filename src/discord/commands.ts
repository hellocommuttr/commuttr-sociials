import { SlashCommandBuilder } from 'discord.js';

export const commands = [
  new SlashCommandBuilder()
    .setName('idea')
    .setDescription('Draft a post about this right now, outside the schedule')
    .addStringOption((o) => o.setName('topic').setDescription('What the post is about').setRequired(true).setMaxLength(1000))
    .addStringOption((o) =>
      o.setName('facts').setDescription('Numbers or details it may quote (times, fares, dates). Nothing else is quoted as fact').setMaxLength(1500),
    )
    .addStringOption((o) =>
      o.setName('theme').setDescription('Card look').addChoices({ name: 'Daylight (light)', value: 'daylight' }, { name: 'Obsidian (dark)', value: 'obsidian' }),
    ),
  new SlashCommandBuilder()
    .setName('override')
    .setDescription("Replace a day's scheduled post with your own topic (any day, not only post days)")
    .addStringOption((o) => o.setName('day').setDescription('"wed", "friday", "tomorrow" or 2026-12-09').setRequired(true))
    .addStringOption((o) => o.setName('topic').setDescription('What that post should be about').setRequired(true).setMaxLength(1000)),
  new SlashCommandBuilder()
    .setName('unoverride')
    .setDescription('Remove an override; the day goes back to its usual post')
    .addStringOption((o) => o.setName('day').setDescription('"wed", "friday" or 2026-12-09').setRequired(true)),
  new SlashCommandBuilder().setName('queue').setDescription('What is coming up in the next two weeks'),
  new SlashCommandBuilder()
    .setName('draft-now')
    .setDescription("Draft today's scheduled post now (or the next pillar if today is not a post day)"),
  new SlashCommandBuilder().setName('platforms').setDescription('Which social accounts are connected'),
].map((c) => c.toJSON());
