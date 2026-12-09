import { Gift, Target, BarChart2, Banknote } from 'lucide-react'

/**
 * Floating dark/green pill bottom navigation bar with a raised circular mascot button in the center.
 */
export function BottomNavPill({
  topTab,
  monthlyTab,
  onSelectGoals,
  onSelectLoans,
  onSelectInsights,
  onSelectDaily,
  onOpenCoach,
}) {
  const leftItems = [
    {
      id: 'goals',
      label: 'Goals',
      icon: Gift,
      active: topTab === 'Monthly' && monthlyTab === 'Goals',
      onClick: onSelectGoals,
    },
    {
      id: 'loans',
      label: 'Loans',
      icon: Target,
      active: topTab === 'Monthly' && monthlyTab === 'Loans',
      onClick: onSelectLoans,
    },
  ]

  const rightItems = [
    {
      id: 'insights',
      label: 'Insights',
      icon: BarChart2,
      active: topTab === 'Weekly',
      onClick: onSelectInsights,
    },
    {
      id: 'daily',
      label: 'Daily',
      icon: Banknote,
      active: topTab === 'Daily',
      onClick: onSelectDaily,
    },
  ]

  const renderItem = (item) => {
    const Icon = item.icon
    return (
      <button
        key={item.id}
        type="button"
        onClick={item.onClick}
        aria-label={item.label}
        title={item.label}
        className="flex items-center justify-center py-1"
      >
        <div
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-all duration-200 ${
            item.active
              ? 'bg-[#a3e635] text-[#133326] shadow-[0_4px_14px_rgba(163,230,53,0.4)]'
              : 'text-emerald-100/75 hover:text-white hover:bg-white/[0.08]'
          }`}
        >
          <Icon size={20} strokeWidth={item.active ? 2.2 : 1.8} />
        </div>
      </button>
    )
  }

  return (
    <div className="md:hidden fixed bottom-3.5 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[436px] z-30 pointer-events-none">
      <nav
        aria-label="Bottom Navigation"
        className="pointer-events-auto bg-[#133326]/95 backdrop-blur-xl border border-[#a3e635]/20 rounded-full px-3 py-1.5 grid grid-cols-5 items-center shadow-[0_14px_34px_rgba(0,0,0,0.42)]"
      >
        {leftItems.map(renderItem)}

        {/* Raised circular center AI / advisor button */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenCoach}
            aria-label="Open Money Master AI Coach"
            title="AI Coach"
            className="-my-4 w-14 h-14 rounded-full bg-gradient-to-b from-[#1f4d3a] via-[#133326] to-[#0a1f16] p-[3px] shadow-[0_8px_22px_rgba(0,0,0,0.45),0_0_14px_rgba(163,230,53,0.3)] ring-2 ring-[#a3e635]/55 flex items-center justify-center transition-transform duration-200 hover:scale-105 active:scale-95 focus:outline-none"
          >
            <span
              role="img"
              aria-hidden="true"
              className="w-full h-full rounded-full bg-gradient-to-b from-[#1a4734] to-[#0e2a1e] flex items-center justify-center text-2xl leading-none select-none"
            >
              💡
            </span>
          </button>
        </div>

        {rightItems.map(renderItem)}
      </nav>
    </div>
  )
}
