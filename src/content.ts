export const origin = 'https://brainoid.io'
export const links = {
  product: origin + '/product',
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
  ['living', 'Living knowledge'], ['anatomy', 'The anatomy of knowledge'], ['connected', 'Connected knowledge'],
  ['brainoid', 'Library of Knowledge'], ['tools', 'Connected tools'],
  ['memory', 'Knowledge Curator and Librarian'], ['models', 'Your Choice of Model'], ['action', 'Reactive AI'],
  ['employees', 'Autonomous AI'], ['practice', 'Learning by doing'], ['autonomy', 'Levels of autonomous work'],
  ['ownership', 'Ownership and privacy'], ['mind', 'The mind behind Brainoid'], ['evidence', 'Research and evidence'],
  ['closing', 'Own your intelligence'],
] as const

export const SCENE = {
  living: 0, anatomy: 1, connected: 2, library: 3, tools: 4, memory: 5, models: 6, action: 7,
  employees: 8, practice: 9, autonomy: 10, ownership: 11, mind: 12, evidence: 13, closing: 14,
} as const
