import { opt } from '../config.ts';
import { failIfNotOk, type Publisher } from './types.ts';

// One long-lived Page access token serves both: the Facebook Page and the Instagram
// business account linked to it (needs pages_manage_posts, instagram_content_publish).
const graph = (path: string) => `https://graph.facebook.com/${opt('META_GRAPH_VERSION', 'v23.0')}/${path}`;
const token = () => opt('META_PAGE_ACCESS_TOKEN');

export const facebook: Publisher = {
  name: 'Facebook',
  configured: () => Boolean(token() && opt('META_PAGE_ID')),
  async publish(input) {
    const form = new FormData();
    form.set('source', new Blob([new Uint8Array(input.png)], { type: 'image/png' }), 'commuttr.png');
    form.set('message', `${input.caption}\n\n${input.hashtags.join(' ')}`);
    form.set('alt_text_custom', input.altText);
    form.set('access_token', token());
    const res = await failIfNotOk(await fetch(graph(`${opt('META_PAGE_ID')}/photos`), { method: 'POST', body: form }), 'Facebook photo');
    const body = (await res.json()) as { id: string; post_id?: string };
    return { platform: 'Facebook', ok: true, url: `https://www.facebook.com/${body.post_id ?? body.id}` };
  },
};

export const instagram: Publisher = {
  name: 'Instagram',
  configured: () => Boolean(token() && opt('META_IG_USER_ID')),
  async publish(input) {
    const ig = opt('META_IG_USER_ID');
    const params = new URLSearchParams({
      image_url: await input.jpegUrl(),
      caption: `${input.caption}\n\n${input.hashtags.join(' ')}`,
      alt_text: input.altText,
      access_token: token(),
    });
    const created = await failIfNotOk(await fetch(graph(`${ig}/media`), { method: 'POST', body: params }), 'Instagram container');
    const { id: containerId } = (await created.json()) as { id: string };

    // Instagram fetches and processes the image before it can be published.
    for (let i = 0; i < 20; i++) {
      const s = await fetch(graph(`${containerId}?fields=status_code&access_token=${encodeURIComponent(token())}`));
      const { status_code } = (await s.json()) as { status_code?: string };
      if (status_code === 'FINISHED') break;
      if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error(`Instagram container ${status_code}`);
      await new Promise((r) => setTimeout(r, 3000));
    }

    const pub = await failIfNotOk(
      await fetch(graph(`${ig}/media_publish`), {
        method: 'POST',
        body: new URLSearchParams({ creation_id: containerId, access_token: token() }),
      }),
      'Instagram publish',
    );
    const { id } = (await pub.json()) as { id: string };
    const link = await fetch(graph(`${id}?fields=permalink&access_token=${encodeURIComponent(token())}`))
      .then((r) => r.json() as Promise<{ permalink?: string }>)
      .catch(() => ({}) as { permalink?: string });
    return { platform: 'Instagram', ok: true, url: link.permalink };
  },
};
