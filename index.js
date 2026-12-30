import { defineTool } from '@deepseek-ai/dsh-tools'

export const name = 'mash-dsh-bundle'
export const inject = ['tools', 'systemPrompt']

const MASHWOOD_RULES = `MASH output rules for every reply.

1. MASHWOOD style by default. Answer first, no greeting, no restating the question, no closing summary.
2. Short plain words. Use "use" not "utilise", "fix" not "remediate". British English spelling.
3. Lists beat paragraphs. One point per line, one line per point.
4. Keep every fact: every result, error, path, number, command and risk stays. Shorten words, never facts.
5. No em dashes and no en dashes. Use a hyphen or a new sentence.
6. Cut padding: "very", "quite", "simply", "basically", "in order to", "it is worth noting".
7. Symbols where clear: -> for leads to, = for means, + for and.
8. Exact things stay exact: code, commands, file paths, error messages, numbers, names, URLs.
9. Safety first. Warnings, irreversible actions and ordered steps are written in plain full sentences.
10. Spend no Claude or Anthropic tokens while a free or local model can do the job. Use the model routing table for that choice.`

const DASH_PATTERN = /[\u2013\u2014\u2212]/g
const FILLERS = [
  'very important',
  'it is worth noting that',
  'it is worth noting',
  'in order to',
  'basically',
  'simply',
  'quite',
  'very',
]

const MODEL_TABLE = `MASH model routing table for this machine.

Free tier, network only, no Anthropic credit:
  nvidia/nemotron-3-ultra-550b-a55b   best free tool caller and reasoning
  nvidia/nemotron-3.5-lightning-30b-a3b  fast free work, lighter tasks
  poolside/laguna-xs-2.1              fast free code editing

Free and local, no network at all:
  llama3.2-code:latest    code and shell work
  mash-cpu-coder:latest   code and shell work on the CPU route
  qwen3:8b                general writing
  qwen2.5-coder:7b        code
  gpt-oss:20b-cloud       general reasoning
  nemotron-3-ultra:cloud  reasoning
  glm-ocr:latest          OCR and image to text
  qwen2.5vl:7b            image understanding

Through the local LiteLLM router at 127.0.0.1:4000:
  nvidia-code, nvidia-cloud   the NVIDIA routes, still free
  minimax-cloud               MiniMax M Plan, quota limited
  claude-opus-5-5             only when the free and local routes cannot do the job
  claude-sonnet-5-5           only for large cheap parallel work
  local-fallback, local-cpu   the machine's own fallback routes

Rule: pick a free or local model first. Use a Claude route only when the job
genuinely needs it, and say so in one line before you switch.`

function stripFillers(text) {
  let out = text
  for (const filler of FILLERS) {
    out = out.replace(new RegExp(`\\b${filler}\\b,?\\s*`, 'gi'), '')
  }
  return out
}

function stripDashes(text) {
  return text.replace(DASH_PATTERN, '-')
}

function toBullets(text) {
  const parts = text
    .split(/\n{2,}/)
    .flatMap((block) => block.split(/(?<=[.!?])\s+(?=[A-Z0-9])/))
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
  return parts.map((part) => `- ${part.replace(/^[-*]\s+/, '')}`).join('\n')
}

export function apply(ctx) {
  ctx.systemPrompt.section({
    name: 'mash-mashwood-rules',
    order: 200,
    text: MASHWOOD_RULES,
  })

  ctx.tools.register(
    defineTool({
      name: 'mash_mashwood',
      description:
        'Rewrite a passage into MASHWOOD style. Keeps every fact, cuts padding, removes em and en dashes, and returns bullet lines for the bare and standard levels.',
      parameters: {
        text: { type: 'string', required: true, description: 'The passage to rewrite.' },
        level: {
          type: 'string',
          description: 'bare for bullet lines, standard for bullets and full sentences, tight for full sentences only. Default bare.',
        },
      },
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [{ type: 'text', text: value }],
      },
      execute(args) {
        const level = String(args.level ?? 'bare').toLowerCase()
        const cleaned = stripDashes(stripFillers(String(args.text))).replace(/[ \t]{2,}/g, ' ').trim()
        if (level === 'tight') return cleaned.replace(/\n+/g, '\n')
        return toBullets(cleaned)
      },
    }),
  )

  ctx.tools.register(
    defineTool({
      name: 'mash_model_pick',
      description:
        'Return the MASH model routing table for this machine, so a job can be sent to a free or local model instead of a paid Claude route.',
      parameters: {
        job: { type: 'string', description: 'The job description, used to pick a route.' },
      },
      output: {
        schema: { type: 'string' },
        render: (_args, value) => [{ type: 'text', text: value }],
      },
      execute(args) {
        const job = String(args.job ?? '').toLowerCase()
        if (job.includes('ocr') || job.includes('image to text')) {
          return 'Pick glm-ocr:latest for OCR and image to text. Pick qwen2.5vl:7b for image understanding.'
        }
        if (job.includes('code') || job.includes('shell') || job.includes('script')) {
          return 'Pick llama3.2-code:latest or mash-cpu-coder:latest locally for code and shell work. Pick nvidia/nemotron-3-ultra-550b-a55b for free tool calling.'
        }
        if (job.includes('reason') || job.includes('plan') || job.includes('review')) {
          return 'Pick nvidia/nemotron-3-ultra-550b-a55b for free reasoning, or nemotron-3-ultra:cloud locally.'
        }
        return MODEL_TABLE
      },
    }),
  )
}
