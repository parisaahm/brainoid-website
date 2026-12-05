// Criteria and ratings are from Brainoid's published comparison of 24 October 2026.
type Cell = [status: 'yes' | 'partial' | 'no', note?: string, qualification?: number]

type Layer = {
  name: string
  summary: string
  tools: string[]
  rows: [criterion: string, cells: Cell[]][]
}

export const comparisonNotes = [
  "On a personal ChatGPT plan, sending feedback on a reply can make that conversation available for training even after you opt out. For Business and Enterprise, using customer content for training requires a separate agreement.",
  "Optional module.",
  "Works while your Mac is on.",
]

export const trainingQualification = "Brainoid says it does not train models on workspace knowledge. Local AI keeps the request on your Mac. Cloud providers apply their own terms. OpenAI excludes ChatGPT Business, Enterprise and API content from training by default. Anthropic excludes Claude Code prompts and code under commercial terms by default. Personal accounts follow their training settings. In Muse Secure VM mode, training is enabled by default and can be turned off. Meta excludes Confidential VM interactions from AI training."

export const trainingPolicySources = [
  { label: "Brainoid processing options", href: "https://brainoid.io/security#processing" },
  { label: "OpenAI training policy", href: "https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance" },
  { label: "Claude Code data policy", href: "https://code.claude.com/docs/en/data-usage" },
  { label: "Muse data controls", href: "https://www.meta.com/help/superintelligence/2225571704857152/" },
]

export const comparisonLayers: Layer[] = [
  {
    name: "Library of Knowledge",
    summary: "Notion and Obsidian link notes. In Brainoid, the same local library also holds meeting transcripts and AI chats.",
    tools: ["Brainoid IO", "Notion", "Obsidian"],
    rows: [
      ["Linked notes with backlinks", [["yes"], ["yes"], ["yes"]]],
      ["Meetings recorded and transcribed on your Mac", [["yes"], ["no", "In Notion's cloud"], ["partial", "With plugins"]]],
      ["Your AI chats kept with your notes", [["yes"], ["partial", "Notion AI's only"], ["partial", "With plugins"]]],
      ["All of it becomes memory for your AI", [["yes"], ["partial", "AI search, Business plan"], ["partial", "With plugins"]]],
      ["Plain files you own, on your Mac", [["yes"], ["no", "In Notion's cloud"], ["yes"]]],
    ],
  },
  {
    name: "Knowledge Curator and Librarian",
    summary: "Brainoid shares project memory across supported models. ChatGPT and Muse keep their own memory. Claude Code keeps project context.",
    tools: ["Brainoid IO", "ChatGPT", "Claude Code", "Muse"],
    rows: [
      ["Remembers without being asked", [["yes"], ["yes"], ["yes"], ["yes"]]],
      ["One memory for all your AI", [["yes", "Chat and AI Employees"], ["no", "ChatGPT only"], ["no", "Per project"], ["no", "Muse only"]]],
      ["Every memory names its source", [["yes"], ["partial", "Some replies"], ["no"], ["no"]]],
      ["On your Mac, and works offline", [["yes"], ["no", "In ChatGPT's cloud"], ["partial", "Notes only"], ["no", "In Meta's cloud"]]],
      ["Never used to train AI", [
        ["yes", "Local AI on your Mac"],
        ["no", "Personal accounts by default", 0],
        ["no", "If you allow it on a personal account"],
        ["no", "Secure VM default"],
      ]],
    ],
  },
  {
    name: "Your Choice of Model",
    summary: "ChatGPT offers GPT models and Claude Code offers Claude. Brainoid can use models from different labs, or a local model, with the same project memory.",
    tools: ["Brainoid IO", "ChatGPT", "Claude Code"],
    rows: [
      ["Frontier models", [["yes", "Claude, GPT and Gemini"], ["yes", "GPT only"], ["yes", "Claude only"]]],
      ["Mix labs, per chat or AI Employee", [["yes"], ["no"], ["no"]]],
      ["Zero-retention models", [["yes", "US or EU hosted"], ["no", "API only"], ["no", "Enterprise only"]]],
      ["Free local AI, offline", [["yes"], ["no"], ["no"]]],
      ["Your memory works with every model", [["yes"], ["no", "Inside ChatGPT"], ["no", "Inside Claude Code"]]],
    ],
  },
  {
    name: "Reactive AI",
    summary: "Codex and Claude Code edit files and run commands. Optional Brainoid Code applies that kind of agent to everyday work using your library and memory.",
    tools: ["Brainoid IO", "Codex", "Claude Code"],
    rows: [
      ["An agent that edits files and runs commands", [["yes", "",1], ["yes"], ["yes"]]],
      ["Built for everyday work, not only code", [["yes"], ["partial", "Built for coding"], ["partial", "Built for coding"]]],
      ["Any model: frontier, zero-retention or local", [["yes", "Or your ChatGPT plan"], ["partial", "Local with setup"], ["no", "Claude only"]]],
      ["Works from your library and memory", [["yes"], ["no", "Its own memory"], ["no", "Project notes only"]]],
    ],
  },
  {
    name: "Autonomous AI",
    summary: "OpenClaw and Hermes Agent can run on hardware you set up. Muse runs in Meta’s cloud. Brainoid sets up an agent computer on your Mac.",
    tools: ["Brainoid IO", "OpenClaw", "Hermes Agent", "Muse"],
    rows: [
      ["Works without a prompt", [["yes", "",2], ["yes"], ["yes"], ["yes"]]],
      ["Its own computer on your Mac, set up for you", [["yes"], ["no", "You set it up"], ["no", "You set it up"], ["no", "In Meta's cloud"]]],
      ["Works from your whole library and memory", [["yes"], ["no", "Own notes only"], ["no", "Own memory only"], ["partial", "Chats, apps, Mac data"]]],
      ["Any model, local included", [["yes"], ["yes"], ["yes"], ["no", "Meta's model only"]]],
      ["Built on open-source agents", [["yes", "OpenClaw or Hermes Agent"], ["yes"], ["yes"], ["no", "Meta's own"]]],
    ],
  },
]
