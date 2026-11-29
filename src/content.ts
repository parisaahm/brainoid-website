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
  ['problem', 'When context stays behind'], ['brainoid', 'Library of Knowledge'], ['tools', 'Connected tools'],
  ['memory', 'Knowledge Curator and Librarian'], ['models', 'Your Choice of Model'], ['action', 'Reactive AI'],
  ['employees', 'Autonomous AI'], ['practice', 'Learning by doing'], ['autonomy', 'Levels of autonomous work'],
  ['ownership', 'Ownership and privacy'], ['mind', 'The thinking behind Brainoid'], ['evidence', 'Research and evidence'],
  ['closing', 'Own your intelligence'],
] as const

export const SCENE = {
  living: 0, anatomy: 1, connected: 2, problem: 3, library: 4, tools: 5, memory: 6, models: 7, action: 8,
  employees: 9, practice: 10, autonomy: 11, ownership: 12, mind: 13, evidence: 14, closing: 15,
} as const
