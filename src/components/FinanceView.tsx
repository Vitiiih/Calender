import * as React from "react";
import { memo, useState, useMemo } from "react";
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  isSameMonth, 
  parseISO,
  isSameYear
} from "date-fns";
import { 
  Plus, 
  Search, 
  Filter, 
  TrendingUp, 
  TrendingDown, 
  Target, 
  ChevronDown 
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { cn, formatCurrency, EXPENSE_COLOR } from "../lib/utils";
import { CalendarData } from "../types";
import { EXPENSE_CATEGORIES, getCategoryIcon } from "../constants";

interface FinanceViewProps {
  calendarData: CalendarData;
  updateCalendar: (d: CalendarData) => void;
  primaryColor: string;
  isDarkMode: boolean;
  t: (key: string) => string;
  currentLocale: any;
}

export const FinanceView = memo(({ 
  calendarData, 
  updateCalendar, 
  primaryColor, 
  isDarkMode, 
  t 
}: FinanceViewProps) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [showIncomes, setShowIncomes] = useState(false);

  const monthExpenses = useMemo(() => (calendarData.expenses || []).filter(e => {
    const d = parseISO(e.date);
    return isSameMonth(d, new Date());
  }), [calendarData.expenses]);

  const monthIncomes = useMemo(() => (calendarData.incomes || []).filter(i => {
    const d = parseISO(i.date);
    return isSameMonth(d, new Date());
  }), [calendarData.incomes]);

  const stats = useMemo(() => {
    const gross = (calendarData.workDays || []).reduce((acc, wd) => {
      const d = parseISO(wd.date);
      if (isSameMonth(d, new Date()) && isSameYear(d, new Date())) {
        return acc + (wd.value || 0);
      }
      return acc;
    }, 0);

    const extra = monthIncomes.reduce((acc, inc) => acc + (inc.value || 0), 0);
    const totalExpenses = monthExpenses.reduce((acc, exp) => acc + (exp.value || 0) * (exp.quantity || 1), 0);
    
    return { gross, extra, totalExpenses, net: gross + extra - totalExpenses };
  }, [calendarData.workDays, monthExpenses, monthIncomes]);

  const filteredExpenses = monthExpenses.filter(e => {
    const matchesSearch = e.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = activeCategory === "all" || e.category === activeCategory;
    return matchesSearch && matchesCategory;
  }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div className="space-y-6">
      {/* Finance Summary Card */}
      <div className={cn(
        "rounded-[40px] p-8 border transition-all duration-700 relative overflow-hidden",
        isDarkMode 
          ? "bg-black/40 border-white/[0.03] shadow-2xl" 
          : "bg-white border-slate-200/60 shadow-premium"
      )}>
        <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1px)', backgroundSize: '16px 16px' }} />

        <div className="flex justify-between items-start mb-8 relative z-10">
          <div className="space-y-1">
            <h3 className="tech-label tracking-[0.25em]">{t('net_balance')}</h3>
            <p className={cn(
              "text-5xl font-tech font-bold tracking-tighter transition-all duration-700",
              stats.net >= 0 ? (isDarkMode ? "text-emerald-400" : "text-emerald-500") : "text-red-500"
            )}>
              {formatCurrency(stats.net)}
            </p>
          </div>
          <div className={cn(
            "w-12 h-12 rounded-2xl flex items-center justify-center transition-transform duration-500 hover:rotate-12",
            isDarkMode ? "bg-white/[0.05] text-slate-400" : "bg-slate-50 text-slate-600 shadow-soft"
          )}>
            <Target size={24} strokeWidth={2.5} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 relative z-10">
          <div className={cn(
            "p-5 rounded-3xl border transition-all duration-500 group overflow-hidden relative",
            isDarkMode ? "bg-white/[0.03] border-white/[0.05] hover:bg-white/[0.06]" : "bg-slate-50/50 border-slate-200/60 hover:bg-slate-50"
          )}>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-5 h-5 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                <TrendingUp size={12} className="text-emerald-500" strokeWidth={3} />
              </div>
              <span className="tech-label tracking-widest opacity-40">{t('gross')}</span>
            </div>
            <p className={cn("text-xl font-tech font-bold", isDarkMode ? "text-white" : "text-slate-900")}>
              {formatCurrency(stats.gross + stats.extra)}
            </p>
          </div>
          <div className={cn(
            "p-5 rounded-3xl border transition-all duration-500 group overflow-hidden relative",
            isDarkMode ? "bg-white/[0.03] border-white/[0.05] hover:bg-white/[0.06]" : "bg-slate-50/50 border-slate-200/60 hover:bg-slate-50"
          )}>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-5 h-5 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${EXPENSE_COLOR}20` }}>
                <TrendingDown size={12} style={{ color: EXPENSE_COLOR }} strokeWidth={3} />
              </div>
              <span className="tech-label tracking-widest opacity-40">{t('expenses')}</span>
            </div>
            <p className={cn("text-xl font-tech font-bold", isDarkMode ? "text-white" : "text-slate-900")}>
              {formatCurrency(stats.totalExpenses)}
            </p>
          </div>
        </div>
      </div>

      {/* Expenses Management */}
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-3">
             <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
             <h4 className="tech-label tracking-[0.2em]">{t('expense_detail')}</h4>
          </div>
          <motion.button 
            whileHover={{ scale: 1.1, rotate: 90 }}
            whileTap={{ scale: 0.9 }}
            className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/30 transition-all"
            onClick={() => {/* Modal or Direct add */}}
          >
            <Plus size={20} strokeWidth={3} />
          </motion.button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-4 no-scrollbar px-1">
          <button 
            onClick={() => setActiveCategory("all")}
            className={cn(
              "px-5 py-2.5 rounded-2xl text-[10px] font-tech font-bold uppercase tracking-[0.15em] transition-all whitespace-nowrap border",
              activeCategory === "all" 
                ? (isDarkMode ? "bg-white text-black border-white shadow-lg" : "bg-slate-900 text-white border-slate-900 shadow-lg") 
                : (isDarkMode ? "bg-white/[0.03] text-slate-400 border-white/[0.05]" : "bg-white text-slate-500 border-slate-200/60 shadow-soft hover:bg-slate-50")
            )}
          >
            {t('all')}
          </button>
          {EXPENSE_CATEGORIES.map(cat => (
            <button 
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={cn(
                "px-5 py-2.5 rounded-2xl text-[10px] font-tech font-bold uppercase tracking-[0.15em] transition-all whitespace-nowrap border flex items-center gap-2",
                activeCategory === cat.id 
                  ? (isDarkMode ? "bg-white text-black border-white shadow-lg" : "bg-slate-900 text-white border-slate-900 shadow-lg") 
                  : (isDarkMode ? "bg-white/[0.03] text-slate-400 border-white/[0.05]" : "bg-white text-slate-500 border-slate-200/60 shadow-soft hover:bg-slate-50")
              )}
            >
              <cat.icon size={12} strokeWidth={2.5} />
              {cat.name}
            </button>
          ))}
        </div>

        <div className="space-y-4">
          {filteredExpenses.length === 0 ? (
            <div className={cn(
              "p-12 rounded-[40px] border border-dashed text-center space-y-4",
              isDarkMode ? "bg-white/[0.02] border-white/[0.05]" : "bg-slate-50/50 border-slate-200/60"
            )}>
              <div className="w-16 h-16 rounded-full bg-slate-500/5 flex items-center justify-center mx-auto">
                <Search className="text-slate-300" size={32} />
              </div>
              <p className="tech-label opacity-40">{t('no_expenses_found')}</p>
            </div>
          ) : (
            filteredExpenses.map((e, idx) => {
              const Icon = getCategoryIcon(e.category);
              return (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  key={e.id}
                  className={cn(
                    "p-5 rounded-3xl border transition-all duration-500 flex items-center justify-between gap-4 group",
                    isDarkMode ? "bg-white/[0.02] border-white/[0.04] hover:bg-white/[0.04]" : "bg-white border-slate-200/50 shadow-soft hover:shadow-premium"
                  )}
                >
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center transition-transform duration-500 group-hover:scale-110",
                      isDarkMode ? "bg-rose-500/5 text-rose-400 border border-white/[0.05]" : "bg-rose-50 text-rose-500 border border-rose-100"
                    )}>
                      <Icon size={20} strokeWidth={2} />
                    </div>
                    <div>
                      <h4 className={cn("text-sm font-display font-black", isDarkMode ? "text-slate-100" : "text-slate-900")}>{e.name}</h4>
                      <div className="flex items-center gap-2 mt-0.5">
                         <p className="tech-label tracking-widest lowercase opacity-30">{format(parseISO(e.date), "dd MMM")}</p>
                         {e.quantity && e.quantity > 1 && (
                           <span className="text-[9px] px-1.5 py-0.5 rounded-lg bg-slate-500/10 text-slate-500 font-tech font-bold">{e.quantity}x</span>
                         )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-tech font-bold text-rose-500">
                      -{formatCurrency((e.value || 0) * (e.quantity || 1))}
                    </p>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
});
