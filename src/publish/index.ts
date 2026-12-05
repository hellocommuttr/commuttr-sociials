import { config } from '../config.ts';
import { linkedin } from './linkedin.ts';
import { facebook, instagram } from './meta.ts';
import type { PublishInput, PublishResult, Publisher } from './types.ts';
import { x } from './x.ts';

export const publishers: Publisher[] = [x, linkedin, facebook, instagram];

export const configuredPublishers = () => publishers.filter((p) => p.configured());

/** Posts to every configured platform at once. One failing never stops the others. */
export async function publishEverywhere(input: PublishInput, only?: string[]): Promise<PublishResult[]> {
  const targets = configuredPublishers().filter((p) => !only || only.includes(p.name));
  if (config.dryRun) return targets.map((p) => ({ platform: p.name, ok: true, url: undefined, error: 'dry run: not posted' }));
  return Promise.all(
    targets.map((p) =>
      p.publish(input).catch((e: Error): PublishResult => ({ platform: p.name, ok: false, error: e.message })),
    ),
  );
}

export type { PublishResult };
