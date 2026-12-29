import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'brand' | 'amber' | 'sky' | 'rose' | 'violet';
  onClick?: () => void;
}

const TONE_MAP = {
  brand: 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  sky: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  violet: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'brand',
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={`glass-card p-4 sm:p-5 flex items-start justify-between gap-3 transition-all ${
        onClick ? 'cursor-pointer hover:border-brand-300 dark:hover:border-brand-700 hover:-translate-y-0.5' : ''
      }`}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">{title}</p>
        <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5 tracking-tight">
          {value}
        </p>
        {subtitle && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">{subtitle}</p>
        )}
      </div>
      <div className={`p-3 rounded-2xl shrink-0 ${TONE_MAP[tone]}`}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
};
