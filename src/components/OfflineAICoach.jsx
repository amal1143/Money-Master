import { useEffect, useRef, useState } from 'react'
import {
  Bot,
  Send,
  User,
  Sparkles,
  Trash2,
  Wallet,
  LoaderCircle,
} from 'lucide-react'
import {
  generateCoachResponse,
  getWelcomeSummary,
} from '../utils/aiCoachLogic'

const quickPrompts = [
  'How am I doing?',
  'Safe to spend today?',
  'Plan my month',
  'Where am I overspending?',
  'Savings goal check',
]

export default function OfflineAICoach({ financialData = {} }) {
  const [messages, setMessages] = useState(() => [
    {
      id: 1,
      role: 'assistant',
      text: getWelcomeSummary(financialData),
    },
  ])

  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)

  const chatEndRef = useRef(null)
  const timeoutRef = useRef(null)
  const messageIdRef = useRef(2)

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({
      behavior: 'smooth',
    })
  }, [messages, isTyping])

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  const sendMessage = (text = input) => {
    const question = String(text || '').trim()
    if (!question || isTyping) return

    const userMessage = {
      id: messageIdRef.current++,
      role: 'user',
      text: question,
    }

    setMessages((previous) => [...previous, userMessage])
    setInput('')
    setIsTyping(true)

    timeoutRef.current = setTimeout(() => {
      const response = generateCoachResponse(question, financialData)
      const assistantMessage = {
        id: messageIdRef.current++,
        role: 'assistant',
        text: response,
      }

      setMessages((previous) => [...previous, assistantMessage])
      setIsTyping(false)
      timeoutRef.current = null
    }, 300)
  }

  const clearChat = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }

    setIsTyping(false)
    setInput('')

    setMessages([
      {
        id: messageIdRef.current++,
        role: 'assistant',
        text: getWelcomeSummary(financialData),
      },
    ])
  }

  return (
    <section className="mx-auto w-full max-w-4xl overflow-hidden rounded-3xl border border-gray-200 bg-white text-[#1f2937] shadow-sm">
      {/* HEADER */}
      <header className="flex items-center justify-between border-b border-emerald-950/10 bg-[#133326] p-4 text-white sm:p-5">
        <div className="flex items-center gap-3">
          <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-[#a3e635] text-[#133326]">
            <Bot size={22} />
            <span className="absolute -bottom-1 -right-1 h-3 w-3 rounded-full border-2 border-[#133326] bg-lime-400" />
          </div>

          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-semibold sm:text-base">
              Offline Money Coach
              <Sparkles size={15} className="text-[#a3e635]" />
            </h2>

            <p className="mt-0.5 text-[11px] text-emerald-200/80">
              <span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#a3e635]" />
              Offline assistant · Local data only
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={clearChat}
          title="Clear conversation"
          className="rounded-xl p-2 text-emerald-100/80 transition hover:bg-white/10 hover:text-white"
        >
          <Trash2 size={18} />
        </button>
      </header>

      {/* CHAT MESSAGES */}
      <div className="h-[420px] space-y-4 overflow-y-auto bg-[#f8faf9] p-4 sm:h-[480px] sm:p-5">
        {messages.map((message) => {
          const isAssistant = message.role === 'assistant'

          return (
            <div
              key={message.id}
              className={`flex items-start gap-2.5 ${
                isAssistant ? 'justify-start' : 'justify-end'
              }`}
            >
              {isAssistant && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#133326] text-[#a3e635]">
                  <Bot size={17} />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-6 sm:text-sm ${
                  isAssistant
                    ? 'rounded-tl-sm border border-gray-200 bg-white text-[#1f2937] shadow-2xs'
                    : 'rounded-tr-sm bg-[#a3e635] font-medium text-[#133326]'
                }`}
              >
                <p className="whitespace-pre-wrap break-words">
                  {message.text}
                </p>
              </div>

              {!isAssistant && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#133326] text-white">
                  <User size={17} />
                </div>
              )}
            </div>
          )
        })}

        {isTyping && (
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#133326] text-[#a3e635]">
              <Bot size={17} />
            </div>

            <div className="flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-xs text-gray-600">
              <LoaderCircle size={14} className="animate-spin text-lime-700" />
              Money Coach is thinking...
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* QUICK PROMPTS */}
      <div className="border-t border-gray-200 bg-[#f3f5f4] px-4 py-3">
        <div className="mb-2 flex items-center gap-1.5">
          <Sparkles size={13} className="text-lime-700" />
          <span className="text-[10px] font-semibold tracking-wider text-gray-500 uppercase">
            Quick Prompts
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendMessage(prompt)}
              disabled={isTyping}
              className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-medium text-[#133326] transition hover:border-[#a3e635] hover:bg-[#a3e635]/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* MESSAGE INPUT */}
      <form
        onSubmit={(event) => {
          event.preventDefault()
          sendMessage()
        }}
        className="flex items-center gap-2 border-t border-gray-200 bg-white p-3.5"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f3f5f4] text-[#133326]">
          <Wallet size={18} />
        </div>

        <input
          type="text"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask about your money..."
          disabled={isTyping}
          className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-[#f3f5f4] px-3.5 py-2.5 text-sm text-[#1f2937] outline-none placeholder:text-gray-400 focus:border-[#133326] disabled:opacity-50"
        />

        <button
          type="submit"
          disabled={!input.trim() || isTyping}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#a3e635] text-[#133326] transition hover:bg-[#95d62b] disabled:cursor-not-allowed disabled:opacity-40"
          aria-label="Send message"
        >
          <Send size={17} />
        </button>
      </form>

      {/* PRIVACY FOOTER */}
      <footer className="border-t border-gray-100 bg-white px-4 py-2.5 text-center">
        <p className="text-[10px] text-gray-500">
          <span className="text-lime-700">●</span> 100% Offline · No external
          APIs · Your financial data stays in your browser
        </p>
      </footer>
    </section>
  )
}
