import { TwitterApi } from 'twitter-api-v2';
import { opt } from '../config.ts';
import type { Publisher } from './types.ts';

// OAuth 1.0a user context for the @Commuttr account (developer.x.com → your app → Keys and tokens).
const keys = () => ({
  appKey: opt('X_API_KEY'),
  appSecret: opt('X_API_SECRET'),
  accessToken: opt('X_ACCESS_TOKEN'),
  accessSecret: opt('X_ACCESS_SECRET'),
});

export const x: Publisher = {
  name: 'X',
  configured: () => Object.values(keys()).every(Boolean),
  async publish(input) {
    const client = new TwitterApi(keys()).readWrite;
    const mediaId = await client.v2.uploadMedia(input.png, { media_type: 'image/png' });
    await client.v2.createMediaMetadata(mediaId, { alt_text: { text: input.altText.slice(0, 1000) } }).catch(() => {});
    const tweet = await client.v2.tweet({ text: input.xCaption, media: { media_ids: [mediaId] } });
    return { platform: 'X', ok: true, url: `https://x.com/i/web/status/${tweet.data.id}` };
  },
};
