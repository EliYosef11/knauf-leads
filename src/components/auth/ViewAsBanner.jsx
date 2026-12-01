import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Eye, X } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { useLang } from '@/hooks/useLang';
import { db } from '@/api/db';

/**
 * פס קבוע בתחתית המסך בזמן "צפייה כמשתמש" — כדי שהמנהל לא ישכח שהוא בתצוגה של
 * נציג, ושכל פעולה שיעשה נרשמת על שמו. מופיע בכל המסכים עד ליציאה.
 */

const T = {
  he: { viewing: 'צופה כ', note: 'פעולות נרשמות על שמך', exit: 'חזרה למנהל' },
  en: { viewing: 'Viewing as', note: 'Actions are recorded under your name', exit: 'Back to admin' },
};

export default function ViewAsBanner() {
  const { viewingAs, stopViewAs } = useAuth();
  const { lang } = useLang();
  const navigate = useNavigate();
  const t = T[lang] || T.he;

  const { data: reps = [] } = useQuery({
    queryKey: ['reps-active'],
    queryFn: () => db.Representative.filter({ is_active: true }, 'sort_order', 200),
    enabled: Boolean(viewingAs),
  });

  if (!viewingAs) return null;

  const name = reps.find((r) => (r.email || '').toLowerCase() === viewingAs)?.name || viewingAs;

  const exit = () => {
    stopViewAs();
    navigate('/representatives');
  };

  return (
    <div className="fixed bottom-4 inset-x-0 z-[60] flex justify-center px-4 pointer-events-none" dir={lang === 'he' ? 'rtl' : 'ltr'}>
      <div className="pointer-events-auto flex items-center gap-3 rounded-full bg-amber-400 text-amber-950 shadow-lg pl-2 pr-4 py-2 max-w-full" role="status">
        <Eye className="w-4 h-4 shrink-0" />
        <span className="text-sm font-semibold truncate">{t.viewing} {name}</span>
        <span className="hidden sm:inline text-xs opacity-80 whitespace-nowrap">{t.note}</span>
        <button
          type="button"
          onClick={exit}
          className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-950 text-amber-50 text-xs font-medium px-3 py-1.5 hover:bg-amber-900"
        >
          <X className="w-3.5 h-3.5" />
          {t.exit}
        </button>
      </div>
    </div>
  );
}
