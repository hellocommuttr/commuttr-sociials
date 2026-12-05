export interface PublishInput {
  png: Buffer;
  /** A public JPEG copy of the card. Instagram fetches the image itself and takes JPEG only. */
  jpegUrl: () => Promise<string>;
  caption: string; // LinkedIn, Facebook, Instagram
  xCaption: string;
  hashtags: string[];
  altText: string;
}

export interface PublishResult {
  platform: string;
  ok: boolean;
  url?: string;
  error?: string;
}

export interface Publisher {
  name: string;
  configured(): boolean;
  publish(input: PublishInput): Promise<PublishResult>;
}

export async function failIfNotOk(res: Response, what: string): Promise<Response> {
  if (res.ok) return res;
  const body = await res.text().catch(() => '');
  throw new Error(`${what}: HTTP ${res.status} ${body.slice(0, 300)}`);
}
