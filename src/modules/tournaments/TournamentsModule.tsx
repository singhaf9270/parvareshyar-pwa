import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Plus,
  Share2,
  Shuffle,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { db } from '../../core/db/database';
import {
  computeLeagueStandings,
  computeScoringRankings,
  generateKnockoutBracket,
  generateLeagueSchedule,
  updateKnockoutMatchScore,
} from './tournamentEngine';
import {
  exportKnockoutBracketPNG,
  exportStandingsPosterPNG,
  shareOrDownloadImage,
} from '../../core/export/graphicExporter';
import {
  formatJalaliReadable,
  generateId,
  getTodayJalaliString,
  toPersianDigits,
} from '../../core/jalali/jalali';
import { useToast } from '../../core/hooks/useToast';
import { Modal } from '../../shared/components/Modal';
import { JalaliDatePicker } from '../../shared/components/JalaliDatePicker';
import type {
  MatchItem,
  Tournament,
  TournamentCategory,
  TournamentFormat,
  TournamentParticipant,
} from '../../core/types';
import type { ModuleProps } from '../../core/types/module';

const CATEGORY_LABELS: Record<TournamentCategory, string> = {
  sport: 'ورزشی',
  quran: 'قرآن، عترت و نماز',
  cultural: 'فرهنگی و ادبی',
  art: 'هنری',
  scientific: 'علمی و پژوهشی',
};

const FORMAT_LABELS: Record<TournamentFormat, string> = {
  knockout: 'حذفی تک‌مرحله‌ای (جدول درختی)',
  league: 'لیگ / دوره‌ای (جدول امتیازات)',
  scoring: 'امتیازی / داوری فردی (قرآنی، هنری، علمی)',
};

