interface AppCapture {
  src: string
  title: string
  alt: string
  width: number
  height: number
}

// Native-size crops from the After (final GUI) column of phase3-ui-review.html.
export const appCaptures = {
  versions: {
    src: '/images/fieldwork/phase3-memory-versions.webp',
    title: 'Brainoid Memory · Versions',
    alt: 'A memory topic changed on 14 September. Its Versions tab shows the 1 September wording, “The Workspace is the boundary.”',
    width: 559, height: 391,
  },
  chat: {
    src: '/images/fieldwork/phase3-chat-memory-access.webp',
    title: 'Chat with Your Knowledge · Memory access',
    alt: 'In Memory settings, Chat with Your Knowledge has memory access enabled and three lookups per reply.',
    width: 559, height: 391,
  },
  memory: {
    src: '/images/fieldwork/phase3-memory-topic.webp',
    title: 'Brainoid Memory · Topic and source',
    alt: 'The topic “The active Workspace is the knowledge boundary” lists Workspace boundary notes as its source, with an Open in Notes link.',
    width: 559, height: 391,
  },
  notes: {
    src: '/images/fieldwork/phase3-notes.webp',
    title: 'Notes · Workspace Architecture',
    alt: 'The Workspace Architecture note links to the Launch Checklist, Roadmap and Missing Note.',
    width: 559, height: 391,
  },
  speech: {
    src: '/images/fieldwork/phase3-speech.webp',
    title: 'Speech · Planning interview',
    alt: 'A locally saved Planning interview recording has its Transcript tab open, with Copy Transcript, Save to Notes and Export controls.',
    width: 559, height: 280,
  },
  security: {
    src: '/images/fieldwork/phase3-workspace-security.webp',
    title: 'Workspace Security · Access controls',
    alt: 'Workspace Security shows AI Employee tools, model access and owner-only people access.',
    width: 559, height: 487,
  },
  employee: {
    src: '/images/fieldwork/phase3-employee-controls.webp',
    title: 'Work · AI Employee controls',
    alt: 'In the Work workspace, the Virtual Computer switch is on and the AI Employee switch is off.',
    width: 559, height: 318,
  },
} as const satisfies Record<string, AppCapture>
