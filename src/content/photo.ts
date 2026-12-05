import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { config } from '../config.ts';
import type { Draft } from '../types.ts';

let client: GoogleGenAI | null = null;
const ai = () => (client ??= new GoogleGenAI({ apiKey: config.gemini.apiKey() }));

const imagesDir = () => join(dirname(config.dbPath), 'images');

// The house style for every photograph, so the feed looks like one brand.
const STYLE = `Editorial documentary photograph for a premium Cape Town transport brand.
Natural light, golden hour or soft morning light, warm tones, shallow depth of field, 35mm, candid and authentic, calm composition.
Strictly: no text, no lettering, no signs with legible words, no logos, no brand names, no bus or train company liveries or colour schemes, no route numbers, no watermarks.
People, if any, are ordinary Capetonians of mixed backgrounds, seen naturally, not posing for the camera.
Keep the lower 40% of the frame calm and darker (open sky, road, wall or shadow) so white type can sit on it.`;

/** Generates the photograph for a draft and returns where it was saved. */
export async function generatePhoto(subject: string, name: string): Promise<string> {
  const res = await ai().models.generateContent({
    model: config.gemini.imageModel,
    contents: `${STYLE}\n\nSubject: ${subject}`,
    config: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '4:5' } },
  });
  const part = res.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (!part?.inlineData?.data) throw new Error('the image model returned no picture');
  mkdirSync(imagesDir(), { recursive: true });
  const file = join(imagesDir(), `${name}.png`);
  writeFileSync(file, Buffer.from(part.inlineData.data, 'base64'));
  return file;
}

/**
 * Gives a photo-layout draft its picture: the previous version's when the model kept the
 * same subject, a new one otherwise. Falls back to the statement layout if the image
 * model fails, rather than holding up the draft.
 */
export async function attachPhoto(draft: Draft, previous: Draft | null, name: string, wantNew: boolean): Promise<Draft> {
  if (draft.card.layout !== 'photo') return draft;
  const reuse = !wantNew && previous?.card.photoPath && previous.imagePrompt === draft.imagePrompt;
  if (reuse) return { ...draft, card: { ...draft.card, photoPath: previous!.card.photoPath } };
  if (!wantNew && previous?.card.photoPath && !draft.imagePrompt) {
    return { ...draft, imagePrompt: previous.imagePrompt, card: { ...draft.card, photoPath: previous.card.photoPath } };
  }
  try {
    const path = await generatePhoto(draft.imagePrompt || 'A quiet Cape Town train platform at sunrise, Table Mountain in soft haze behind', name);
    return { ...draft, card: { ...draft.card, photoPath: path } };
  } catch (e) {
    console.warn('photo:', (e as Error).message);
    return { ...draft, card: { ...draft.card, layout: 'statement', photoPath: undefined } };
  }
}
