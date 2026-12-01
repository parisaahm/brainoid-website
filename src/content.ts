export const origin = 'https://brainoid.io'
export const links = {
  product: origin + '/product',
  compare: origin + '/#compare',
  proof: origin + '/proof',
  idea: origin + '/idea',
  security: origin + '/security',
  pricing: origin + '/pricing',
  alpha: origin + '/alpha',
  enterprise: origin + '/enterprise',
  demo: 'https://demo.brainoid.io/',
  email: 'mailto:contact@brainoid.co.uk',
}

export const chapters = [
  ['living', 'Living knowledge', 'Return to the cloud'],
  ['anatomy', 'The anatomy of knowledge', 'See what gets scattered'],
  ['connected', 'Connected knowledge', 'See how Brainoid brings it together'],
  ['brainoid', 'The workspace', 'Open the workspace'],
  ['tools', 'Connected tools', 'Follow the project'],
  ['memory', 'Knowledge Curator and Librarian', 'Inspect a memory'],
  ['models', 'Your Choice of Model', 'Switch the model'],
  ['action', 'Reactive AI', 'Ask with context'],
  ['employees', 'Autonomous AI', 'Meet an AI Employee'],
  ['practice', 'Learning by doing', 'Teach it a routine'],
  ['autonomy', 'Levels of autonomous work', 'See it at work'],
  ['ownership', 'Ownership and privacy', 'Set the boundaries'],
  ['mind', 'The thinking behind Brainoid', 'Behind the idea'],
  ['evidence', 'Research and evidence', 'See the evidence'],
  ['closing', 'Own your intelligence', 'Choose how to start'],
] as const

export const SCENE = {
  living: 0, anatomy: 1, connected: 2, library: 3, tools: 4, memory: 5, models: 6, action: 7,
  employees: 8, practice: 9, autonomy: 10, ownership: 11, mind: 12, evidence: 13, closing: 14,
} as const

export const pitchChapters = [
  { index: SCENE.living, title: 'The opening', detail: 'Your knowledge cloud' },
  { index: SCENE.anatomy, title: 'The problem', detail: 'Work scattered across tools' },
  { index: SCENE.connected, title: 'How it works', detail: 'One library and a memory you can inspect' },
  { index: SCENE.models, title: 'What’s different', detail: 'Model choice, agents and control' },
  { index: SCENE.evidence, title: 'The evidence', detail: 'Research and the Timenix case study' },
  { index: SCENE.closing, title: 'Get started', detail: 'Alpha access and organisations' },
] as const
