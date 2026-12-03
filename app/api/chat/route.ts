import { env } from 'cloudflare:workers'
import { plants } from '@/lib/plants'

type Message = { role: 'user' | 'assistant'; content: string }
type ChatRequest = { plantId?: string; messages?: unknown[] }
type DeepSeekResponse = { choices?: { message?: { content?: string | null } }[] }

const providerErrors: Partial<Record<number, string>> = {
  401: 'DeepSeek не принял API-ключ.',
  402: 'На балансе DeepSeek недостаточно средств для ответа.',
  403: 'DeepSeek отклонил доступ к API.',
  429: 'Достигнут лимит запросов к DeepSeek. Попробуйте позже.',
}

function isMessage(value: unknown): value is Message {
  if (!value || typeof value !== 'object') return false
  const message = value as Partial<Message>
  return (message.role === 'user' || message.role === 'assistant')
    && typeof message.content === 'string' && message.content.trim().length > 0
    && message.content.length <= 1600
}

async function getApiKey() {
  return (await env.SECRET_DEEPSEEK_API_KEY?.get())?.trim() || env.DEEPSEEK_API_KEY?.trim()
}

export async function GET() {
  return Response.json({ configured: Boolean(await getApiKey()) }, {
    headers: { 'Cache-Control': 'no-store' },
  })
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: 'Откройте чат на странице PlantCare.' }, { status: 403 })
  }

  const body = await request.json().catch(() => null) as ChatRequest | null
  if (!Array.isArray(body?.messages) || body.messages.length === 0 || body.messages.length > 12
      || !body.messages.every(isMessage) || body.messages.at(-1)?.role !== 'user') {
    return Response.json({ error: 'Введите вопрос длиной до 1000 символов.' }, { status: 400 })
  }

  const apiKey = await getApiKey()
  if (!apiKey) {
    return Response.json({ error: 'DeepSeek API пока не подключён. Можно пройти готовый пример.' }, { status: 503 })
  }

  const plant = plants.find((entry) => entry.id === body.plantId)
  const context = plant ? `Выбрано растение: ${plant.name} (${plant.latin}).` : 'Вид растения пока неизвестен.'
  try {
    const upstream = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      signal: AbortSignal.timeout(20000),
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env.DEEPSEEK_MODEL || 'deepseek-flash',
        messages: [{ role: 'system', content: `Ты помощник PlantCare по уходу за комнатными растениями. ${context} Отвечай на русском простым текстом, без Markdown. Учитывай предыдущие сообщения. Если исходных сведений мало, задай один уточняющий вопрос. Если достаточно, предложи до трёх конкретных действий. При симптомах предлагай вероятные причины и способы проверки. Вежливо отклоняй вопросы вне темы. Ответ до 850 символов.` }, ...body.messages],
        max_tokens: 360,
        thinking: { type: 'disabled' },
      }),
    })
    if (!upstream.ok) {
      console.error('DeepSeek API response status', upstream.status)
      const error = providerErrors[upstream.status] ?? 'DeepSeek API временно недоступен. Попробуйте ещё раз.'
      return Response.json({ error }, { status: 502 })
    }

    const response = await upstream.json() as DeepSeekResponse
    const reply = response.choices?.[0]?.message?.content?.trim()
    if (!reply) return Response.json({ error: 'Помощник вернул пустой ответ. Попробуйте ещё раз.' }, { status: 502 })
    return Response.json({ reply })
  } catch {
    return Response.json({ error: 'Не удалось связаться с помощником. Попробуйте ещё раз.' }, { status: 502 })
  }
}
