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
      o
        .setName('colour')
        .setDescription('Colour mood (leave out to let it vary)')
        .addChoices(
          { name: 'Paper (warm light)', value: 'paper' },
          { name: 'Ink (near-black)', value: 'ink' },
          { name: 'Orange (brand)', value: 'orange' },
          { name: 'Dusk (dark, orange glow)', value: 'dusk' },
        ),
    )
    .addStringOption((o) =>
      o
        .setName('layout')
        .setDescription('Layout (leave out to let it vary)')
        .addChoices(
          { name: 'Full photo', value: 'photo' },
          { name: 'Photo and words', value: 'split' },
          { name: 'Big statement', value: 'statement' },
          { name: 'Numbered steps', value: 'steps' },
        ),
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