export const TournamentsModule: React.FC<ModuleProps> = ({
  onNavigate,
  incomingPayload,
  clearIncomingPayload,
}) => {
  const { showToast } = useToast();
  const settings = useLiveQuery(() => db.settings.get('default'));
  const tournaments = useLiveQuery(() => db.tournaments.orderBy('createdAt').reverse().toArray()) ?? [];
  const students = useLiveQuery(() => db.students.toArray()) ?? [];
  const classrooms = useLiveQuery(() => db.classrooms.toArray()) ?? [];

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [participantModalOpen, setParticipantModalOpen] = useState(false);
  const [editingMatch, setEditingMatch] = useState<MatchItem | null>(null);

  // Create Tournament form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TournamentCategory>('sport');
  const [format, setFormat] = useState<TournamentFormat>('knockout');
  const [startDate, setStartDate] = useState(getTodayJalaliString());
  const [isTeamBased, setIsTeamBased] = useState(false);
  const [description, setDescription] = useState('');

  // Add Participant state
  const [manualName, setManualName] = useState('');
  const [manualClass, setManualClass] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  // Match score modal state
  const [scoreAInput, setScoreAInput] = useState('0');
  const [scoreBInput, setScoreBInput] = useState('0');
  const [tieWinnerId, setTieWinnerId] = useState<string>('');

  useEffect(() => {
    if (incomingPayload?.action === 'new') {
      setCreateOpen(true);
      clearIncomingPayload();
    }
  }, [incomingPayload, clearIncomingPayload]);

  const activeTournament = useMemo(
    () => tournaments.find((t) => t.id === selectedId) ?? tournaments[0] ?? null,
    [tournaments, selectedId]
  );

  const classMap = useMemo(
    () => new Map(classrooms.map((c) => [c.id, c.name])),
    [classrooms]
  );

  const participantMap = useMemo(() => {
    if (!activeTournament) return new Map<string, TournamentParticipant>();
    return new Map(activeTournament.participants.map((p) => [p.id, p]));
  }, [activeTournament]);

  const leagueStandings = useMemo(() => {
    if (!activeTournament || activeTournament.format !== 'league') return [];
    return computeLeagueStandings(activeTournament.participants, activeTournament.matches);
  }, [activeTournament]);

  const scoringRankings = useMemo(() => {
    if (!activeTournament || activeTournament.format !== 'scoring') return [];
    return computeScoringRankings(activeTournament.participants, activeTournament.scores);
  }, [activeTournament]);

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    const id = generateId('trn');
    const newT: Tournament = {
      id,
      title: title.trim(),
      category,
      format,
      status: 'draft',
      startDate,
      description: description.trim(),
      isTeamBased,
      participants: [],
      matches: [],
      scores: [],
      championId: null,
      createdAt: now,
      updatedAt: now,
    };
    await db.tournaments.put(newT);
    setSelectedId(id);
    setTitle('');
    setDescription('');
    setCreateOpen(false);
    showToast('مسابقه جدید ایجاد شد. اکنون شرکت‌کنندگان را اضافه کنید.');
  };

  const handleDeleteTournament = async (id: string) => {
    if (!window.confirm('آیا از حذف کامل این مسابقه و نتایج آن مطمئن هستید؟')) return;
    await db.tournaments.delete(id);
    if (selectedId === id) setSelectedId(null);
    showToast('مسابقه حذف شد');
  };

  const handleAddParticipants = async () => {
    if (!activeTournament) return;
    const additions: TournamentParticipant[] = [];

    // From selected students
    for (const sid of selectedStudentIds) {
      const st = students.find((s) => s.id === sid);
      if (!st) continue;
      if (activeTournament.participants.some((p) => p.studentId === st.id)) continue;
      additions.push({
        id: generateId('prt'),
        name: st.fullName,
        studentId: st.id,
        classLabel: classMap.get(st.classId) || '',
      });
    }

    // From manual entry (supports multi-line bulk entry!)
    if (manualName.trim()) {
      const lines = manualName
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      for (const line of lines) {
        additions.push({
          id: generateId('prt'),
          name: line,
          classLabel: manualClass.trim() || undefined,
        });
      }
    }

    if (additions.length === 0) return;

    await db.tournaments.update(activeTournament.id, {
      participants: [...activeTournament.participants, ...additions],
      updatedAt: new Date().toISOString(),
    });
    setManualName('');
    setManualClass('');
    setSelectedStudentIds([]);
    setParticipantModalOpen(false);
    showToast(`${toPersianDigits(additions.length)} شرکت‌کننده اضافه شد`);
  };

  const handleRemoveParticipant = async (pid: string) => {
    if (!activeTournament) return;
    await db.tournaments.update(activeTournament.id, {
      participants: activeTournament.participants.filter((p) => p.id !== pid),
      scores: activeTournament.scores.filter((s) => s.participantId !== pid),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleGenerateDraw = async () => {
    if (!activeTournament) return;
    if (activeTournament.participants.length < 2) {
      showToast('برای قرعه‌کشی حداقل ۲ شرکت‌کننده نیاز است.', 'error');
      return;
    }

    if (activeTournament.format === 'knockout') {
      const { matches, orderedParticipants } = generateKnockoutBracket(
        activeTournament.participants,
        true
      );
      await db.tournaments.update(activeTournament.id, {
        participants: orderedParticipants,
        matches,
        status: 'active',
        championId: null,
        updatedAt: new Date().toISOString(),
      });
      showToast('قرعه‌کشی تصادفی انجام شد و جدول حذفی آماده است!');
    } else if (activeTournament.format === 'league') {
      const matches = generateLeagueSchedule(activeTournament.participants, true);
      await db.tournaments.update(activeTournament.id, {
        matches,
        status: 'active',
        championId: null,
        updatedAt: new Date().toISOString(),
      });
      showToast(`برنامه ${toPersianDigits(matches.length)} بازی لیگ با موفقیت تولید شد!`);
    }
  };

  const openMatchEditor = (match: MatchItem) => {
    if (!match.participantAId || !match.participantBId) return;
    setEditingMatch(match);
    setScoreAInput(match.scoreA !== null ? String(match.scoreA) : '0');
    setScoreBInput(match.scoreB !== null ? String(match.scoreB) : '0');
    setTieWinnerId(match.winnerId ?? '');
  };

  const saveMatchResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTournament || !editingMatch) return;
    const sA = Number(scoreAInput);
    const sB = Number(scoreBInput);
    if (Number.isNaN(sA) || Number.isNaN(sB)) return;

    if (activeTournament.format === 'knockout') {
      if (sA === sB && !tieWinnerId) {
        showToast('در مسابقات حذفی هنگام تساوی، برنده (مثلاً ضربات پنالتی/امتیاز طلایی) را انتخاب کنید.', 'error');
        return;
      }
      const { matches, championId } = updateKnockoutMatchScore(
        activeTournament.matches,
        editingMatch.id,
        sA,
        sB,
        tieWinnerId
      );
      await db.tournaments.update(activeTournament.id, {
        matches,
        championId,
        status: championId ? 'completed' : 'active',
        updatedAt: new Date().toISOString(),
      });
    } else {
      const updated = activeTournament.matches.map((m) =>
        m.id === editingMatch.id
          ? {
              ...m,
              scoreA: sA,
              scoreB: sB,
              winnerId: sA > sB ? m.participantAId : sB > sA ? m.participantBId : null,
            }
          : m
      );
      const allPlayed = updated.every((m) => m.scoreA !== null && m.scoreB !== null);
      const standings = computeLeagueStandings(activeTournament.participants, updated);
      await db.tournaments.update(activeTournament.id, {
        matches: updated,
        status: allPlayed ? 'completed' : 'active',
        championId: allPlayed ? standings[0]?.participantId ?? null : null,
        updatedAt: new Date().toISOString(),
      });
    }

    setEditingMatch(null);
    showToast('نتیجه بازی ثبت و جدول به‌روزرسانی شد');
  };

  const updateIndividualScore = async (participantId: string, scoreValue: number, note?: string) => {
    if (!activeTournament) return;
    const others = activeTournament.scores.filter((s) => s.participantId !== participantId);
    const existing = activeTournament.scores.find((s) => s.participantId === participantId);
    const updatedScores = [
      ...others,
      {
        participantId,
        score: scoreValue,
        judgeNote: note !== undefined ? note : existing?.judgeNote ?? '',
      },
    ];
    const ranked = computeScoringRankings(activeTournament.participants, updatedScores);
    await db.tournaments.update(activeTournament.id, {
      scores: updatedScores,
      status: 'active',
      championId: ranked[0]?.score > 0 ? ranked[0].participant.id : null,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleExportPoster = async () => {
    if (!activeTournament) return;
    const schoolName = settings?.schoolName || 'معاونت پرورشی مدرسه';
    try {
      let blob: Blob;
      if (activeTournament.format === 'knockout') {
        if (activeTournament.matches.length === 0) {
          showToast('ابتدا قرعه‌کشی جدول حذفی را انجام دهید.', 'error');
          return;
        }
        blob = await exportKnockoutBracketPNG(activeTournament, schoolName);
      } else if (activeTournament.format === 'league') {
        const rows = leagueStandings.map((r, idx) => ({
          rank: idx + 1,
          name: r.name,
          sub: r.classLabel,
          primaryStat: `${toPersianDigits(r.points)} امتیاز`,
          secondaryStat: `${toPersianDigits(r.played)} بازی | تفاضل ${toPersianDigits(r.goalDiff)}`,
        }));
        blob = await exportStandingsPosterPNG(
          activeTournament,
          rows,
          `جدول رسمی رده‌بندی لیگ • ${CATEGORY_LABELS[activeTournament.category]}`,
          schoolName
        );
      } else {
        const rows = scoringRankings.map((r) => ({
          rank: r.rank,
          name: r.participant.name,
          sub: r.participant.classLabel,
          primaryStat: `نمره ${toPersianDigits(r.score)}`,
          secondaryStat: r.judgeNote || undefined,
        }));
        blob = await exportStandingsPosterPNG(
          activeTournament,
          rows,
          `نتایج و برگزیدگان • ${CATEGORY_LABELS[activeTournament.category]}`,
          schoolName
        );
      }

      const safeTitle = activeTournament.title.replace(/\s+/g, '-');
      const result = await shareOrDownloadImage(
        blob,
        `poster-${safeTitle}.png`,
        activeTournament.title
      );
      showToast(
        result === 'shared'
          ? 'پوستر با موفقیت به اشتراک گذاشته شد'
          : 'پوستر باکیفیت (PNG) با موفقیت دانلود شد'
      );
    } catch {
      showToast('خطا در تولید پوستر گرافیکی', 'error');
    }
  };

  const knockoutRounds = useMemo(() => {
    if (!activeTournament || activeTournament.format !== 'knockout') return [];
    const roundNums = Array.from(new Set(activeTournament.matches.map((m) => m.round))).sort(
      (a, b) => a - b
    );
    return roundNums.map((r) => ({
      round: r,
      matches: activeTournament.matches
        .filter((m) => m.round === r)
        .sort((a, b) => a.matchIndex - b.matchIndex),
    }));
  }, [activeTournament]);

  return (
    <div className="space-y-5">
      {/* Header & Tournament Switcher */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {tournaments.map((t) => (
            <button
              key={t.id}
              onClick={() => setSelectedId(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                activeTournament?.id === t.id
                  ? 'bg-brand-700 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>{t.title}</span>
            </button>
          ))}
        </div>
        <button onClick={() => setCreateOpen(true)} className="btn-primary text-xs">
          <Plus className="w-4 h-4" />
          ایجاد مسابقه جدید
        </button>
      </div>

      {!activeTournament ? (
        <div className="glass-card p-12 text-center space-y-3">
          <Trophy className="w-12 h-12 mx-auto text-amber-400" />
          <h3 className="font-bold text-lg">هنوز مسابقه‌ای تعریف نشده است</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            مسابقات ورزشی (حذفی یا لیگ)، قرآنی، هنری یا علمی مدرسه را ایجاد کنید، قرعه‌کشی انجام دهید و پوستر حرفه‌ای جدول را در کانال مدرسه منتشر کنید.
          </p>
          <button onClick={() => setCreateOpen(true)} className="btn-primary">
            ساخت اولین مسابقه
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Active Tournament Info & Actions */}
          <div className="glass-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-brand-100 text-brand-800 dark:bg-brand-950/70 dark:text-brand-300">
                  {CATEGORY_LABELS[activeTournament.category]}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {FORMAT_LABELS[activeTournament.format]}
                </span>
                <span className="text-xs text-slate-500">
                  شروع: {formatJalaliReadable(activeTournament.startDate)}
                </span>
              </div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                {activeTournament.title}
              </h2>
              {activeTournament.description && (
                <p className="text-xs text-slate-500 mt-1">{activeTournament.description}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setParticipantModalOpen(true)}
                className="btn-secondary text-xs"
              >
                <Users className="w-4 h-4" />
                شرکت‌کنندگان ({toPersianDigits(activeTournament.participants.length)})
              </button>

              {activeTournament.format !== 'scoring' && (
                <button onClick={handleGenerateDraw} className="btn-secondary text-xs">
                  <Shuffle className="w-4 h-4 text-brand-600" />
                  قرعه‌کشی و ساخت جدول
                </button>
              )}

              <button onClick={handleExportPoster} className="btn-primary text-xs">
                <ImageIcon className="w-4 h-4" />
                پوستر گرافیکی PNG
              </button>

              <button
                onClick={() => handleDeleteTournament(activeTournament.id)}
                className="btn-danger !p-2.5"
                title="حذف مسابقه"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Champion Banner */}
          {activeTournament.championId && participantMap.get(activeTournament.championId) && (
            <div className="p-4 rounded-2xl bg-gradient-to-l from-amber-50 to-amber-100/70 dark:from-amber-950/50 dark:to-amber-900/30 border border-amber-300 dark:border-amber-700 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-sm">
                  <Trophy className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-amber-800 dark:text-amber-300">
                    قهرمان / نفر اول مسابقه
                  </div>
                  <div className="text-lg font-black text-slate-900 dark:text-white">
                    {participantMap.get(activeTournament.championId)?.name}
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  const champ = participantMap.get(activeTournament.championId!);
                  if (!champ) return;
                  onNavigate({
                    moduleId: 'awards',
                    action: 'certificate',
                    prefill: {
                      recipientName: champ.name,
                      studentId: champ.studentId,
                      classLabel: champ.classLabel,
                      title: activeTournament.title,
                      rankLabel: 'مقام اول',
                      category: activeTournament.category === 'quran' ? 'quran' : 'sport',
                    },
                  });
                }}
                className="btn-primary text-xs"
              >
                <Award className="w-4 h-4" />
                صدور لوح تقدیر قهرمان
              </button>
            </div>
          )}

          {/* Participants Chips */}
          <div className="glass-card p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm">
                فهرست شرکت‌کنندگان / تیم‌ها ({toPersianDigits(activeTournament.participants.length)})
              </h3>
              <button
                onClick={() => setParticipantModalOpen(true)}
                className="text-xs font-bold text-brand-700 dark:text-brand-400 hover:underline"
              >
                + افزودن شرکت‌کننده
              </button>
            </div>
            {activeTournament.participants.length === 0 ? (
              <p className="text-xs text-slate-400">
                هنوز شرکت‌کننده‌ای اضافه نشده است. از لیست دانش‌آموزان مدرسه یا به‌صورت دستی تیم/نفر اضافه کنید.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {activeTournament.participants.map((p, idx) => (
                  <div
                    key={p.id}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                  >
                    <span className="text-slate-400">{toPersianDigits(idx + 1)}.</span>
                    <span>{p.name}</span>
                    {p.classLabel && (
                      <span className="text-[10px] text-slate-500">({p.classLabel})</span>
                    )}
                    <button
                      onClick={() => handleRemoveParticipant(p.id)}
                      className="text-slate-400 hover:text-rose-500"
                      title="حذف"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* FORMAT 1: KNOCKOUT BRACKET VIEW */}
          {activeTournament.format === 'knockout' && (
            <div className="glass-card p-5 overflow-x-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-sm">جدول حذفی مسابقات (برای ثبت نتیجه روی هر بازی کلیک کنید)</h3>
              </div>

              {knockoutRounds.length === 0 ? (
                <div className="text-center py-10 text-sm text-slate-400">
                  پس از افزودن شرکت‌کنندگان، دکمه «قرعه‌کشی و ساخت جدول» را بزنید.
                </div>
              ) : (
                <div className="flex gap-6 min-w-max pb-2">
                  {knockoutRounds.map((col, idx) => {
                    const remaining = knockoutRounds.length - 1 - idx;
                    const roundLabel =
                      remaining === 0
                        ? 'فینال'
                        : remaining === 1
                          ? 'نیمه‌نهایی'
                          : remaining === 2
                            ? 'یک‌چهارم نهایی'
                            : `دور ${toPersianDigits(col.round)}`;
                    return (
                      <div key={col.round} className="w-60 flex flex-col gap-3">
                        <div className="text-center py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold text-brand-700 dark:text-brand-300">
                          {roundLabel}
                        </div>
                        <div className="flex-1 flex flex-col justify-around gap-4">
                          {col.matches.map((m) => {
                            const pA = m.participantAId ? participantMap.get(m.participantAId) : null;
                            const pB = m.participantBId ? participantMap.get(m.participantBId) : null;
                            const playable = Boolean(pA && pB);
                            return (
                              <div
                                key={m.id}
                                onClick={() => playable && openMatchEditor(m)}
                                className={`rounded-2xl border overflow-hidden transition-all ${
                                  playable
                                    ? 'cursor-pointer hover:border-brand-500 hover:shadow-md'
                                    : 'opacity-80'
                                } ${
                                  m.winnerId
                                    ? 'border-brand-400 dark:border-brand-700 bg-white dark:bg-slate-900'
                                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900'
                                }`}
                              >
                                <div
                                  className={`px-3 py-2.5 flex items-center justify-between text-xs border-b border-slate-100 dark:border-slate-800 ${
                                    m.winnerId && m.winnerId === m.participantAId
                                      ? 'bg-brand-50 dark:bg-brand-950/60 font-bold text-brand-800 dark:text-brand-200'
                                      : ''
                                  }`}
                                >
                                  <span className="truncate">{pA?.name ?? (m.isBye ? 'استراحت' : 'در انتظار...')}</span>
                                  <span className="font-black text-sm">
                                    {m.scoreA !== null ? toPersianDigits(m.scoreA) : '-'}
                                  </span>
                                </div>
                                <div
                                  className={`px-3 py-2.5 flex items-center justify-between text-xs ${
                                    m.winnerId && m.winnerId === m.participantBId
                                      ? 'bg-brand-50 dark:bg-brand-950/60 font-bold text-brand-800 dark:text-brand-200'
                                      : ''
                                  }`}
                                >
                                  <span className="truncate">{pB?.name ?? (m.isBye ? 'استراحت (صعود)' : 'در انتظار...')}</span>
                                  <span className="font-black text-sm">
                                    {m.scoreB !== null ? toPersianDigits(m.scoreB) : '-'}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* FORMAT 2: LEAGUE STANDINGS + FIXTURES */}
          {activeTournament.format === 'league' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 glass-card p-5 overflow-x-auto">
                <h3 className="font-bold text-sm mb-3">جدول رده‌بندی لیگ</h3>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                      <th className="py-2 text-right">#</th>
                      <th className="py-2 text-right">تیم / شرکت‌کننده</th>
                      <th className="py-2 text-center">بازی</th>
                      <th className="py-2 text-center">برد</th>
                      <th className="py-2 text-center">مساوی</th>
                      <th className="py-2 text-center">باخت</th>
                      <th className="py-2 text-center">تفاضل</th>
                      <th className="py-2 text-center font-black text-brand-700">امتیاز</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leagueStandings.map((row, idx) => (
                      <tr
                        key={row.participantId}
                        className="border-b border-slate-100 dark:border-slate-800 last:border-0"
                      >
                        <td className="py-2.5 font-bold">{toPersianDigits(idx + 1)}</td>
                        <td className="py-2.5 font-bold">{row.name}</td>
                        <td className="py-2.5 text-center">{toPersianDigits(row.played)}</td>
                        <td className="py-2.5 text-center text-emerald-600">{toPersianDigits(row.won)}</td>
                        <td className="py-2.5 text-center">{toPersianDigits(row.drawn)}</td>
                        <td className="py-2.5 text-center text-rose-500">{toPersianDigits(row.lost)}</td>
                        <td className="py-2.5 text-center">{toPersianDigits(row.goalDiff)}</td>
                        <td className="py-2.5 text-center font-black text-brand-700 dark:text-brand-400">
                          {toPersianDigits(row.points)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="lg:col-span-5 glass-card p-5 space-y-3">
                <h3 className="font-bold text-sm">برنامه بازی‌ها (کلیک برای ثبت نتیجه)</h3>
                {activeTournament.matches.length === 0 ? (
                  <p className="text-xs text-slate-400">دکمه قرعه‌کشی و ساخت جدول را بزنید.</p>
                ) : (
                  <div className="space-y-2 max-h-[420px] overflow-y-auto pl-1">
                    {activeTournament.matches.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => openMatchEditor(m)}
                        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-brand-50 dark:hover:bg-brand-950/40 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-xs transition-all"
                      >
                        <span className="text-[10px] text-slate-400">هفته {toPersianDigits(m.round)}</span>
                        <span className="font-bold">
                          {participantMap.get(m.participantAId || '')?.name}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 font-black">
                          {m.scoreA !== null ? toPersianDigits(m.scoreA) : '-'} :{' '}
                          {m.scoreB !== null ? toPersianDigits(m.scoreB) : '-'}
                        </span>
                        <span className="font-bold">
                          {participantMap.get(m.participantBId || '')?.name}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* FORMAT 3: INDIVIDUAL / CULTURAL / QURANIC SCORING */}
          {activeTournament.format === 'scoring' && (
            <div className="glass-card p-5">
              <h3 className="font-bold text-sm mb-3">
                ثبت امتیاز داوران و رتبه‌بندی خودکار (قرآنی، هنری، فرهنگی و علمی)
              </h3>
              {scoringRankings.length === 0 ? (
                <p className="text-xs text-slate-400">ابتدا شرکت‌کنندگان را اضافه کنید.</p>
              ) : (
                <div className="space-y-2.5">
                  {scoringRankings.map((item) => (
                    <div
                      key={item.participant.id}
                      className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm ${
                            item.rank === 1
                              ? 'bg-amber-400 text-slate-950'
                              : item.rank === 2
                                ? 'bg-slate-300 text-slate-900'
                                : item.rank === 3
                                  ? 'bg-orange-300 text-slate-900'
                                  : 'bg-white dark:bg-slate-900 text-slate-500'
                          }`}
                        >
                          {toPersianDigits(item.rank)}
                        </div>
                        <div>
                          <div className="font-bold text-sm">{item.participant.name}</div>
                          {item.participant.classLabel && (
                            <div className="text-[11px] text-slate-500">{item.participant.classLabel}</div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          defaultValue={item.judgeNote}
                          onBlur={(e) =>
                            updateIndividualScore(item.participant.id, item.score, e.target.value)
                          }
                          placeholder="توضیح داور (مثلاً رشته قرائت)"
                          className="input-field !w-44 !py-1.5 text-xs"
                        />
                        <input
                          type="number"
                          step="0.5"
                          defaultValue={item.score}
                          onBlur={(e) =>
                            updateIndividualScore(item.participant.id, Number(e.target.value) || 0)
                          }
                          className="input-field !w-24 !py-1.5 text-center font-black text-brand-700"
                          aria-label="امتیاز"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Create Tournament Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="ایجاد مسابقه یا تورنمنت جدید"
      >
        <form onSubmit={handleCreateTournament} className="space-y-4">
          <div>
            <label className="label-text">عنوان مسابقه *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field"
              placeholder="مثلاً: جام فوتسال دهه فجر یا مسابقات قرائت قرآن"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label-text">حوزه مسابقه</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TournamentCategory)}
                className="input-field"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">روش برگزاری</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as TournamentFormat)}
                className="input-field"
              >
                {Object.entries(FORMAT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <JalaliDatePicker label="تاریخ شروع" value={startDate} onChange={setStartDate} required />

          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={isTeamBased}
              onChange={(e) => setIsTeamBased(e.target.checked)}
              className="rounded text-brand-600"
            />
            مسابقه به‌صورت تیمی / کلاسی برگزار می‌شود
          </label>

          <div>
            <label className="label-text">قوانین و توضیحات</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">
              انصراف
            </button>
            <button type="submit" className="btn-primary">
              ایجاد مسابقه
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Participants Modal */}
      <Modal
        open={participantModalOpen}
        onClose={() => setParticipantModalOpen(false)}
        title="افزودن شرکت‌کنندگان یا تیم‌ها"
        subtitle="انتخاب مستقیم از بانک دانش‌آموزان مدرسه یا ورود دستی تیم‌ها"
      >
        <div className="space-y-4">
          {students.length > 0 && (
            <div>
              <label className="label-text">انتخاب از دانش‌آموزان ثبت‌شده مدرسه</label>
              <div className="max-h-44 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-2 space-y-1">
                {students.map((st) => {
                  const checked = selectedStudentIds.includes(st.id);
                  return (
                    <label
                      key={st.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer text-xs"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedStudentIds((prev) => [...prev, st.id]);
                            else setSelectedStudentIds((prev) => prev.filter((id) => id !== st.id));
                          }}
                          className="rounded text-brand-600"
                        />
                        <span className="font-semibold">{st.fullName}</span>
                      </span>
                      <span className="text-slate-400">{classMap.get(st.classId)}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="label-text">
              افزودن دستی نام تیم یا شرکت‌کننده (هر خط یک نام)
            </label>
            <textarea
              rows={3}
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              className="input-field"
              placeholder={'تیم کلاس هفتم ۱\nتیم کلاس هشتم ۱\nتیم کلاس نهم ۱'}
            />
          </div>

          <div>
            <label className="label-text">برچسب کلاس / گروه (اختیاری)</label>
            <input
              value={manualClass}
              onChange={(e) => setManualClass(e.target.value)}
              className="input-field"
              placeholder="مثلاً: پایه نهم"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setParticipantModalOpen(false)}
              className="btn-secondary"
            >
              انصراف
            </button>
            <button type="button" onClick={handleAddParticipants} className="btn-primary">
              ثبت شرکت‌کنندگان
            </button>
          </div>
        </div>
      </Modal>

      {/* Match Score Editor Modal */}
      <Modal
        open={Boolean(editingMatch)}
        onClose={() => setEditingMatch(null)}
        title="ثبت نتیجه مسابقه"
      >
        {editingMatch && (
          <form onSubmit={saveMatchResult} className="space-y-4">
            <div className="grid grid-cols-2 gap-4 items-center text-center">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800">
                <div className="font-bold text-sm mb-2">
                  {participantMap.get(editingMatch.participantAId || '')?.name}
                </div>
                <input
                  type="number"
                  min={0}
                  value={scoreAInput}
                  onChange={(e) => setScoreAInput(e.target.value)}
                  className="input-field text-center text-xl font-black"
                />
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800">
                <div className="font-bold text-sm mb-2">
                  {participantMap.get(editingMatch.participantBId || '')?.name}
                </div>
                <input
                  type="number"
                  min={0}
                  value={scoreBInput}
                  onChange={(e) => setScoreBInput(e.target.value)}
                  className="input-field text-center text-xl font-black"
                />
              </div>
            </div>

            {activeTournament?.format === 'knockout' &&
              Number(scoreAInput) === Number(scoreBInput) && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                  <label className="label-text text-amber-900 dark:text-amber-200">
                    در صورت تساوی در جدول حذفی، برنده (پنالتی / امتیاز طلایی) را مشخص کنید:
                  </label>
                  <select
                    value={tieWinnerId}
                    onChange={(e) => setTieWinnerId(e.target.value)}
                    className="input-field"
                  >
                    <option value="">-- انتخاب برنده --</option>
                    {editingMatch.participantAId && (
                      <option value={editingMatch.participantAId}>
                        {participantMap.get(editingMatch.participantAId)?.name}
                      </option>
                    )}
                    {editingMatch.participantBId && (
                      <option value={editingMatch.participantBId}>
                        {participantMap.get(editingMatch.participantBId)?.name}
                      </option>
                    )}
                  </select>
                </div>
              )}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingMatch(null)} className="btn-secondary">
                انصراف
              </button>
              <button type="submit" className="btn-primary">
                <CheckCircle2 className="w-4 h-4" />
                ثبت نتیجه و صعود
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
