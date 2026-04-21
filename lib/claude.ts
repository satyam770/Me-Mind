import Anthropic from '@anthropic-ai/sdk'
import { AIResult, ScrapedMeta, ItemType } from '@/types'

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

export async function processWithClaude(
  type: ItemType,
  meta: ScrapedMeta,
  rawContent?: string
): Promise<AIResult> {
  const isNote = type === 'note'

  const context = isNote
    ? `Content type: plain note\nNote text: "${rawContent}"`
    : [
        `Content type: ${type}`,
        meta.title && `Page title: ${meta.title}`,
        meta.description && `Description: ${meta.description}`,
        meta.siteName && `Site: ${meta.siteName}`,
      ]
        .filter(Boolean)
        .join('\n')

  const prompt = `You are a knowledge organizer. Analyze this saved item and return structured JSON.

${context}

Return ONLY a valid JSON object — no markdown, no backticks, no explanation:
{
  "title": "Clean, concise title (max 65 chars, sentence case)",
  "summary": "One sentence capturing the core value or insight (max 130 chars)",
  "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"]
}

Tag rules:
- 5 to 8 tags total
- All lowercase, no punctuation
- Mix: topic + format + domain + intent
- Short (1-2 words each), highly searchable
- Examples: "ai tools", "design", "productivity", "tutorial", "startup", "frontend"`

  try {
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 400,
      messages: [{ role: 'user', content: prompt }],
    })

    const text = (response.content[0] as { type: 'text'; text: string }).text.trim()

    // Try direct parse first
    try {
      return JSON.parse(text) as AIResult
    } catch {
      // Extract JSON object from response
      const match = text.match(/\{[\s\S]+\}/)
      if (match) return JSON.parse(match[0]) as AIResult
      throw new Error('No valid JSON in response')
    }
  } catch (err) {
    console.error('[Claude] Error:', err)
    // Graceful fallback
    return {
      title: meta.title || (rawContent ? rawContent.slice(0, 65) : 'Saved Item'),
      summary: meta.description?.slice(0, 130) || 'Saved to your second brain.',
      tags: ['saved', type, ...(meta.siteName ? [meta.siteName.toLowerCase()] : [])],
    }
  }
}
