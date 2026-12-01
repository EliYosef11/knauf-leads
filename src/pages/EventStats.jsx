import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { db } from '@/api/db';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowRight, BarChart3, Loader2, Users, Star, CheckCircle2, Cloud, Table2 } from 'lucide-react';
import AdminGuard from '../components/admin/AdminGuard';
import KnaufLogo from '../components/lead-form/KnaufLogo';
import { useLang } from '../hooks/useLang';
import { translations } from '../lib/i18n';
import LangToggle from '../components/LangToggle';
import UserBadge from '@/components/auth/UserBadge';

/**
 * פילוח לידים לפי כנס (אדמין). עונה על "איזה כנס היה שווה": כמה לידים כל כנס הביא,
 * כמה מהם איכותיים, כמה טופלו וכמה הוזנו ב-CRM — ומי הגיע (תפקיד, תחום עניין, עיר).
 *
 * הכול מחושב בדפדפן מרשימת הלידים; אין שאילתה או טבלה נוספת.
 */
export default function EventStats() {
  return (
    <AdminGuard>
      <EventStatsContent />
    </AdminGuard>
  );
}

const ALL = '__all__';
const NO_EVENT = '__none__';

const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

function summarize(leads) {
  const total = leads.length;
  const quality = leads.filter((l) => l.is_quality).length;
  const handled = leads.filter((l) => l.status === 'טופל').length;
  const crm = leads.filter((l) => l.crm_entered).length;
  // "ממתינים" = טופלו, ועדיין לא הוזנו ולא סומנו כלא רלוונטיים
  const crmWaiting = leads.filter((l) => l.status === 'טופל' && !l.crm_entered && !l.crm_not_relevant).length;
  const consent = leads.filter((l) => l.marketing_consent).length;
  return { total, quality, handled, crm, crmWaiting, consent };
}

