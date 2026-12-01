import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Cloud, Ban } from 'lucide-react';
import { useLang } from '@/hooks/useLang';

/**
 * קופץ מיד אחרי שמסמנים ליד כ"טופל": המערכת הזו אינה ה-CRM, ואת הפרטים צריך להזין שם.
 * שתי תשובות — "הוזן" או "לא רלוונטי". סגירה בלי תשובה משאירה את הליד כ"טופל" בלי סימון CRM,
 * והוא ימשיך להופיע בסינון "לא הוזן ב-CRM".
 */

const T = {
  he: {
    title: 'להזין את הליד ב-CRM',
    body: (name) => `${name ? `הליד של ${name}` : 'הליד'} סומן כטופל. המערכת הזו אינה מחליפה את ה-CRM — יש להזין את פרטי הליד ב-CRM.`,
    question: 'האם הליד הוזן ב-CRM?',
    entered: 'הוזן ב-CRM',
    notRelevant: 'לא רלוונטי',
    later: 'אזין מאוחר יותר',
  },
  en: {
    title: 'Enter the lead in the CRM',
    body: (name) => `${name ? `The lead for ${name}` : 'The lead'} was marked as handled. This system does not replace the CRM — the lead details must be entered in the CRM.`,
    question: 'Has the lead been entered in the CRM?',
    entered: 'Entered in CRM',
    notRelevant: 'Not relevant',
    later: 'I will enter it later',
  },
};

export default function CrmPromptDialog({ open, leadName, onEntered, onNotRelevant, onClose }) {
  const { lang } = useLang();
  const t = T[lang] || T.he;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md" dir={lang === 'he' ? 'rtl' : 'ltr'}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-display">
            <Cloud className="w-5 h-5 text-blue-600" />
            {t.title}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground leading-relaxed pt-1">
            {t.body(leadName)}
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm font-semibold text-foreground">{t.question}</p>
        <div className="grid grid-cols-2 gap-3">
          <Button onClick={onEntered} className="h-12 gap-2 bg-blue-600 hover:bg-blue-700 text-white">
            <Cloud className="w-4 h-4" />
            {t.entered}
          </Button>
          <Button onClick={onNotRelevant} variant="outline" className="h-12 gap-2">
            <Ban className="w-4 h-4" />
            {t.notRelevant}
          </Button>
        </div>
        <button type="button" onClick={onClose} className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2 justify-self-center">
          {t.later}
        </button>
      </DialogContent>
    </Dialog>
  );
}
