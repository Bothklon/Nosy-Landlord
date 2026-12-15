import { readFileSync } from 'node:fs';
import { createEngine } from '../src/engine.js';
import { loadCharacterEnvelopes } from '../src/characters.js';

const j = f => JSON.parse(readFileSync(new URL('../data/' + f + '.json', import.meta.url), 'utf8'));
const readChar = f => JSON.parse(readFileSync(new URL('../data/characters/' + f, import.meta.url), 'utf8'));
const characters = await loadCharacterEnvelopes(readChar);

export const data = {
  tenants: j('tenants'),
  adjacency: j('adjacencyRules'),
  upgrades: j('upgrades_catalog_v1'),
  furniture: j('furniture_catalog_v1'),
  chat: j('runtimeChat'),
  story: { templates: [...j('chatTemplates').templates, ...j('chatTemplates_m2_extra').templates] },
  master: j('tenants_master_16'),
  characters,
  balance: j('balance'),
  events: j('combosAndEvents'),
  arc: j('storyArc_28days'),
  followUps: j('followUps'),
  tutorialLines: j('tutorialLines'),
  utility: j('utilityLines'),
  stories: j('tenantStories'),
};
export const E = createEngine(data);
