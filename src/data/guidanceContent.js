export const GUIDANCE_CONTENT = {
  badge: 'Simple App Guide',
  heroTitle: 'Money Master Guide — Easy as 1-2-3!',
  heroSubtitle:
    'Think of your money like labeled piggy-bank jars! Below is a simple, kid-friendly guide explaining how every part of the app works.',
  whyFinanceTitle: '4 Easy Rules Anyone Can Follow',
  whyFinanceSubtitle: 'Small daily habits keep your money safe and clear.',
  whyFinanceCards: [
    {
      emoji: '🫙',
      title: '1. Keep Money in 3 Jars',
      body: 'Needs are must-haves (food, home rent, bus/travel). Wants are fun extras. Savings is money you keep safe for later.',
    },
    {
      emoji: '➖',
      title: '2. Subtract When You Spend',
      body: 'When you spend money and choose Needs, Wants, or Savings, it takes that exact amount out of that jar so you know what is left.',
    },
    {
      emoji: '🛡️',
      title: '3. Save a Little Safety Money',
      body: 'Keeping some money in your Emergency Fund piggy bank helps you handle sudden surprises calmly.',
    },
    {
      emoji: '🤝',
      title: '4. Write Down Friends, Cards & Loans',
      body: 'Write down money borrowed, money lent, bills, and loan dates so you never miss a payment or forget who owes you.',
    },
  ],
  benefitsTitle: 'Why This App Makes Money Easy',
  benefitsSubtitle: 'Simple, private, and works offline on your device.',
  benefitsList: [
    {
      emoji: '⚡',
      title: '10-Second Daily Tracking',
      body: 'Type today’s spend in the green box or log an entry below—every jar and total updates by itself.',
    },
    {
      emoji: '🔒',
      title: 'Stays Private on Your Phone/PC',
      body: 'Everything is saved offline in your browser (localStorage). Nothing is sent anywhere.',
    },
    {
      emoji: '🔔',
      title: 'Helpful Due Reminders',
      body: 'A friendly reminder box appears at the top when a bill, EMI, credit card, or friend repayment is coming up.',
    },
    {
      emoji: '💾',
      title: 'Download Excel & Backups',
      body: 'Save your Work Log or full report as an Excel (.xlsx) file or backup file anytime.',
    },
  ],
  featuresTitle: 'How Every Part of the App Works',
  featuresSubtitle: 'Tap Open on any card to jump straight there.',
  tryLabel: 'Open',
  features: [
    {
      id: 'daily',
      emoji: '🫙',
      title: 'Needs, Wants & Savings Jars + Daily Spend',
      description:
        'Pick Needs, Wants, or Savings when adding a Direct Daily Expense or Daily Spending entry. Each expense subtracts from that jar’s exact set amount for Daily, Weekly, or Monthly.',
      action: 'daily',
    },
    {
      id: 'payday',
      emoji: '💸',
      title: 'Payday Split',
      description:
        'Got paid for the day, week, or month? Divide your money into Needs, Wants, and Savings, or tap Customize to type your own exact amounts adding up to 100%.',
      action: 'payday',
    },
    {
      id: 'pool',
      emoji: '🎓',
      title: 'Student / Account Pool Mode',
      description:
        'No fixed salary? Enter the money sitting in your pocket or account and how many days it should last—Money Master tells you how much you can safely spend per day down to ₹0.',
      action: 'daily',
    },
    {
      id: 'worklog',
      emoji: '📝',
      title: 'Daily Work / Site / Shop Notepad + Excel',
      description:
        'Choose Home, Work Site, or Shop, type details in the quick notepad (labor, wages paid, materials, food), see date-wise totals, and click Download Excel.',
      action: 'worklog',
    },
    {
      id: 'loans',
      emoji: '🏦',
      title: 'Separate Loan & EMI Options',
      description:
        'Add a Loan (total and remaining amount) or add a separate EMI (like a Phone EMI with EMI Amount, Number of EMIs to Pay, and EMI Date). Each payment lowers what is left.',
      action: 'loans',
    },
    {
      id: 'bills',
      emoji: '📱',
      title: 'Single Lump-Sum Recharges & Bills',
      description:
        'Mobile recharges, Wi-Fi bills, and home utility bills stay simple single amounts (not EMIs). Name and due date are optional—just tap when Paid!',
      action: 'loans',
    },
    {
      id: 'cards',
      emoji: '💳',
      title: 'Credit Card Bills & Card Picture',
      description:
        'Track your credit card bill amount and due date, optionally add a card photo or color style, and pay part or all of the bill.',
      action: 'cards',
    },
    {
      id: 'closefirst',
      emoji: '🏆',
      title: 'Which Card Bill / Which Loan to Close First',
      description:
        'Helps you choose which credit card bill and which loan to pay off first by putting #1 Close First at the top.',
      action: 'closefirst',
    },
    {
      id: 'friends',
      emoji: '🤝',
      title: 'Friends, Lent & Given on Interest (₹100 per ₹1,000)',
      description:
        'Keep track of money borrowed from friends and lent to others. For money Given on Interest, enter the principal, one date, and simple ₹100-per-₹1,000 terms—then settle Interest Only (tracked in Interest Received Only) or Principal separately.',
      action: 'friends',
    },
    {
      id: 'calendar',
      emoji: '📅',
      title: 'Loan Calendar (Names Under Dates)',
      description:
        'See a full monthly calendar where each loan falling on a date has its name written directly under the date number. Tap any day to view details.',
      action: 'calendar',
    },
    {
      id: 'goals',
      emoji: '🛡️',
      title: 'Emergency Vault, Goals & Net Worth',
      description:
        'Save toward your Emergency Fund and Goals, set Home Rent and monthly budgets, and see Net Worth (what you own minus loans and liabilities you owe).',
      action: 'networth',
    },
    {
      id: 'history',
      emoji: '🗂️',
      title: 'History, Weekly Charts & Backups',
      description:
        'View weekly charts, browse all entries in History, ask the lightbulb Coach 💡 simple questions, or export Excel/CSV/JSON backups.',
      action: 'backup',
    },
  ],
  footerTip:
    'Simple tip: Spend 1 minute each evening checking your 3 jars (Needs, Wants, Savings) so every total stays neat!',
}
