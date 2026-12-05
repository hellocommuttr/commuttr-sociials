import { createServer } from 'node:http';
import cron from 'node-cron';
import { config } from './config.ts';
import { isPostDay, nowMinutes, today } from './dates.ts';
import { overrides, posts } from './db.ts';
import { createBot } from './discord/bot.ts';
import { configuredPublishers } from './publish/index.ts';
import { closeRenderer } from './render/render.ts';

const { client, engine, login } = createBot();
const [hour, minute] = config.schedule.time.split(':').map(Number);

async function runToday(reason: string) {
  try {
    const post = await engine.runSlot(today());
    if (post) console.log(`${reason}: drafted post ${post.id} for ${post.slotDate}`);
  } catch (e) {
    console.error(`${reason}: could not draft today's post:`, e);
  }
}

client.once('clientReady', async () => {
  // Every day at the draft time: post days get their pillar, any day with an override gets that.
  cron.schedule(`${minute} ${hour} * * *`, () => runToday('schedule'), { timezone: config.schedule.timezone });

  // The bot was down at draft time today: catch up rather than miss the slot.
  const d = today();
  if (nowMinutes() >= hour * 60 + minute && !posts.scheduledFor(d) && (isPostDay(d) || overrides.get(d))) {
    await runToday('catch-up');
  }

  const on = configuredPublishers().map((p) => p.name);
  console.log(
    `Schedule: days ${config.schedule.days.join(',')} at ${config.schedule.time} ${config.schedule.timezone}. ` +
      `Posting to: ${on.length ? on.join(', ') : 'nowhere yet (approve gives you the copy)'}${config.dryRun ? ' [DRY RUN]' : ''}`,
  );
});

// A health endpoint, for hosts that check a port (Azure App Service). The bot itself needs none.
if (process.env.PORT) {
  createServer((_req, res) => {
    const up = client.isReady();
    res.writeHead(up ? 200 : 503, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ discord: up ? 'connected' : 'connecting', dryRun: config.dryRun }));
  }).listen(Number(process.env.PORT));
}

async function shutdown() {
  await closeRenderer().catch(() => {});
  await client.destroy();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await login();
