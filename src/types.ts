export type PaySchedule = 'Monthly' | 'Semi-monthly' | 'Bi-weekly' | 'Weekly';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  monthlyBudget: number;
  budgets?: Record<string, number>;
  currency: string;
  paySchedule?: PaySchedule;
  payDays?: number[];
  biWeeklyStart?: any;
  createdAt: any;
  updatedAt: any;
}

export interface Expense {
  id: string;
  userId: string;
  amount: number;
  category: string;
  date: any;
  description: string;
  createdAt: any;
}

export const CATEGORIES = [
  "Food",
  "Transport",
  "Utilities",
  "Entertainment",
  "Health",
  "Shopping",
  "Others"
];

export const CURRENCIES = [
  { label: "USD ($)", value: "$" },
  { label: "EUR (€)", value: "€" },
  { label: "GBP (£)", value: "£" },
  { label: "JPY (¥)", value: "¥" },
  { label: "INR (₹)", value: "₹" },
  { label: "PHP (₱)", value: "₱" },
  { label: "AUD (A$)", value: "A$" }
];

export const CATEGORY_COLORS: Record<string, string> = {
  Food: "#f87171", // red-400
  Transport: "#fb923c", // orange-400
  Utilities: "#fbbf24", // yellow-400
  Entertainment: "#4ade80", // green-400
  Health: "#2dd4bf", // teal-400
  Shopping: "#60a5fa", // blue-400
  Others: "#a78bfa" // violet-400
};
