import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { auth } from '@/api/auth';

/**
 * מצב ההתחברות של האפליקציה, מעל Supabase Auth.
 *
 * האפליקציה ציבורית כברירת מחדל — טופס הליד בכנס עובד בלי התחברות.
 * ההתחברות נדרשת רק כדי *לראות* לידים: אדמין רואה הכל, נציג רואה את שלו.
 * ההרשאה עצמה נאכפת בשרת (RLS), וה-UI רק משקף אותה.
 */

const AuthContext = createContext();

/**
 * "צפייה כמשתמש" (1.12.2026): מנהל רואה את המערכת כפי שנציג מסוים רואה אותה.
 *
 * זו תצוגה בלבד, לא התחברות בשם הנציג: הסשן נשאר של המנהל. ה-Context פשוט מציג
 * למסכים את המייל של הנציג ו-isAdmin=false, והמסכים — שכבר נשענים על שני אלה —
 * מתנהגים כאילו הנציג מחובר. הנתונים עצמם מגיעים בהרשאות המנהל (שרואה הכל ממילא),
 * ולכן כל פעולה שנעשית בזמן הצפייה נרשמת בשרת על שם המנהל, לא על שם הנציג.
 *
 * מי שאינו מנהל ומשנה את הערך ב-sessionStorage לא מרוויח כלום: ההרשאות בשרת (RLS)
 * לא משתנות, והמצב מכובד כאן רק כשהשרת אישר שהמשתמש מנהל.
 */
const VIEW_AS_KEY = 'knauf_view_as';

const VIEW_AS_ADMIN_KEY = 'knauf_view_as_admin';

function readViewAs() {
  try { return sessionStorage.getItem(VIEW_AS_KEY) || null; } catch { return null; }
}

function readViewAsAdmin() {
  try { return sessionStorage.getItem(VIEW_AS_ADMIN_KEY) === '1'; } catch { return false; }
}

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [viewAs, setViewAs] = useState(readViewAs);
  // האם הנציג שצופים בו הוא בעצמו מנהל — אז גם הוא רואה את מסכי הניהול
  const [viewAsAdmin, setViewAsAdmin] = useState(readViewAsAdmin);

  const startViewAs = useCallback((targetEmail, targetIsAdmin = false) => {
    const value = (targetEmail || '').trim().toLowerCase();
    if (!value) return;
    try {
      sessionStorage.setItem(VIEW_AS_KEY, value);
      sessionStorage.setItem(VIEW_AS_ADMIN_KEY, targetIsAdmin ? '1' : '0');
    } catch { /* מצב פרטי — נשאר בזיכרון בלבד */ }
    setViewAs(value);
    setViewAsAdmin(Boolean(targetIsAdmin));
  }, []);

  const stopViewAs = useCallback(() => {
    try {
      sessionStorage.removeItem(VIEW_AS_KEY);
      sessionStorage.removeItem(VIEW_AS_ADMIN_KEY);
    } catch { /* מצב פרטי */ }
    setViewAs(null);
    setViewAsAdmin(false);
  }, []);

  const refreshRole = useCallback(async (activeSession) => {
    setIsAdmin(activeSession ? await auth.isAdmin() : false);
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const current = await auth.currentSession();
      if (cancelled) return;
      setSession(current);
      // סשן ששוחזר מהמכשיר — נרשם ביומן הכניסות כביקור (השרת מגביל לפעם בשעה)
      if (current) auth.logLogin('visit');
      await refreshRole(current);
      if (!cancelled) setIsLoadingAuth(false);
    })();

    const unsubscribe = auth.onChange(async (next) => {
      setSession(next);
      await refreshRole(next);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [refreshRole]);

  const logout = async () => {
    await auth.signOut();
    stopViewAs();
    setSession(null);
    setIsAdmin(false);
  };

  const user = session?.user ?? null;
  const realEmail = user?.email ?? null;
  // מכובד רק למנהל אמיתי, ולא כשהמנהל "צופה" בעצמו
  const viewingAs = isAdmin && viewAs && viewAs !== (realEmail || '').toLowerCase() ? viewAs : null;

  return (
    <AuthContext.Provider
      value={{
        user,
        email: viewingAs ?? realEmail,
        isAuthenticated: Boolean(user),
        isAdmin: viewingAs ? viewAsAdmin : isAdmin,
        realEmail,
        realIsAdmin: isAdmin,
        viewingAs,
        startViewAs,
        stopViewAs,
        isLoadingAuth,
        sendCode: auth.sendCode,
        verifyCode: auth.verifyCode,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
