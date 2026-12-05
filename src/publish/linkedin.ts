import { opt } from '../config.ts';
import { failIfNotOk, type Publisher } from './types.ts';

// LinkedIn's "little text" format reserves these characters; unescaped, a post can be cut short.
const escapeCommentary = (s: string) => s.replace(/[\\|{}@[\]()<>#*_~]/g, (c) => `\\${c}`);

function headers(extra: Record<string, string> = {}) {
  return {
    Authorization: `Bearer ${opt('LINKEDIN_ACCESS_TOKEN')}`,
    'LinkedIn-Version': opt('LINKEDIN_VERSION', '202609'),
    'X-Restli-Protocol-Version': '2.0.0',
    ...extra,
  };
}

export const linkedin: Publisher = {
  name: 'LinkedIn',
  // LINKEDIN_AUTHOR_URN: urn:li:organization:<company page id> (or urn:li:person:<id>).
  configured: () => Boolean(opt('LINKEDIN_ACCESS_TOKEN') && opt('LINKEDIN_AUTHOR_URN')),
  async publish(input) {
    const author = opt('LINKEDIN_AUTHOR_URN');

    const init = await failIfNotOk(
      await fetch('https://api.linkedin.com/rest/images?action=initializeUpload', {
        method: 'POST',
        headers: headers({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ initializeUploadRequest: { owner: author } }),
      }),
      'LinkedIn image init',
    );
    const { value } = (await init.json()) as { value: { uploadUrl: string; image: string } };

    await failIfNotOk(
      await fetch(value.uploadUrl, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${opt('LINKEDIN_ACCESS_TOKEN')}`, 'Content-Type': 'image/png' },
        body: new Uint8Array(input.png),
      }),
      'LinkedIn image upload',
    );

    const text = `${input.caption}\n\n${input.hashtags.join(' ')}`;
    const post = await failIfNotOk(
      await fetch('https://api.linkedin.com/rest/posts', {
        method: 'POST',
        headers: headers({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          author,
          commentary: escapeCommentary(text),
          visibility: 'PUBLIC',
          distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
          content: { media: { id: value.image, altText: input.altText.slice(0, 4000) } },
          lifecycleState: 'PUBLISHED',
          isReshareDisabledByAuthor: false,
        }),
      }),
      'LinkedIn post',
    );
    const urn = post.headers.get('x-restli-id') ?? '';
    return { platform: 'LinkedIn', ok: true, url: urn ? `https://www.linkedin.com/feed/update/${urn}` : undefined };
  },
};
