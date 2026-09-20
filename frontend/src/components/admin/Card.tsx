import type { ReactNode } from 'react';

export const Card = ({ children }: { children: ReactNode }) => {
  return (
    <div className="rounded-2xl border border-[#ebdcc4] bg-slate-50/80 p-4 dark:border-[#381015] dark:bg-[#200c10] hover:shadow-md transition-shadow">
      {children}
    </div>
  );
};
