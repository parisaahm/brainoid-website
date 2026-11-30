import { links } from './content'

export const SOURCES = [
  { name: 'Notes', color: '#ee823d', group: 0, example: 'The Fieldwork brief sets out the project’s intent and research questions.' },
  { name: 'Meeting Recordings', color: '#4fbbc6', group: 1, example: 'Speech turns the recorded project discussion into a transcript you can revisit.' },
  { name: 'AI Chat history', color: '#c82e76', group: 3, example: 'Past AI conversations sit alongside the project notes that informed them.' },
  { name: 'AI Coding history', color: '#b25cc9', group: 4, example: 'Optional Brainoid Code adds its coding session history to the workspace.' },
] as const

// Geometry group 2 carries shared context through the product scenes.
export const SOURCE_IDS = SOURCES.map(source => source.group)
export function groupColor(group: number) {
  return (SOURCES.find(source => source.group === group) ?? SOURCES[1]).color
}

export type Stage = { label: string; signal: string; detail: string; source?: string }

export const LIBRARY: readonly Stage[] = [
  { label: SOURCES[0].name, signal: 'Project brief / In workspace', detail: 'The written brief gives Fieldwork a starting point.' },
  { label: SOURCES[1].name, signal: 'Discussion / In workspace', detail: 'The recorded project discussion adds a second source.' },
  { label: SOURCES[2].name, signal: 'Project questions / In workspace', detail: 'Later AI conversations sit alongside the work that informed them.' },
  { label: SOURCES[3].name, signal: 'Coding sessions / Optional', detail: 'When you use Brainoid Code, its session history can also inform the workspace.' },
]

export const TOOLS: readonly Stage[] = [
  { label: 'Notes', signal: 'Project brief / Notes', detail: 'Write and link the Fieldwork brief in Markdown.', source: links.product + '#notes' },
  { label: 'Speech', signal: 'Project discussion / Speech', detail: 'Record or import the discussion. Transcribe it locally with speaker labels.', source: links.product + '#speech' },
  { label: 'Chat', signal: 'Project questions / Chat', detail: 'Ask follow-up questions and let the model use relevant workspace context when memory is enabled.', source: links.product + '#chat' },
  { label: 'Brainoid Code', signal: 'Research files / Optional', detail: 'An optional agent can plan how to organise research files. The official example is a plan before any files move.', source: links.product + '#code' },
]

export const MEMORY: readonly Stage[] = [
  { label: 'Recall', signal: 'Research priority / Sources found', detail: 'Retrieve the Fieldwork research priority and see the project brief and meeting notes behind it.' },
  { label: 'Capture', signal: 'New detail / Captured', detail: 'Add a useful detail directly. Auto-Memory can also incorporate new material from included sources.' },
  { label: 'Revise', signal: 'Research priority / Updated', detail: 'Review earlier versions and resolve conflicting details so the remembered priority stays useful.' },
  { label: 'Forget', signal: 'Selected memory / Removed', detail: 'Review the effect and confirm what to forget. In this illustration, the remembered item is removed while its source stays visible.' },
]

export const PROCESSING: readonly Stage[] = [
  { label: 'Local AI', signal: 'On this Mac', detail: 'Model processing stays on your Mac. Offline use requires setup, an installed model and an existing signed-in session.' },
  { label: 'Zero-retention cloud', signal: 'Designated open models', detail: 'Choose an available region and price limit. If the route cannot meet those rules, the request fails.' },
  { label: 'Proprietary cloud', signal: 'Provider terms apply', detail: 'Allowed proprietary cloud models process requests under their provider’s terms.' },
  { label: 'Your own subscription', signal: 'Supported provider account', detail: 'Use a supported subscription or provider account. Its available models and terms apply.' },
]

export const QUESTION = 'What should we discuss in our next research meeting?'
export const ANSWER = 'Start with recurring themes in the project notes, then agree which questions need another interview.'
export const REACTIVE: readonly Stage[] = [
  { label: 'Ask', signal: 'Fieldwork / Project questions', detail: '' },
  { label: 'Retrieve', signal: 'Relevant context / Retrieved', detail: 'Project brief and meeting notes supply context for this question.' },
  { label: 'Respond', signal: 'Response / With sources', detail: ANSWER },
]

export const EMPLOYEES: readonly Stage[] = [
  { label: 'Email Assistant', signal: 'Draft / Human review', detail: 'Draft replies for review using the knowledge and connections you provide.' },
  { label: '24/7 IT Monitoring', signal: 'Monitor / Always-on setup', detail: 'Watch permitted systems. Continuous monitoring requires an always-on deployment.' },
  { label: 'Customer Service', signal: 'Follow procedure / Escalate', detail: 'Apply taught procedures and escalate cases that need a person.' },
  { label: 'Co-Scientist', signal: 'Explore / Human validation', detail: 'Help explore ideas or plan work. People review and validate the results.' },
]

export const PRACTICE: readonly Stage[] = [
  { label: 'Teach', signal: 'Routine / Taught', detail: 'Before each research meeting, use the project brief and recent notes to draft an agenda for review.' },
  { label: 'Supervise', signal: 'First agenda / Review', detail: 'The employee drafts from the project context. You review its first attempt.' },
  { label: 'Correct and practise', signal: 'Feedback / Keep unresolved questions first', detail: 'Correct the order so unresolved questions come first. Retain the instruction and practise again.' },
  { label: 'Delegate progressively', signal: 'Next agenda / Correction applied', detail: 'The next draft starts with unresolved questions. Delegate further as the routine proves reliable.' },
]

export const AUTONOMY: readonly Stage[] = [
  { label: 'Offload the routine', signal: '01 / Routine work', detail: 'Timenix reports delegating paperwork, deadline tracking and calendar updates with checks.' },
  { label: 'Teach your way of working', signal: '02 / Taught workflow', detail: 'The team taught procedures, gave examples and corrected attempts in documentation, design and UX testing.' },
  { label: 'Extend what you can achieve', signal: '03 / Explore, test, improve', detail: 'The team used accumulated research to explore product decisions and reviewed and tested the ideas.' },
]

export const TOUR_ASSETS = {
  notes: 'Illustrative Notes view showing the Fieldwork project brief alongside related project notes',
  speech: 'Illustrative Speech view showing a speaker-labelled transcript of a Fieldwork discussion',
  chat: 'Illustrative Fieldwork chat with a research meeting question, a sample response and two sources',
  code: 'Illustrative Brainoid Code session planning how to organise research files',
  memory: 'Illustrative Auto-Memory view showing a Fieldwork research priority with its sources and four controls',
  employee: 'Illustrative AI Employee chat showing the meeting routine and a correction to the agenda order',
} as const
export const tourAsset = (key: keyof typeof TOUR_ASSETS) => 'https://brainoid.io/images/product-tour/' + key + '.webp'
