export const ACCOUNT_TYPES = ["BANK", "CASH", "CARD", "WALLET", "INVESTMENT"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const TRANSACTION_TYPES = ["INCOME", "EXPENSE", "TRANSFER"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const BUDGET_PERIODS = ["MONTHLY", "WEEKLY", "YEARLY"] as const;
export type BudgetPeriod = (typeof BUDGET_PERIODS)[number];

export const FREQUENCIES = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export const ACCOUNT_TYPE_META: Record<AccountType, { label: string; icon: string }> = {
  BANK: { label: "Bank", icon: "landmark" },
  CASH: { label: "Cash", icon: "banknote" },
  CARD: { label: "Card", icon: "credit-card" },
  WALLET: { label: "Wallet", icon: "wallet" },
  INVESTMENT: { label: "Investment", icon: "line-chart" },
};

export const DEFAULT_CATEGORIES: {
  name: string;
  type: string;
  icon: string;
  colorHex: string;
}[] = [
  { name: "Salary", type: "INCOME", icon: "briefcase", colorHex: "#22c55e" },
  { name: "Freelance", type: "INCOME", icon: "laptop", colorHex: "#10b981" },
  { name: "Investments", type: "INCOME", icon: "trending-up", colorHex: "#8b5cf6" },
  { name: "Other Income", type: "INCOME", icon: "plus-circle", colorHex: "#6366f1" },
  { name: "Housing & Rent", type: "EXPENSE", icon: "home", colorHex: "#ef4444" },
  { name: "Groceries", type: "EXPENSE", icon: "shopping-cart", colorHex: "#f97316" },
  { name: "Dining Out", type: "EXPENSE", icon: "utensils", colorHex: "#eab308" },
  { name: "Transport", type: "EXPENSE", icon: "car", colorHex: "#3b82f6" },
  { name: "Utilities", type: "EXPENSE", icon: "zap", colorHex: "#06b6d4" },
  { name: "Subscriptions", type: "EXPENSE", icon: "repeat", colorHex: "#14b8a6" },
  { name: "Shopping", type: "EXPENSE", icon: "shopping-bag", colorHex: "#ec4899" },
  { name: "Healthcare", type: "EXPENSE", icon: "heart-pulse", colorHex: "#f43f5e" },
  { name: "Entertainment", type: "EXPENSE", icon: "film", colorHex: "#a855f7" },
  { name: "Travel", type: "EXPENSE", icon: "plane", colorHex: "#0ea5e9" },
  { name: "Education", type: "EXPENSE", icon: "book", colorHex: "#84cc16" },
  { name: "Insurance", type: "EXPENSE", icon: "shield", colorHex: "#64748b" },
  { name: "Gifts & Donations", type: "EXPENSE", icon: "gift", colorHex: "#f59e0b" },
  { name: "Savings", type: "EXPENSE", icon: "piggy-bank", colorHex: "#2dd4bf" },
];

export interface CurrencyMeta {
  symbol: string;
  name: string;
  decimals: number;
}

export const CURRENCIES: Record<string, CurrencyMeta> = {
  USD: { symbol: "$", name: "US Dollar", decimals: 2 },
  EUR: { symbol: "€", name: "Euro", decimals: 2 },
  GBP: { symbol: "£", name: "British Pound", decimals: 2 },
  JPY: { symbol: "¥", name: "Japanese Yen", decimals: 0 },
  INR: { symbol: "₹", name: "Indian Rupee", decimals: 2 },
  AUD: { symbol: "A$", name: "Australian Dollar", decimals: 2 },
  CAD: { symbol: "C$", name: "Canadian Dollar", decimals: 2 },
  CHF: { symbol: "CHF", name: "Swiss Franc", decimals: 2 },
  CNY: { symbol: "CN¥", name: "Chinese Yuan", decimals: 2 },
  SEK: { symbol: "kr", name: "Swedish Krona", decimals: 2 },
  NOK: { symbol: "kr", name: "Norwegian Krone", decimals: 2 },
  NZD: { symbol: "NZ$", name: "New Zealand Dollar", decimals: 2 },
  SGD: { symbol: "S$", name: "Singapore Dollar", decimals: 2 },
  HKD: { symbol: "HK$", name: "Hong Kong Dollar", decimals: 2 },
  KRW: { symbol: "₩", name: "South Korean Won", decimals: 0 },
  BRL: { symbol: "R$", name: "Brazilian Real", decimals: 2 },
  MXN: { symbol: "Mex$", name: "Mexican Peso", decimals: 2 },
  ZAR: { symbol: "R", name: "South African Rand", decimals: 2 },
  AED: { symbol: "AED", name: "UAE Dirham", decimals: 2 },
};

export const CURRENCY_CODES = Object.keys(CURRENCIES);
