export const brainPalette = ['#ee823d', '#4fbbc6', '#e3ded5', '#c82e76', '#b25cc9']
export const sources = [
  { name: 'Notes', color: 0, left: true },
  { name: 'AI Chat history', color: 1, left: false },
  { name: 'Meeting Recordings', color: 3, left: true },
  { name: 'AI Coding history', color: 4, left: false },
] as const

export const tour = {
  notes: {
    label: 'Notes',
    title: 'Start with the brief.',
    text: 'Linked notes keep the project’s intent and research questions together.',
    alt: 'Fieldwork project brief in Brainoid Notes',
  },
  speech: {
    label: 'Speech',
    title: 'Keep the discussion.',
    text: 'Speech turns a recorded meeting into a speaker-labelled transcript on the Mac.',
    alt: 'Fieldwork project discussion in Brainoid Speech',
  },
  chat: {
    label: 'Chat',
    title: 'Ask with context.',
    text: 'Chat draws on the brief and meeting notes to help prepare the next research discussion.',
    alt: 'Fieldwork Chat referencing its project brief and meeting notes',
  },
  memory: {
    label: 'Auto-Memory',
    title: 'Trace an idea to its sources.',
    text: 'Recall the research priority and inspect the material behind it. Review or revise what the workspace remembers.',
    alt: 'Fieldwork research priority and its sources in Auto-Memory',
  },
  employee: {
    label: 'AI Employee',
    title: 'Teach a recurring routine.',
    text: 'Fieldwork illustrates teaching an employee to prepare an agenda, reviewing the draft and retaining a correction.',
    alt: 'Illustrative AI Employee learning a Fieldwork meeting routine',
  },
} as const
export type TourKey = keyof typeof tour
export const tourAsset = (key: TourKey) => '/product-tour/' + key + '.webp'

export const routes = [
  {
    label: 'Local AI',
    place: 'On your Mac',
    detail:
      'An installed local model processes the request on the Mac. Offline use requires the initial setup and an existing signed-in session.',
  },
  {
    label: 'Zero-retention cloud',
    place: 'Designated cloud',
    detail:
      'Only designated open-model routes offer zero retention. Select an available region and price limit. A request that cannot meet those rules fails.',
  },
  {
    label: 'Proprietary cloud',
    place: 'Model provider',
    detail:
      'An allowed proprietary model receives the request and included context. Its provider’s terms apply.',
  },
  {
    label: 'Your subscription',
    place: 'Connected provider',
    detail:
      'Use a supported subscription or provider account within the workspace policy. Available models and terms depend on the provider.',
  },
] as const
export const licence = {
  personal: 'Free',
  organisation: '£195',
  unit: 'per person / year',
  detail:
    'The licence covers the software. Local processing is free. Optional cloud AI is billed separately.',
}
export const levels = [
  {
    label: 'Offload routine work',
    title: 'Give routine work a home.',
    detail:
      'Timenix reports delegating paperwork, deadline tracking and calendar updates with appropriate checks.',
  },
  {
    label: 'Teach a workflow',
    title: 'Show it how you work.',
    detail:
      'The team supplies examples and corrects attempts so that documentation and UX testing follow its procedures.',
  },
  {
    label: 'Explore and improve',
    title: 'Build on what the team learns.',
    detail:
      'Timenix uses accumulated research to explore product decisions. Its team reviews and tests the ideas.',
  },
] as const
