import {
  ArrowRight,
  BookOpen,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { GUIDANCE_CONTENT } from '../data/guidanceContent'

/**
 * English-only Financial & App Guidance section explaining personal finance habits,
 * income growth pillars, Money Master benefits, and feature quick-links.
 */
export function GuidanceSection({ onNavigateFeature }) {
  const content = GUIDANCE_CONTENT

  return (
    <main className="px-4 mt-4 space-y-4 text-left">
      {/* HERO */}
      <section className="bg-[#133326] text-white rounded-3xl p-5 space-y-3 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-[#a3e635] text-[#133326] flex items-center justify-center shrink-0">
            <BookOpen size={19} />
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#a3e635] font-medium block">
              {content.badge}
            </span>
            <h2 className="text-lg font-semibold text-white leading-snug">
              {content.heroTitle}
            </h2>
          </div>
        </div>

        <p className="text-xs text-emerald-100/85 leading-relaxed">
          {content.heroSubtitle}
        </p>
      </section>

      {/* WHY PERSONAL FINANCE MATTERS */}
      <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-3 shadow-xs">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <Sparkles size={16} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#1f2937]">
              {content.whyFinanceTitle}
            </h3>
            <p className="text-[11px] text-gray-500">
              {content.whyFinanceSubtitle}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {content.whyFinanceCards.map((card, idx) => (
            <div
              key={idx}
              className="bg-[#f8faf9] border border-gray-100 rounded-2xl p-3.5 space-y-1"
            >
              <div className="flex items-center gap-2">
                <span className="text-lg">{card.emoji}</span>
                <h4 className="text-xs font-semibold text-[#1f2937]">
                  {card.title}
                </h4>
              </div>
              <p className="text-[11px] text-gray-600 leading-relaxed">
                {card.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* BENEFITS OF USING MONEY MASTER */}
      <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-3 shadow-xs">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-lime-100 text-lime-700 flex items-center justify-center shrink-0">
            <ShieldCheck size={16} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#1f2937]">
              {content.benefitsTitle}
            </h3>
            <p className="text-[11px] text-gray-500">
              {content.benefitsSubtitle}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {content.benefitsList.map((benefit, idx) => (
            <div
              key={idx}
              className="bg-[#f3f5f4] rounded-2xl p-3.5 flex items-start gap-2.5"
            >
              <span className="text-base shrink-0 mt-0.5">{benefit.emoji}</span>
              <div>
                <h4 className="text-xs font-semibold text-[#1f2937]">
                  {benefit.title}
                </h4>
                <p className="text-[11px] text-gray-600 mt-0.5 leading-relaxed">
                  {benefit.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* GROW YOUR INCOME & LONG-TERM WEALTH */}
      <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-3 shadow-xs">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <TrendingUp size={16} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#1f2937]">
              {content.incomeTitle}
            </h3>
            <p className="text-[11px] text-gray-500">
              {content.incomeSubtitle}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {content.incomePillars.map((pillar, idx) => (
            <div
              key={idx}
              className={`bg-[#f8faf9] border border-gray-100 rounded-2xl p-3.5 space-y-1 ${
                idx === content.incomePillars.length - 1 ? 'sm:col-span-2' : ''
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-base">{pillar.emoji}</span>
                <h4 className="text-xs font-semibold text-[#1f2937]">
                  {pillar.title}
                </h4>
              </div>
              <p className="text-[11px] text-gray-600 leading-relaxed">
                {pillar.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* COMPLETE FEATURE GUIDE */}
      <section className="bg-white border border-gray-200 rounded-3xl p-4 space-y-3 shadow-xs">
        <div>
          <h3 className="text-sm font-semibold text-[#1f2937]">
            {content.featuresTitle}
          </h3>
          <p className="text-[11px] text-gray-500">
            {content.featuresSubtitle}
          </p>
        </div>

        <div className="space-y-2.5">
          {content.features.map((feat) => (
            <div
              key={feat.id}
              className="bg-[#f8faf9] border border-gray-100 rounded-2xl p-3.5 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-[#133326] text-[#a3e635] flex items-center justify-center text-base shrink-0">
                  {feat.emoji}
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-semibold text-[#1f2937]">
                    {feat.title}
                  </h4>
                  <p className="text-[11px] text-gray-600 mt-0.5 leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigateFeature(feat.action)}
                className="bg-[#a3e635] hover:bg-[#95d62b] text-[#133326] px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1 shrink-0 transition"
              >
                <span>{content.tryLabel}</span>
                <ArrowRight size={12} />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* CLOSING TIP */}
      <div className="bg-[#a3e635] text-[#133326] rounded-2xl px-4 py-3 text-xs font-semibold">
        {content.footerTip}
      </div>
    </main>
  )
}
