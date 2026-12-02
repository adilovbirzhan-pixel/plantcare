'use client'

import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowUp, Droplet, Leaf, MessageCircle, Search, Sparkles, Sun } from 'lucide-react'
import { demoAnswers, demoFollowUp, demoQuestion, plants } from '@/lib/plants'

type Message = { role: 'user' | 'assistant'; content: string }
type Demo = keyof typeof demoAnswers
const suggestions = ['Почему желтеют листья?', 'Как часто поливать?', 'Куда поставить горшок?']

export default function Home() {
  const [search, setSearch] = useState('')
  const [plantId, setPlantId] = useState('')
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [configured, setConfigured] = useState<boolean | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [demo, setDemo] = useState<'choose' | Demo | null>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const matched = plants.filter((plant) => `${plant.name} ${plant.latin}`.toLowerCase().includes(search.trim().toLowerCase()))

  useEffect(() => {
    fetch('/api/chat').then(async (result) => await result.json() as { configured?: boolean })
      .then((result) => setConfigured(Boolean(result.configured)))
      .catch(() => setConfigured(false))
  }, [])

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [messages, pending])

  function changePlant(id: string) {
    setPlantId(id)
    setDemo(null)
    setMessages([])
    setError('')
  }

  function beginDemo() {
    setPlantId('spathiphyllum')
    setDraft('')
    setError('')
    setDemo('choose')
    setMessages([
      { role: 'user', content: demoQuestion },
      { role: 'assistant', content: demoFollowUp },
    ])
  }

  function answerDemo(key: Demo) {
    const answer = demoAnswers[key]
    setDemo(key)
    setMessages((current) => [
      ...current.slice(0, 2),
      { role: 'user', content: answer.label },
      { role: 'assistant', content: answer.reply },
    ])
  }

  async function send(event: FormEvent) {
    event.preventDefault()
    if (!draft.trim() || pending || demo || configured === false) return
    const question: Message = { role: 'user', content: draft.trim() }
    const next = [...messages.slice(-10), question]
    const originalDraft = draft
    setDraft('')
    setError('')
    setPending(true)
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plantId, messages: next }),
      })
      const data = await response.json() as { error?: string; reply?: string }
      if (!response.ok) {
        if (response.status === 503) setConfigured(false)
        throw new Error(data.error || 'Не удалось отправить вопрос.')
      }
      if (typeof data.reply !== 'string') throw new Error('Помощник вернул пустой ответ.')
      setMessages([...next, { role: 'assistant', content: data.reply }])
    } catch (failure) {
      setDraft(originalDraft)
      setError(failure instanceof Error ? failure.message : 'Не удалось отправить вопрос.')
    } finally {
      setPending(false)
    }
  }

  return <>
    <header className="header" id="top">
      <div className="shell header-inner">
        <a href="#top" className="brand"><span className="brand-icon"><Leaf size={20} /></span>Plant<span>Care</span></a>
        <nav aria-label="Разделы сайта">
          <a href="#catalog">Каталог</a>
          <a className="button small outline" href="#assistant"><Sparkles size={16} /> Помощник</a>
        </nav>
      </div>
    </header>
    <main>
      <section className="shell hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title">Уход за комнатными<br className="hero-break" /> растениями</h1>
          <p>Узнайте, сколько света и воды нужно вашему растению. Если листья желтеют или опадают, опишите условия помощнику.</p>
          <div className="actions">
            <a className="button primary" href="#assistant"><Sparkles size={18} /> Спросить помощника</a>
            <a className="button outline" href="#catalog">Открыть каталог</a>
          </div>
        </div>
        <figure className="hero-photo"><img src="/plants/hero.jpg" alt="Комнатные растения у окна" fetchPriority="high" /></figure>
      </section>

      <section className="catalog" id="catalog" aria-labelledby="catalog-title">
        <div className="shell">
          <div className="section-head">
            <div><h2 id="catalog-title">Каталог растений</h2><p>Выберите растение, чтобы узнать, как за ним ухаживать.</p></div>
            <label className="search"><Search size={19} /><input type="search" aria-label="Поиск по названию растения" placeholder="Найти растение" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
          </div>
          <div className="plant-grid">
            {matched.map((plant) => <article className="plant-card" key={plant.id}>
              <div className={'plant-photo ' + plant.tone}><img src={plant.photo} alt={plant.name} loading="lazy" /></div>
              <div className="plant-content">
                <div><h3>{plant.name}</h3><p className="latin">{plant.latin}</p></div>
                <ul className="care">
                  <li><Sun size={17} /> {plant.light}</li>
                  <li><Droplet size={17} /> {plant.water}</li>
                </ul>
                <p className="plant-note">{plant.note}</p>
                <a className="button soft" href="#assistant" onClick={(event) => { if (pending) event.preventDefault(); else changePlant(plant.id) }}><MessageCircle size={17} /> Спросить об уходе</a>
              </div>
            </article>)}
          </div>
          {matched.length === 0 && <p role="status" className="empty">Растения с таким названием нет в каталоге.</p>}
        </div>
      </section>

      <section className="shell assistant" id="assistant" aria-labelledby="assistant-title">
        <div className="assistant-intro">
          <span className="assistant-icon"><Sparkles size={26} /></span>
          <h2 id="assistant-title">Помощник<br />по уходу</h2>
          <p>Расскажите, что изменилось у растения, как часто вы его поливаете и где стоит горшок.</p>
          <button className="button outline" onClick={beginDemo} disabled={pending}>Разобрать готовый пример</button>
        </div>
        <div className="chat">
          <div className="chat-head">
            <label htmlFor="plant-picker">Растение</label>
            <select id="plant-picker" value={plantId} disabled={pending} onChange={(event) => changePlant(event.target.value)}>
              <option value="">Выберите растение</option>
              {plants.map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}
            </select>
          </div>
          {(demo || configured === false) && <p className="chat-status" role="status">{demo ? 'Готовый пример · демонстрационный сценарий' : 'DeepSeek API пока не подключён. Доступен готовый пример.'}</p>}
          <div className="messages" role="log" aria-label="Диалог" ref={log}>
            {messages.length === 0 && <p className="welcome">Что происходит с вашим растением?</p>}
            {messages.map((message, index) => <div className={'bubble ' + message.role} key={index}>{message.content}</div>)}
            {pending && <p role="status" className="welcome">Помощник готовит ответ…</p>}
          </div>
          {demo && <div className="choices" aria-label="Ответы в готовом примере">
            {(Object.keys(demoAnswers) as Demo[]).map((key) => <button key={key} type="button" className="chip" aria-pressed={demo === key} onClick={() => answerDemo(key)}>{demoAnswers[key].label}</button>)}
            <button className="chip" onClick={() => changePlant(plantId)}>Закрыть пример</button>
          </div>}
          {!demo && <>
            {messages.length === 0 && <div className="choices">{suggestions.map((question) => <button type="button" className="chip" key={question} onClick={() => { setDraft(question); textarea.current?.focus() }}>{question}</button>)}</div>}
            {error && <p role="alert" className="chat-error">{error}</p>}
            <form onSubmit={send} className="composer">
              <textarea ref={textarea} aria-label="Ваш вопрос" rows={2} maxLength={1000} placeholder="Опишите, что вас беспокоит…" value={draft} onChange={(event) => setDraft(event.target.value)} disabled={pending} />
              <button type="submit" className="send" aria-label="Отправить вопрос" disabled={!draft.trim() || pending || configured === false}><ArrowUp size={20} /></button>
            </form>
          </>}
        </div>
      </section>
    </main>
    <footer className="footer"><div className="shell"><a className="brand" href="#top"><span className="brand-icon"><Leaf size={18} /></span>Plant<span>Care</span></a><span>Учебный проект</span></div></footer>
  </>
}
