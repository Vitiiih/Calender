import { Utensils, Car, Home, Gamepad2, HeartPulse, MoreHorizontal } from "lucide-react";
import { ExpenseCategory } from "./types";

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  { id: 'food', name: 'Alimentação', icon: Utensils },
  { id: 'transport', name: 'Transporte', icon: Car },
  { id: 'housing', name: 'Moradia', icon: Home },
  { id: 'leisure', name: 'Lazer', icon: Gamepad2 },
  { id: 'health', name: 'Saúde', icon: HeartPulse },
  { id: 'other', name: 'Outros', icon: MoreHorizontal },
];

export const getCategoryIcon = (categoryId?: string) => {
  const cat = EXPENSE_CATEGORIES.find(c => c.id === categoryId);
  return cat ? cat.icon : MoreHorizontal;
};
