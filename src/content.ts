export const origin = 'https://brainoid.io'
export const links = {
  product: origin + '/product',
  proof: origin + '/proof',
  security: origin + '/security#processing',
  pricing: origin + '/pricing',
  alpha: origin + '/alpha',
  company: 'https://find-and-update.company-information.service.gov.uk/company/16778202/officers',
  founder: 'https://uk.linkedin.com/in/pouya-baniasadi-141a041a3',
  math: 'https://researchnow.flinders.edu.au/en/publications/genetic-theory-for-cubic-graphs/',
  award: 'https://researchnow-admin.flinders.edu.au/ws/portalfiles/portal/145342093/anziam2024.pdf',
  demo: 'https://demo.brainoid.io/',
  timenix: 'https://www.jbs.cam.ac.uk/ventures/timenix/',
  email: 'mailto:contact@brainoid.co.uk',
}
export const chapters = [
  ['living', 'Living knowledge'], ['lifetime', 'A lifetime of knowledge'], ['fragmentation', 'Fragmentation'],
  ['invention', 'The invention'], ['models', 'Model choice'], ['action', 'Knowledge in action'],
  ['ownership', 'Ownership'], ['mind', 'The founder'], ['evidence', 'Research to reality'], ['closing', 'The closing loop'],
] as const

export const choices = ['My ideas', 'My experience', 'My work', 'The way I think']
export const modelOptions = [
  ['Local', 'Processing runs on your Mac with an installed model.', 0.12],
  ['Open cloud', 'Designated open-model routes offer zero retention under the configured rules.', 1.65],
  ['Frontier cloud', 'Use a permitted proprietary model under its provider’s terms.', -1.44],
] as const
export const actionStages = [
  ['Information', 'The team collects user research and product notes about digital distractions.'],
  ['Memory', 'An AI Employee draws on what the team has learned about its users and past product decisions.'],
  ['Understanding', 'It uses that context to evaluate ways to reduce unwanted interruptions.'],
  ['Action', 'It proposes options for the Timenix team to review and test.'],
] as const
