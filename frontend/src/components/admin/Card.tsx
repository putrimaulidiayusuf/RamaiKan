import React, { ReactNode } from 'react';

export const Card = ({ children }: { children: ReactNode }) => {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/50 hover:shadow-md transition-shadow">
      {children}
    </div>
  );
};
