import { TwitterApi } from 'twitter-api-v2';
import { opt } from '../config.ts';
import { kv } from '../db.ts';
import type { Publisher } from './types.ts';

// OAuth 2.0 with PKCE: apps made since December 2026 cannot use OAuth 1.0a keys.
// The app is a public client (console.x.com → app → User authentication settings → Native App),
// so there is no secret: the founder types "connect x" in Discord, approves on X, and the bot
// keeps the refresh token in its database. X swaps that token for a new one on every use.
//
// X charges per request (about $0.02 a post with an image) and $0.20 for any post with a link,
// so posts carry no links: the app's address is in the profile.
const SCOPES = ['tweet.read', 'tweet.write', 'users.read', 'media.write', 'offline.access'];
const REFRESH = 'x.refresh';
const clientId = () => opt('X_CLIENT_ID');
const app = () => new TwitterApi({ clientId: clientId() });
export const xCallbackUrl = () => `${opt('PUBLIC_URL', 'https://commuttr-socials-bot.azurewebsites.net')}/x/callback`;

const pending = new Map<string, string>(); // state → code verifier, for links handed out in the last 15 minutes

/** A one-time link that connects the founder's X account. */
export function xConnectLink(): string {
  if (!clientId()) throw new Error('X_CLIENT_ID is not set.');
  const { url, codeVerifier, state } = app().generateOAuth2AuthLink(xCallbackUrl(), { scope: SCOPES });
  pending.set(state, codeVerifier);
  setTimeout(() => pending.delete(state), 15 * 60_000).unref();
  return url;
}

/** Finishes the connection when X sends the founder back. Returns the account's handle. */
export async function xFinishConnect(code: string, state: string): Promise<string> {
  const codeVerifier = pending.get(state);
  if (!codeVerifier) throw new Error('This link has expired or was already used. Type "connect x" in Discord for a new one.');
  pending.delete(state);
  const { client, refreshToken } = await app().loginWithOAuth2({ code, codeVerifier, redirectUri: xCallbackUrl() });
  if (!refreshToken) throw new Error('X gave no refresh token (is offline.access allowed?).');
  kv.set(REFRESH, refreshToken);
  const me = await client.v2.me();
  return me.data.username;
}

async function userClient() {
  const token = kv.get(REFRESH);
  if (!token) throw new Error('X is not connected: type "connect x" in the Discord channel.');
  const { client, refreshToken } = await app().refreshOAuth2Token(token);
  if (refreshToken) kv.set(REFRESH, refreshToken);
  return client;
}

export const x: Publisher = {
  name: 'X',
  configured: () => Boolean(clientId() && kv.get(REFRESH)),
  async publish(input) {
    const client = await userClient();
    const mediaId = await client.v2.uploadMedia(input.png, { media_type: 'image/png' });
    await client.v2.createMediaMetadata(mediaId, { alt_text: { text: input.altText.slice(0, 1000) } }).catch(() => {});
    const tweet = await client.v2.tweet({ text: input.xCaption, media: { media_ids: [mediaId] } });
    return { platform: 'X', ok: true, url: `https://x.com/i/web/status/${tweet.data.id}` };
  },
};