/** ספירה לפי ערך, מהגדול לקטן; מעבר ל-`limit` הכול מתקפל ל"אחר" */
function countBy(leads, pick, { limit = 8, unknown, other }) {
  const counts = new Map();
  leads.forEach((lead) => {
    const values = pick(lead);
    const list = Array.isArray(values) ? values : [values];
    (list.length ? list : [null]).forEach((value) => {
      const key = (value || '').toString().trim() || unknown;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
  });
  const rows = [...counts.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  if (rows.length <= limit) return rows;
  const rest = rows.slice(limit - 1).reduce((sum, row) => sum + row.value, 0);
  return [...rows.slice(0, limit - 1), { label: other, value: rest }];
}

function EventStatsContent() {
  const { lang, toggle } = useLang();
  const t = translations[lang];
  const [selected, setSelected] = useState(ALL);

  const { data: leads = [], isLoading } = useQuery({
    queryKey: ['leads-stats'],
    queryFn: () => db.Lead.list('-created_date', 5000),
  });
  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: () => db.Event.list(),
  });

  const eventDate = useMemo(() => {
    const map = new Map();
    events.forEach((ev) => map.set(ev.name, ev.event_date));
    return map;
  }, [events]);

  // שורה לכל כנס שיש לו לידים, מהחדש לישן (לפי תאריך הכנס, ואם אין — לפי הליד האחרון)
  const perEvent = useMemo(() => {
    const groups = new Map();
    leads.forEach((lead) => {
      const key = lead.event_name || NO_EVENT;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(lead);
    });
    return [...groups.entries()].map(([key, list]) => {
      const latestLead = list.reduce((max, l) => (l.created_date > max ? l.created_date : max), '');
      return {
        key,
        name: key === NO_EVENT ? t.esNoEventName : key,
        date: eventDate.get(key) || null,
        sortKey: eventDate.get(key) || latestLead.slice(0, 10),
        ...summarize(list),
      };
    }).sort((a, b) => (b.sortKey || '').localeCompare(a.sortKey || ''));
  }, [leads, eventDate, t.esNoEventName]);

  const scoped = useMemo(
    () => (selected === ALL ? leads : leads.filter((l) => (l.event_name || NO_EVENT) === selected)),
    [leads, selected],
  );
  const summary = useMemo(() => summarize(scoped), [scoped]);
  const labels = { unknown: t.esUnknown, other: t.esOther };

  const byRole = useMemo(() => countBy(scoped, (l) => l.role, labels), [scoped, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const byInterest = useMemo(() => countBy(scoped, (l) => l.interests || [], labels), [scoped, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const byCity = useMemo(() => countBy(scoped, (l) => l.city, labels), [scoped, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const byRep = useMemo(() => {
    const map = new Map();
    scoped.forEach((lead) => {
      const key = lead.assigned_to || t.esUnknown;
      const row = map.get(key) || { label: key, value: 0, handled: 0 };
      row.value += 1;
      if (lead.status === 'טופל') row.handled += 1;
      map.set(key, row);
    });
    return [...map.values()].sort((a, b) => b.value - a.value);
  }, [scoped, t.esUnknown]);

  const formatDate = (iso) => (iso ? new Date(iso).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric' }) : '—');
  const selectedName = selected === ALL ? t.esAllEvents : perEvent.find((ev) => ev.key === selected)?.name || '';

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen" dir={t.dir} style={{ background: 'linear-gradient(180deg, #003D7A 0%, #003D7A 35%, #005ba8 55%, #007bc4 75%, #009FE3 100%)' }}>
      <header className="bg-transparent">
        <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <KnaufLogo />
            <div className="hidden sm:block w-px h-8 bg-white/20" />
            <div>
              <h1 className="font-display font-bold text-lg leading-tight text-white">{t.eventStatsTitle}</h1>
              <p className="text-xs text-white/70">{t.eventStatsSubtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <UserBadge />
            <LangToggle lang={lang} onToggle={toggle} />
            <Link to="/admin">
              <Button variant="outline" size="sm" className="gap-1.5 text-white border-white/30 hover:bg-white/10">
                <ArrowRight className="w-4 h-4" />
                <span className="hidden sm:inline">{t.backToAdmin}</span>
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        {/* השוואה בין כנסים — הטבלה היא התצוגה הראשית, והיא גם בוחרת את הכנס לפילוח */}
        <section className="bg-card border border-border rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-1">
            <Table2 className="w-5 h-5 text-primary" />
            <h2 className="font-display font-semibold text-lg">{t.esCompare}</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-4">{t.esCompareHint}</p>
          {perEvent.length === 0 ? (
            <Empty text={t.esNoData} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="text-muted-foreground border-b border-border">
                    <th className="text-start font-medium py-2 pe-4">{t.esEvent}</th>
                    <th className="text-start font-medium py-2 pe-4">{t.esDate}</th>
                    <th className="text-start font-medium py-2 pe-4">{t.esLeads}</th>
                    <th className="text-start font-medium py-2 pe-4">{t.esQuality}</th>
                    <th className="text-start font-medium py-2 pe-4">{t.esHandled}</th>
                    <th className="text-start font-medium py-2">{t.esCrm}</th>
                  </tr>
                </thead>
                <tbody>
                  {perEvent.map((ev) => (
                    <tr
                      key={ev.key}
                      onClick={() => setSelected(ev.key)}
                      aria-selected={selected === ev.key}
                      className={`border-b border-border/60 last:border-0 cursor-pointer hover:bg-secondary/50 ${selected === ev.key ? 'bg-secondary/70' : ''}`}
                    >
                      <td className="py-2.5 pe-4 font-medium">{ev.name}</td>
                      <td className="py-2.5 pe-4 whitespace-nowrap text-muted-foreground"><span dir="ltr">{formatDate(ev.date)}</span></td>
                      <td className="py-2.5 pe-4 tabular-nums font-semibold">{ev.total}</td>
                      <td className="py-2.5 pe-4 tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          {ev.quality > 0 && <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />}
                          {ev.quality}
                        </span>
                      </td>
                      <td className="py-2.5 pe-4 tabular-nums whitespace-nowrap">{ev.handled} <span className="text-muted-foreground">({pct(ev.handled, ev.total)}%)</span></td>
                      <td className="py-2.5 tabular-nums whitespace-nowrap">{ev.crm} <span className="text-muted-foreground">({pct(ev.crm, ev.total)}%)</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* פילוח של כנס אחד, או של כולם יחד */}
        <section className="bg-card border border-border rounded-2xl p-6 space-y-6">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-primary" />
              <h2 className="font-display font-semibold text-lg">{t.esDetail}: {selectedName}</h2>
            </div>
            <Select value={selected} onValueChange={setSelected}>
              <SelectTrigger className="w-64 h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t.esAllEvents}</SelectItem>
                {perEvent.map((ev) => (
                  <SelectItem key={ev.key} value={ev.key}>{ev.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Tile icon={Users} label={t.esLeads} value={summary.total} />
            <Tile icon={Star} label={t.esQuality} value={summary.quality} sub={`${pct(summary.quality, summary.total)}%`} />
            <Tile icon={CheckCircle2} label={t.esHandled} value={summary.handled} sub={`${pct(summary.handled, summary.total)}%`} />
            <Tile
              icon={Cloud}
              label={t.esCrm}
              value={summary.crm}
              sub={`${pct(summary.crm, summary.total)}%`}
              note={summary.crmWaiting > 0 ? `${summary.crmWaiting} ${t.esCrmWaiting}` : null}
            />
          </div>

          <div className="grid md:grid-cols-2 gap-x-10 gap-y-8">
            <Bars title={t.esByRole} rows={byRole} total={summary.total} empty={t.esNoData} />
            <Bars title={t.esByInterest} rows={byInterest} total={summary.total} empty={t.esNoData} footnote={t.esInterestNote} />
            <Bars
              title={t.esByRep}
              rows={byRep}
              total={summary.total}
              empty={t.esNoData}
              detail={(row) => `${row.handled} ${t.esRepHandled}`}
            />
            <Bars title={t.esByCity} rows={byCity} total={summary.total} empty={t.esNoData} />
          </div>

          <p className="text-xs text-muted-foreground">
            {t.esConsent}: {summary.consent} {t.esOf} {summary.total} ({pct(summary.consent, summary.total)}%)
          </p>
        </section>
      </main>
    </div>
  );
}

function Empty({ text }) {
  return (
    <div className="text-center py-8 text-sm text-muted-foreground border border-dashed border-border rounded-xl">{text}</div>
  );
}

function Tile({ icon: Icon, label, value, sub, note }) {
  return (
    <div className="rounded-2xl border border-border bg-secondary/40 p-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Icon className="w-4 h-4" />
        {label}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="font-display font-bold text-3xl tabular-nums text-foreground">{value}</span>
        {sub && <span className="text-sm text-muted-foreground tabular-nums">{sub}</span>}
      </div>
      {note && <div className="mt-1 text-xs text-amber-700">{note}</div>}
    </div>
  );
}

/**
 * עמודות אופקיות בצבע אחד (גודל, לא זהות): התווית והמספר כתובים ליד כל עמודה,
 * כך שהתרשים קריא גם בלי להסתמך על הצבע. האורך יחסי לערך הגדול ביותר ברשימה.
 */
function Bars({ title, rows, total, empty, detail, footnote }) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <div>
      <h3 className="font-display font-semibold text-base mb-3">{title}</h3>
      {rows.length === 0 || total === 0 ? (
        <Empty text={empty} />
      ) : (
        <ul className="space-y-2.5">
          {rows.map((row) => (
            <li key={row.label} title={`${row.label}: ${row.value} (${pct(row.value, total)}%)`}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-foreground truncate">{row.label}</span>
                <span className="tabular-nums whitespace-nowrap">
                  <span className="font-semibold text-foreground">{row.value}</span>
                  <span className="text-muted-foreground"> · {pct(row.value, total)}%</span>
                  {detail && <span className="text-muted-foreground"> · {detail(row)}</span>}
                </span>
              </div>
              <div className="mt-1 h-2.5 rounded-full bg-secondary" aria-hidden="true">
                <div className="h-2.5 rounded-full bg-primary" style={{ width: `${Math.max(2, (row.value / max) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {footnote && <p className="mt-3 text-xs text-muted-foreground">{footnote}</p>}
    </div>
  );
}
