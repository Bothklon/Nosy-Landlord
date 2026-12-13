import { readFileSync } from 'node:fs';
import { createEngine } from '../src/engine.js';
const j = f => JSON.parse(readFileSync(new URL('../data/' + f + '.json', import.meta.url), 'utf8'));
export const data = { tenants: j('tenants'), adjacency: j('adjacencyRules'), upgrades: j('upgrades_catalog_v1'), chat: j('runtimeChat'), story: { templates: [...j('chatTemplates').templates, ...j('chatTemplates_m2_extra').templates] }, master: j('tenants_master_16'), balance: j('balance'), events: j('combosAndEvents'), arc: j('storyArc_28days'), followUps: j('followUps'), tutorialLines: j('tutorialLines'), utility: j('utilityLines'), stories: j('tenantStories') };
export const E = createEngine(data);
