import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  CheckCircle2,
  GitBranch,
  Image as ImageIcon,
  Layers,
  Plus,
  Pencil,
  Shuffle,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { db } from '../../core/db/database';
import {
  computeLeagueStandings,
  computeScoringRankings,
  computeSwissStandings,
  generateDoubleEliminationBracket,
  generateGroupStage,
  generateKnockoutBracket,
  generateKnockoutFromGroups,
  generateLeagueSchedule,
  generateNextSwissRound,
  updateDoubleEliminationMatchScore,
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
  knockout: 'تک‌حذفی (جدول درختی + رده‌بندی)',
  double_elimination: 'دوحذفی (جدول برندگان و بازندگان)',
  league: 'لیگ دوره‌ای (تک یا رفت‌وبرگشت)',
  group_knockout: 'گروهی + حذفی (جام‌جهانی / فوتسال)',
  swiss: 'سیستم سوئیسی (شطرنج / بدون حذف)',
  scoring: 'امتیازی / داوری فردی (قرآنی، هنری، علمی)',
};

const FORMAT_SHORT: Record<TournamentFormat, string> = {
  knockout: 'تک‌حذفی',
  double_elimination: 'دوحذفی',
  league: 'لیگ',
  group_knockout: 'گروهی+حذفی',
  swiss: 'سوئیسی',
  scoring: 'امتیازی',
};

export const TournamentsModule: React.FC<ModuleProps> = ({
  onNavigate,
  incomingPayload,
  clearIncomingPayload,
}) => {
  const { showToast } = useToast();
  const settings = useLiveQuery(() => db.settings.get('default'));
  const tournaments =
    useLiveQuery(() => db.tournaments.orderBy('createdAt').reverse().toArray()) ?? [];
  const students = useLiveQuery(() => db.students.toArray()) ?? [];
  const classrooms = useLiveQuery(() => db.classrooms.toArray()) ?? [];

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [participantModalOpen, setParticipantModalOpen] = useState(false);
  const [editingMatch, setEditingMatch] = useState<MatchItem | null>(null);
  const [editingTournament, setEditingTournament] = useState(false);
  const [editTournamentTitle, setEditTournamentTitle] = useState('');
  const [editTournamentCategory, setEditTournamentCategory] = useState<TournamentCategory>('sport');
  const [editTournamentFormat, setEditTournamentFormat] = useState<TournamentFormat>('knockout');
  const [editTournamentDate, setEditTournamentDate] = useState(getTodayJalaliString());
  const [editTournamentDescription, setEditTournamentDescription] = useState('');
  const [editTournamentTeamBased, setEditTournamentTeamBased] = useState(false);
  const [editDoubleRoundRobin, setEditDoubleRoundRobin] = useState(false);
  const [editIncludeThirdPlace, setEditIncludeThirdPlace] = useState(true);
  const [editGroupCount, setEditGroupCount] = useState(2);
  const [editSwissRounds, setEditSwissRounds] = useState(4);
  const [editingParticipant, setEditingParticipant] = useState<TournamentParticipant | null>(null);
  const [participantNameInput, setParticipantNameInput] = useState('');
  const [participantClassInput, setParticipantClassInput] = useState('');
  const [participantMembersList, setParticipantMembersList] = useState<string[]>([]);
  const [participantMemberDraft, setParticipantMemberDraft] = useState('');
  const [matchParticipantAInput, setMatchParticipantAInput] = useState('');
  const [matchParticipantBInput, setMatchParticipantBInput] = useState('');
  const [groupViewTab, setGroupViewTab] = useState<'groups' | 'knockout'>('groups');

  // Create Tournament form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TournamentCategory>('sport');
  const [format, setFormat] = useState<TournamentFormat>('knockout');
  const [startDate, setStartDate] = useState(getTodayJalaliString());
  const [isTeamBased, setIsTeamBased] = useState(false);
  const [doubleRoundRobin, setDoubleRoundRobin] = useState(false);
  const [includeThirdPlace, setIncludeThirdPlace] = useState(true);
  const [groupCount, setGroupCount] = useState(2);
  const [totalSwissRounds, setTotalSwissRounds] = useState(4);
  const [description, setDescription] = useState('');

  // Add Participant state
  const [manualName, setManualName] = useState('');
  const [manualClass, setManualClass] = useState('');
  const [teamNameInput, setTeamNameInput] = useState('');
  const [teamMembers, setTeamMembers] = useState<string[]>([]);
  const [teamMemberDraft, setTeamMemberDraft] = useState('');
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

  const classMap = useMemo(() => new Map(classrooms.map((c) => [c.id, c.name])), [classrooms]);

  const participantMap = useMemo(() => {
    if (!activeTournament) return new Map<string, TournamentParticipant>();
    return new Map(activeTournament.participants.map((p) => [p.id, p]));
  }, [activeTournament]);

  const leagueStandings = useMemo(() => {
    if (!activeTournament || activeTournament.format !== 'league') return [];
    return computeLeagueStandings(activeTournament.participants, activeTournament.matches);
  }, [activeTournament]);

  const swissStandings = useMemo(() => {
    if (!activeTournament || activeTournament.format !== 'swiss') return [];
    return computeSwissStandings(activeTournament.participants, activeTournament.matches);
  }, [activeTournament]);

  const scoringRankings = useMemo(() => {
    if (!activeTournament || activeTournament.format !== 'scoring') return [];
    return computeScoringRankings(activeTournament.participants, activeTournament.scores);
  }, [activeTournament]);

  const groupStandingsList = useMemo(() => {
    if (!activeTournament || activeTournament.format !== 'group_knockout' || !activeTournament.groups)
      return [];
    return activeTournament.groups.map((g) => {
      const gParts = g.participantIds
        .map((id) => participantMap.get(id))
        .filter((p): p is TournamentParticipant => Boolean(p));
      const gMatches = activeTournament.matches.filter(
        (m) => m.stage === 'group' && m.groupName === g.name
      );
      return {
        group: g,
        standings: computeLeagueStandings(gParts, gMatches),
        matches: gMatches,
      };
    });
  }, [activeTournament, participantMap]);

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
      doubleRoundRobin: format === 'league' ? doubleRoundRobin : false,
      includeThirdPlace: format === 'knockout' ? includeThirdPlace : false,
      groupCount: format === 'group_knockout' ? groupCount : undefined,
      totalSwissRounds: format === 'swiss' ? totalSwissRounds : undefined,
      currentSwissRound: format === 'swiss' ? 0 : undefined,
      groups: [],
      participants: [],
      matches: [],
      scores: [],
      championId: null,
      runnerUpId: null,
      thirdPlaceId: null,
      createdAt: now,
      updatedAt: now,
    };
    await db.tournaments.put(newT);
    setSelectedId(id);
    setTitle('');
    setDescription('');
    setCreateOpen(false);
    showToast(`مسابقه «${title.trim()}» ایجاد شد. اکنون شرکت‌کنندگان را اضافه کنید.`);
  };

  const openTournamentEditor = (tournament: Tournament) => {
    setEditTournamentTitle(tournament.title);
    setEditTournamentCategory(tournament.category);
    setEditTournamentFormat(tournament.format);
    setEditTournamentDate(tournament.startDate);
    setEditTournamentDescription(tournament.description || '');
    setEditTournamentTeamBased(Boolean(tournament.isTeamBased));
    setEditDoubleRoundRobin(Boolean(tournament.doubleRoundRobin));
    setEditIncludeThirdPlace(tournament.includeThirdPlace !== false);
    setEditGroupCount(tournament.groupCount || 2);
    setEditSwissRounds(tournament.totalSwissRounds || 4);
    setEditingTournament(true);
  };

  const saveTournamentDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTournament || !editTournamentTitle.trim()) return;
    const formatChanged = editTournamentFormat !== activeTournament.format;
    const resetSchedule = formatChanged && activeTournament.matches.length > 0;
    if (resetSchedule && !window.confirm('با تغییر روش برگزاری، جدول و نتایج فعلی قابل استفاده نخواهند بود و پاک می‌شوند. شرکت‌کنندگان حفظ می‌شوند. ادامه می‌دهید؟')) return;
    await db.tournaments.update(activeTournament.id, {
      title: editTournamentTitle.trim(),
      category: editTournamentCategory,
      format: editTournamentFormat,
      startDate: editTournamentDate,
      description: editTournamentDescription.trim(),
      isTeamBased: editTournamentTeamBased,
      doubleRoundRobin: editTournamentFormat === 'league' ? editDoubleRoundRobin : false,
      includeThirdPlace: editTournamentFormat === 'knockout' ? editIncludeThirdPlace : false,
      groupCount: editTournamentFormat === 'group_knockout' ? editGroupCount : undefined,
      totalSwissRounds: editTournamentFormat === 'swiss' ? editSwissRounds : undefined,
      ...(resetSchedule ? { matches: [], groups: [], scores: [], currentSwissRound: editTournamentFormat === 'swiss' ? 0 : undefined, championId: null, runnerUpId: null, thirdPlaceId: null, status: 'draft' as const } : {}),
      updatedAt: new Date().toISOString(),
    });
    setEditingTournament(false);
    showToast(resetSchedule ? 'مشخصات مسابقه ذخیره شد؛ جدول قبلی برای روش جدید پاک شد.' : 'مشخصات مسابقه با موفقیت ویرایش شد.');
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

    if (teamNameInput.trim()) {
      additions.push({
        id: generateId('prt'),
        name: teamNameInput.trim(),
        classLabel: manualClass.trim() || undefined,
        members: teamMembers.length ? teamMembers : undefined,
      });
    }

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
    setTeamNameInput('');
    setTeamMembers([]);
    setTeamMemberDraft('');
    setSelectedStudentIds([]);
    setParticipantModalOpen(false);
    showToast(`${toPersianDigits(additions.length)} شرکت‌کننده اضافه شد`);
  };

  const openParticipantEditor = (participant: TournamentParticipant) => {
    setEditingParticipant(participant);
    setParticipantNameInput(participant.name);
    setParticipantClassInput(participant.classLabel || '');
    setParticipantMembersList(participant.members || []);
    setParticipantMemberDraft('');
  };

  const saveParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTournament || !editingParticipant || !participantNameInput.trim()) return;
    await db.tournaments.update(activeTournament.id, {
      participants: activeTournament.participants.map((p) =>
        p.id === editingParticipant.id
          ? {
              ...p,
              name: participantNameInput.trim(),
              classLabel: participantClassInput.trim() || undefined,
              members: participantMembersList,
            }
          : p
      ),
      updatedAt: new Date().toISOString(),
    });
    setEditingParticipant(null);
    showToast('نام و مشخصات شرکت‌کننده اصلاح شد');
  };

  const handleRemoveParticipant = async (pid: string) => {
    if (!activeTournament) return;
    const isInSchedule = activeTournament.matches.some((m) => m.participantAId === pid || m.participantBId === pid);
    if (!window.confirm(isInSchedule
      ? 'این شرکت‌کننده در جدول مسابقات حضور دارد. با حذف او، جدول و نتایج بازی‌ها پاک می‌شود؛ سایر شرکت‌کنندگان باقی می‌مانند. ادامه می‌دهید؟'
      : 'این شرکت‌کننده از مسابقه حذف شود؟')) return;
    await db.tournaments.update(activeTournament.id, {
      participants: activeTournament.participants.filter((p) => p.id !== pid),
      scores: activeTournament.scores.filter((score) => score.participantId !== pid),
      ...(isInSchedule ? { matches: [], groups: [], championId: null, runnerUpId: null, thirdPlaceId: null, status: 'draft' as const } : {
        groups: (activeTournament.groups || []).map((group) => ({ ...group, participantIds: group.participantIds.filter((id) => id !== pid) })),
        championId: activeTournament.championId === pid ? null : activeTournament.championId,
        runnerUpId: activeTournament.runnerUpId === pid ? null : activeTournament.runnerUpId,
        thirdPlaceId: activeTournament.thirdPlaceId === pid ? null : activeTournament.thirdPlaceId,
      }),
      updatedAt: new Date().toISOString(),
    });
    showToast(isInSchedule ? 'شرکت‌کننده حذف شد و جدول برای جلوگیری از نتایج ناقص پاک شد.' : 'شرکت‌کننده حذف شد.');
  };

  const handleGenerateDraw = async () => {
    if (!activeTournament) return;
    const count = activeTournament.participants.length;
    const now = new Date().toISOString();

    if (activeTournament.format === 'knockout') {
      if (count < 2) {
        showToast('برای تک‌حذفی حداقل ۲ شرکت‌کننده نیاز است.', 'error');
        return;
      }
      const { matches, orderedParticipants } = generateKnockoutBracket(
        activeTournament.participants,
        true,
        activeTournament.includeThirdPlace !== false
      );
      await db.tournaments.update(activeTournament.id, {
        participants: orderedParticipants,
        matches,
        status: 'active',
        championId: null,
        runnerUpId: null,
        thirdPlaceId: null,
        updatedAt: now,
      });
      showToast('قرعه‌کشی تک‌حذفی انجام شد و جدول درختی آماده است!');
    } else if (activeTournament.format === 'double_elimination') {
      if (count < 3) {
        showToast('برای مسابقات دوحذفی حداقل ۳ شرکت‌کننده نیاز است.', 'error');
        return;
      }
      const { matches, orderedParticipants } = generateDoubleEliminationBracket(
        activeTournament.participants,
        true
      );
      await db.tournaments.update(activeTournament.id, {
        participants: orderedParticipants,
        matches,
        status: 'active',
        championId: null,
        runnerUpId: null,
        thirdPlaceId: null,
        updatedAt: now,
      });
      showToast('جدول دوحذفی (برندگان + بازندگان + فینال بزرگ) با موفقیت تولید شد!');
    } else if (activeTournament.format === 'league') {
      if (count < 2) {
        showToast('برای لیگ حداقل ۲ شرکت‌کننده نیاز است.', 'error');
        return;
      }
      const matches = generateLeagueSchedule(
        activeTournament.participants,
        true,
        Boolean(activeTournament.doubleRoundRobin)
      );
      await db.tournaments.update(activeTournament.id, {
        matches,
        status: 'active',
        championId: null,
        runnerUpId: null,
        thirdPlaceId: null,
        updatedAt: now,
      });
      showToast(
        `برنامه ${toPersianDigits(matches.length)} بازی لیگ ${activeTournament.doubleRoundRobin ? '(رفت و برگشت)' : ''} تولید شد!`
      );
    } else if (activeTournament.format === 'group_knockout') {
      if (count < 4) {
        showToast('برای فرمت گروهی + حذفی حداقل ۴ تیم/شرکت‌کننده نیاز است.', 'error');
        return;
      }
      const { groups, matches } = generateGroupStage(
        activeTournament.participants,
        activeTournament.groupCount || 2
      );
      await db.tournaments.update(activeTournament.id, {
        groups,
        matches,
        status: 'active',
        championId: null,
        runnerUpId: null,
        thirdPlaceId: null,
        updatedAt: now,
      });
      setGroupViewTab('groups');
      showToast(`قرعه‌کشی در ${toPersianDigits(groups.length)} گروه انجام شد و بازی‌های گروهی آماده است!`);
    } else if (activeTournament.format === 'swiss') {
      if (count < 3) {
        showToast('برای سیستم سوئیسی حداقل ۳ شرکت‌کننده نیاز است.', 'error');
        return;
      }
      const matches = generateNextSwissRound(activeTournament.participants, [], 1);
      await db.tournaments.update(activeTournament.id, {
        matches,
        currentSwissRound: 1,
        status: 'active',
        championId: null,
        runnerUpId: null,
        thirdPlaceId: null,
        updatedAt: now,
      });
      showToast('دور اول سیستم سوئیسی قرعه‌کشی شد!');
    }
  };

  const handleGenerateNextSwiss = async () => {
    if (!activeTournament || activeTournament.format !== 'swiss') return;
    const curRound = activeTournament.currentSwissRound || 0;
    const maxRounds = activeTournament.totalSwissRounds || 4;
    if (curRound >= maxRounds) {
      showToast('تمام دورهای پیش‌بینی‌شده این مسابقه انجام شده است.', 'info');
      return;
    }
    const curMatches = activeTournament.matches.filter((m) => m.round === curRound && !m.isBye);
    if (curMatches.some((m) => m.scoreA === null || m.scoreB === null)) {
      showToast('ابتدا نتایج تمام بازی‌های دور فعلی را ثبت کنید تا قرعه‌کشی هم‌امتیازها دقیق باشد.', 'error');
      return;
    }
    const nextRound = curRound + 1;
    const updatedMatches = generateNextSwissRound(
      activeTournament.participants,
      activeTournament.matches,
      nextRound
    );
    await db.tournaments.update(activeTournament.id, {
      matches: updatedMatches,
      currentSwissRound: nextRound,
      updatedAt: new Date().toISOString(),
    });
    showToast(`قرعه‌کشی دور ${toPersianDigits(nextRound)} سیستم سوئیسی (هم‌امتیازها) انجام شد!`);
  };

  const handleAdvanceGroupsToKnockout = async () => {
    if (!activeTournament || !activeTournament.groups?.length) return;
    const updatedMatches = generateKnockoutFromGroups(
      activeTournament.participants,
      activeTournament.groups,
      activeTournament.matches
    );
    await db.tournaments.update(activeTournament.id, {
      matches: updatedMatches,
      championId: null,
      runnerUpId: null,
      thirdPlaceId: null,
      updatedAt: new Date().toISOString(),
    });
    setGroupViewTab('knockout');
    showToast('تیم‌های اول و دوم هر گروه با چیدمان ضربدری به مرحله حذفی صعود کردند!');
  };

  const openMatchEditor = (match: MatchItem) => {
    if (!match.participantAId || !match.participantBId || match.isBye || match.isDeadBye) return;
    setEditingMatch(match);
    setScoreAInput(match.scoreA !== null ? String(match.scoreA) : '0');
    setScoreBInput(match.scoreB !== null ? String(match.scoreB) : '0');
    setTieWinnerId(match.winnerId ?? '');
    setMatchParticipantAInput(match.participantAId || '');
    setMatchParticipantBInput(match.participantBId || '');
  };

  const saveMatchPairing = async () => {
    if (!activeTournament || !editingMatch) return;
    if (!matchParticipantAInput || !matchParticipantBInput || matchParticipantAInput === matchParticipantBInput) {
      showToast('برای این مسابقه دو شرکت‌کننده متفاوت انتخاب کنید.', 'error');
      return;
    }
    const changed = matchParticipantAInput !== editingMatch.participantAId || matchParticipantBInput !== editingMatch.participantBId;
    if (!changed) {
      showToast('چیدمان تغییری نکرده است.', 'info');
      return;
    }
    const isBracket = ['knockout', 'double_elimination'].includes(activeTournament.format) ||
      (activeTournament.format === 'group_knockout' && (editingMatch.stage === 'knockout' || editingMatch.stage === 'third_place'));
    if (isBracket && activeTournament.matches.some((m) => m.round > editingMatch.round && (m.scoreA !== null || m.scoreB !== null))) {
      if (!window.confirm('با تغییر این بازی، نتایج دورهای بعدی دیگر معتبر نیستند و پاک می‌شوند. ادامه می‌دهید؟')) return;
    }
    const updatedMatches = activeTournament.matches.map((m) => {
      const isDownstream = activeTournament.format === 'group_knockout'
        ? m.stage === editingMatch.stage && m.round > editingMatch.round
        : m.round > editingMatch.round || m.stage === 'grand_final' || m.stage === 'third_place';
      const downstream = isBracket && m.id !== editingMatch.id && isDownstream;
      if (downstream) return { ...m, participantAId: null, participantBId: null, scoreA: null, scoreB: null, winnerId: null, loserId: null };
      if (m.id === editingMatch.id) return { ...m, participantAId: matchParticipantAInput, participantBId: matchParticipantBInput, scoreA: null, scoreB: null, winnerId: null, loserId: null };
      return m;
    });
    await db.tournaments.update(activeTournament.id, {
      matches: updatedMatches,
      championId: null,
      runnerUpId: null,
      thirdPlaceId: null,
      status: 'active',
      updatedAt: new Date().toISOString(),
    });
    setEditingMatch(null);
    showToast(isBracket ? 'چیدمان اصلاح شد؛ نتایج دورهای بعدی برای جلوگیری از اشتباه پاک شد.' : 'ترکیب این بازی اصلاح شد. نتیجه را دوباره ثبت کنید.');
  };

  const matchNeedsTieWinner = (t: Tournament, m: MatchItem): boolean => {
    if (t.format === 'knockout' || t.format === 'double_elimination') return true;
    if (t.format === 'group_knockout' && (m.stage === 'knockout' || m.stage === 'third_place'))
      return true;
    return false;
  };

  const saveMatchResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTournament || !editingMatch) return;
    const sA = Number(scoreAInput);
    const sB = Number(scoreBInput);
    if (Number.isNaN(sA) || Number.isNaN(sB)) return;

    const needsWinner = matchNeedsTieWinner(activeTournament, editingMatch);
    if (needsWinner && sA === sB && !tieWinnerId) {
      showToast('در مراحل حذفی هنگام تساوی، برنده (پنالتی / امتیاز طلایی) را انتخاب کنید.', 'error');
      return;
    }

    const now = new Date().toISOString();

    if (activeTournament.format === 'knockout') {
      const res = updateKnockoutMatchScore(
        activeTournament.matches,
        editingMatch.id,
        sA,
        sB,
        tieWinnerId
      );
      await db.tournaments.update(activeTournament.id, {
        matches: res.matches,
        championId: res.championId,
        runnerUpId: res.runnerUpId,
        thirdPlaceId: res.thirdPlaceId,
        status: res.championId ? 'completed' : 'active',
        updatedAt: now,
      });
    } else if (activeTournament.format === 'double_elimination') {
      const res = updateDoubleEliminationMatchScore(
        activeTournament.matches,
        editingMatch.id,
        sA,
        sB,
        tieWinnerId
      );
      await db.tournaments.update(activeTournament.id, {
        matches: res.matches,
        championId: res.championId,
        runnerUpId: res.runnerUpId,
        thirdPlaceId: res.thirdPlaceId,
        status: res.championId ? 'completed' : 'active',
        updatedAt: now,
      });
    } else if (
      activeTournament.format === 'group_knockout' &&
      (editingMatch.stage === 'knockout' || editingMatch.stage === 'third_place')
    ) {
      const groupOnly = activeTournament.matches.filter((m) => m.stage === 'group');
      const koOnly = activeTournament.matches.filter(
        (m) => m.stage === 'knockout' || m.stage === 'third_place'
      );
      const res = updateKnockoutMatchScore(koOnly, editingMatch.id, sA, sB, tieWinnerId);
      await db.tournaments.update(activeTournament.id, {
        matches: [...groupOnly, ...res.matches],
        championId: res.championId,
        runnerUpId: res.runnerUpId,
        thirdPlaceId: res.thirdPlaceId,
        status: res.championId ? 'completed' : 'active',
        updatedAt: now,
      });
    } else {
      // League, Group Stage match, or Swiss match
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

      let championId = activeTournament.championId ?? null;
      let runnerUpId = activeTournament.runnerUpId ?? null;
      let thirdPlaceId = activeTournament.thirdPlaceId ?? null;
      let status = activeTournament.status;

      if (activeTournament.format === 'league') {
        const allPlayed = updated.every((m) => m.scoreA !== null && m.scoreB !== null);
        const st = computeLeagueStandings(activeTournament.participants, updated);
        if (allPlayed && st.length > 0) {
          status = 'completed';
          championId = st[0]?.participantId ?? null;
          runnerUpId = st[1]?.participantId ?? null;
          thirdPlaceId = st[2]?.participantId ?? null;
        }
      } else if (activeTournament.format === 'swiss') {
        const isFinalRound =
          (activeTournament.currentSwissRound || 0) >= (activeTournament.totalSwissRounds || 4);
        const allPlayed = updated
          .filter((m) => !m.isBye)
          .every((m) => m.scoreA !== null && m.scoreB !== null);
        const st = computeSwissStandings(activeTournament.participants, updated);
        if (isFinalRound && allPlayed && st.length > 0) {
          status = 'completed';
          championId = st[0]?.participantId ?? null;
          runnerUpId = st[1]?.participantId ?? null;
          thirdPlaceId = st[2]?.participantId ?? null;
        }
      }

      await db.tournaments.update(activeTournament.id, {
        matches: updated,
        status,
        championId,
        runnerUpId,
        thirdPlaceId,
        updatedAt: now,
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
      runnerUpId: ranked[1]?.score > 0 ? ranked[1].participant.id : null,
      thirdPlaceId: ranked[2]?.score > 0 ? ranked[2].participant.id : null,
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
          showToast('ابتدا قرعه‌کشی جدول را انجام دهید.', 'error');
          return;
        }
        blob = await exportKnockoutBracketPNG(activeTournament, schoolName);
      } else if (activeTournament.format === 'double_elimination') {
        // Export Podium & Finalists or Winners Bracket
        const rows: { rank: number; name: string; sub?: string; primaryStat: string; secondaryStat?: string }[] = [];
        const addIf = (rank: number, pid: string | null | undefined, label: string) => {
          const p = pid ? participantMap.get(pid) : null;
          if (p) rows.push({ rank, name: p.name, sub: p.classLabel, primaryStat: label });
        };
        addIf(1, activeTournament.championId, 'قهرمان (جدول دوحذفی)');
        addIf(2, activeTournament.runnerUpId, 'نایب‌قهرمان');
        addIf(3, activeTournament.thirdPlaceId, 'مقام سوم');

        if (rows.length > 0) {
          const used = new Set(rows.map((r) => r.name));
          activeTournament.participants.forEach((p) => {
            if (!used.has(p.name)) {
              rows.push({
                rank: rows.length + 1,
                name: p.name,
                sub: p.classLabel,
                primaryStat: 'شرکت‌کننده',
              });
            }
          });
          blob = await exportStandingsPosterPNG(
            activeTournament,
            rows,
            `نتایج رسمی مسابقات دوحذفی • ${CATEGORY_LABELS[activeTournament.category]}`,
            schoolName
          );
        } else {
          blob = await exportKnockoutBracketPNG(activeTournament, schoolName);
        }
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
      } else if (activeTournament.format === 'swiss') {
        const rows = swissStandings.map((r, idx) => ({
          rank: idx + 1,
          name: r.name,
          sub: r.classLabel,
          primaryStat: `${toPersianDigits(r.points)} امتیاز`,
          secondaryStat: `بوخهولتز ${toPersianDigits(r.buchholz)} | ${toPersianDigits(r.won)} برد`,
        }));
        blob = await exportStandingsPosterPNG(
          activeTournament,
          rows,
          `رده‌بندی مسابقات سوئیسی (دور ${toPersianDigits(activeTournament.currentSwissRound || 0)})`,
          schoolName
        );
      } else if (activeTournament.format === 'group_knockout') {
        const hasKo = activeTournament.matches.some((m) => m.stage === 'knockout');
        if (hasKo) {
          blob = await exportKnockoutBracketPNG(activeTournament, schoolName);
        } else {
          const allRows = groupStandingsList.flatMap((g) =>
            g.standings.map((r, idx) => ({
              rank: idx + 1,
              name: `${r.name} — ${g.group.name}`,
              sub: r.classLabel,
              primaryStat: `${toPersianDigits(r.points)} امتیاز`,
              secondaryStat: `تفاضل ${toPersianDigits(r.goalDiff)}`,
            }))
          );
          blob = await exportStandingsPosterPNG(
            activeTournament,
            allRows,
            `رده‌بندی مرحله گروهی • ${CATEGORY_LABELS[activeTournament.category]}`,
            schoolName
          );
        }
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

  // Helper to render any Knockout / Winners / Losers bracket columns cleanly
  const renderBracketColumns = (
    stageMatches: MatchItem[],
    stageTitle: string,
    isLosers = false
  ) => {
    const visibleMatches = stageMatches.filter((m) => !m.isDeadBye);
    if (visibleMatches.length === 0) return null;

    const roundNums = Array.from(new Set(visibleMatches.map((m) => m.round))).sort((a, b) => a - b);

    return (
      <div className="space-y-3">
        <h4 className="font-bold text-xs text-slate-500">{stageTitle}</h4>
        <div className="flex gap-5 min-w-max pb-2">
          {roundNums.map((rNum, idx) => {
            const colMatches = visibleMatches
              .filter((m) => m.round === rNum)
              .sort((a, b) => a.matchIndex - b.matchIndex);
            const remaining = roundNums.length - 1 - idx;
            const roundLabel = isLosers
              ? remaining === 0
                ? 'فینال بازندگان'
                : `دور ${toPersianDigits(rNum)} بازندگان`
              : remaining === 0
                ? 'فینال'
                : remaining === 1
                  ? 'نیمه‌نهایی'
                  : remaining === 2
                    ? 'یک‌چهارم نهایی'
                    : `دور ${toPersianDigits(rNum)}`;

            return (
              <div key={`${stageTitle}-${rNum}`} className="w-56 flex flex-col gap-3">
                <div
                  className={`text-center py-1.5 rounded-xl text-xs font-extrabold ${
                    isLosers
                      ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-brand-700 dark:text-brand-300'
                  }`}
                >
                  {roundLabel}
                </div>
                <div className="flex-1 flex flex-col justify-around gap-3.5">
                  {colMatches.map((m) => {
                    const pA = m.participantAId ? participantMap.get(m.participantAId) : null;
                    const pB = m.participantBId ? participantMap.get(m.participantBId) : null;
                    const playable = Boolean(pA && pB && !m.isBye);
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
                          className={`px-3 py-2 flex items-center justify-between text-xs border-b border-slate-100 dark:border-slate-800 ${
                            m.winnerId && m.winnerId === m.participantAId
                              ? 'bg-brand-50 dark:bg-brand-950/60 font-bold text-brand-800 dark:text-brand-200'
                              : ''
                          }`}
                        >
                          <span className="truncate">
                            {pA?.name ?? (m.isBye ? 'استراحت' : 'در انتظار...')}
                          </span>
                          <span className="font-black text-sm">
                            {m.scoreA !== null ? toPersianDigits(m.scoreA) : '-'}
                          </span>
                        </div>
                        <div
                          className={`px-3 py-2 flex items-center justify-between text-xs ${
                            m.winnerId && m.winnerId === m.participantBId
                              ? 'bg-brand-50 dark:bg-brand-950/60 font-bold text-brand-800 dark:text-brand-200'
                              : ''
                          }`}
                        >
                          <span className="truncate">
                            {pB?.name ?? (m.isBye ? 'استراحت (صعود)' : 'در انتظار...')}
                          </span>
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
      </div>
    );
  };

  const thirdPlaceMatch = activeTournament?.matches.find((m) => m.stage === 'third_place');
  const gfMatches =
    activeTournament?.matches.filter((m) => m.stage === 'grand_final' && !m.isDeadBye) ?? [];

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
              <span className="text-[10px] opacity-75">({FORMAT_SHORT[t.format] || t.format})</span>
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
            انواع مسابقات تک‌حذفی، دوحذفی، لیگ (تک و رفت‌وبرگشت)، گروهی+حذفی، سوئیسی (شطرنج) و امتیازی (قرآنی/هنری) را ایجاد کنید و پوستر حرفه‌ای تولید نمایید.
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
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300">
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
              <button onClick={() => openTournamentEditor(activeTournament)} className="btn-secondary text-xs" title="ویرایش مشخصات مسابقه">
                <Pencil className="w-4 h-4" />
                ویرایش مسابقه
              </button>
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
                  {activeTournament.format === 'swiss' ? 'شروع / قرعه‌کشی دور ۱' : 'قرعه‌کشی و ساخت جدول'}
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

          {/* Champion & Podium Banner */}
          {activeTournament.championId && participantMap.get(activeTournament.championId) && (
            <div className="p-4 rounded-2xl bg-gradient-to-l from-amber-50 to-amber-100/70 dark:from-amber-950/50 dark:to-amber-900/30 border border-amber-300 dark:border-amber-700 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-sm">
                  <Trophy className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-amber-800 dark:text-amber-300">
                    سکو و برگزیدگان نهایی
                  </div>
                  <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex flex-wrap gap-x-4 gap-y-1">
                    <span>🥇 اول: {participantMap.get(activeTournament.championId)?.name}</span>
                    {activeTournament.runnerUpId && participantMap.get(activeTournament.runnerUpId) && (
                      <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                        🥈 دوم: {participantMap.get(activeTournament.runnerUpId)?.name}
                      </span>
                    )}
                    {activeTournament.thirdPlaceId && participantMap.get(activeTournament.thirdPlaceId) && (
                      <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                        🥉 سوم: {participantMap.get(activeTournament.thirdPlaceId)?.name}
                      </span>
                    )}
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
                    {p.members?.length ? (
                      <span className="text-[10px] text-slate-500">({p.members.join('، ')})</span>
                    ) : null}
                    <button
                      onClick={() => openParticipantEditor(p)}
                      className="text-brand-600 hover:text-brand-800"
                      title="ویرایش نام و مشخصات"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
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

          {/* ================= FORMAT 1: SINGLE ELIMINATION KNOCKOUT ================= */}
          {activeTournament.format === 'knockout' && (
            <div className="glass-card p-5 overflow-x-auto space-y-5">
              {activeTournament.matches.length === 0 ? (
                <div className="text-center py-10 text-sm text-slate-400">
                  پس از افزودن شرکت‌کنندگان، دکمه «قرعه‌کشی و ساخت جدول» را بزنید.
                </div>
              ) : (
                <>
                  {renderBracketColumns(
                    activeTournament.matches.filter((m) => !m.stage || m.stage === 'knockout'),
                    'جدول حذفی اصلی (برای ثبت نتیجه روی هر بازی کلیک کنید)'
                  )}
                  {thirdPlaceMatch && (
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                      <h4 className="font-bold text-xs text-amber-700 dark:text-amber-300 mb-2">
                        بازی رده‌بندی (تعیین مقام سوم و چهارم)
                      </h4>
                      <div
                        onClick={() => openMatchEditor(thirdPlaceMatch)}
                        className={`w-64 rounded-2xl border p-3 text-xs space-y-2 ${
                          thirdPlaceMatch.participantAId && thirdPlaceMatch.participantBId
                            ? 'cursor-pointer border-amber-300 hover:shadow-md bg-amber-50/40 dark:bg-amber-950/20'
                            : 'border-slate-200 dark:border-slate-800 opacity-70'
                        }`}
                      >
                        <div className="flex justify-between font-bold">
                          <span>
                            {thirdPlaceMatch.participantAId
                              ? participantMap.get(thirdPlaceMatch.participantAId)?.name
                              : 'بازنده نیمه‌نهایی ۱'}
                          </span>
                          <span>
                            {thirdPlaceMatch.scoreA !== null
                              ? toPersianDigits(thirdPlaceMatch.scoreA)
                              : '-'}
                          </span>
                        </div>
                        <div className="flex justify-between font-bold">
                          <span>
                            {thirdPlaceMatch.participantBId
                              ? participantMap.get(thirdPlaceMatch.participantBId)?.name
                              : 'بازنده نیمه‌نهایی ۲'}
                          </span>
                          <span>
                            {thirdPlaceMatch.scoreB !== null
                              ? toPersianDigits(thirdPlaceMatch.scoreB)
                              : '-'}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ================= FORMAT 2: DOUBLE ELIMINATION ================= */}
          {activeTournament.format === 'double_elimination' && (
            <div className="space-y-4">
              {activeTournament.matches.length === 0 ? (
                <div className="glass-card p-10 text-center text-sm text-slate-400">
                  در مسابقات دوحذفی هر شرکت‌کننده با اولین باخت به «جدول بازندگان» می‌رود و هنوز شانس رسیدن به فینال بزرگ و قهرمانی را دارد! پس از افزودن حداقل ۳ شرکت‌کننده، قرعه‌کشی را بزنید.
                </div>
              ) : (
                <>
                  {/* Grand Final Box */}
                  <div className="glass-card p-5 border-amber-300 dark:border-amber-700 bg-amber-50/30 dark:bg-amber-950/20">
                    <div className="flex items-center gap-2 font-black text-sm text-amber-800 dark:text-amber-300 mb-3">
                      <GitBranch className="w-4 h-4" />
                      <span>فینال بزرگ (قهرمان جدول برندگان مقابل قهرمان جدول بازندگان)</span>
                    </div>
                    <div className="flex flex-wrap gap-4">
                      {gfMatches.map((gf, idx) => {
                        const pA = gf.participantAId ? participantMap.get(gf.participantAId) : null;
                        const pB = gf.participantBId ? participantMap.get(gf.participantBId) : null;
                        const playable = Boolean(pA && pB);
                        return (
                          <div
                            key={gf.id}
                            onClick={() => playable && openMatchEditor(gf)}
                            className={`w-72 rounded-2xl border p-3.5 text-xs space-y-2 bg-white dark:bg-slate-900 ${
                              playable
                                ? 'cursor-pointer border-amber-400 hover:shadow-md'
                                : 'border-slate-200 dark:border-slate-700 opacity-75'
                            }`}
                          >
                            <div className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                              {idx === 0
                                ? 'فینال بزرگ (بازی ۱)'
                                : 'تکرار فینال (هر دو تیم یک باخت دارند!)'}
                            </div>
                            <div className="flex justify-between font-bold">
                              <span>{pA?.name ?? 'قهرمان جدول برندگان'}</span>
                              <span className="font-black text-sm">
                                {gf.scoreA !== null ? toPersianDigits(gf.scoreA) : '-'}
                              </span>
                            </div>
                            <div className="flex justify-between font-bold">
                              <span>{pB?.name ?? 'قهرمان جدول بازندگان'}</span>
                              <span className="font-black text-sm">
                                {gf.scoreB !== null ? toPersianDigits(gf.scoreB) : '-'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Winners Bracket */}
                  <div className="glass-card p-5 overflow-x-auto">
                    {renderBracketColumns(
                      activeTournament.matches.filter((m) => m.stage === 'winners'),
                      'جدول برندگان (Winners Bracket — بدون شکست)',
                      false
                    )}
                  </div>

                  {/* Losers Bracket */}
                  <div className="glass-card p-5 overflow-x-auto">
                    {renderBracketColumns(
                      activeTournament.matches.filter((m) => m.stage === 'losers'),
                      'جدول بازندگان (Losers Bracket — شانس مجدد)',
                      true
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ================= FORMAT 3: LEAGUE ================= */}
          {activeTournament.format === 'league' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 glass-card p-5 overflow-x-auto">
                <h3 className="font-bold text-sm mb-3">
                  جدول رده‌بندی لیگ {activeTournament.doubleRoundRobin ? '(رفت و برگشت)' : '(تک‌دوره‌ای)'}
                </h3>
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
                  <div className="space-y-2 max-h-[440px] overflow-y-auto pl-1">
                    {activeTournament.matches.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => openMatchEditor(m)}
                        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-brand-50 dark:hover:bg-brand-950/40 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-xs transition-all"
                      >
                        <span className="text-[10px] text-slate-400">
                          هفته {toPersianDigits(m.round)}
                        </span>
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

          {/* ================= FORMAT 4: GROUP STAGE + KNOCKOUT ================= */}
          {activeTournament.format === 'group_knockout' && (
            <div className="space-y-4">
              <div className="glass-card p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setGroupViewTab('groups')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                      groupViewTab === 'groups'
                        ? 'bg-brand-700 text-white'
                        : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    ۱. مرحله گروهی ({toPersianDigits(groupStandingsList.length)} گروه)
                  </button>
                  <button
                    onClick={() => setGroupViewTab('knockout')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                      groupViewTab === 'knockout'
                        ? 'bg-brand-700 text-white'
                        : 'bg-slate-100 dark:bg-slate-800'
                    }`}
                  >
                    ۲. مرحله حذفی (صعودکنندگان)
                  </button>
                </div>

                {groupStandingsList.length > 0 && (
                  <button onClick={handleAdvanceGroupsToKnockout} className="btn-primary text-xs">
                    <Layers className="w-4 h-4" />
                    ساخت مرحله حذفی از تیم‌های ۱ و ۲ گروه‌ها
                  </button>
                )}
              </div>

              {groupViewTab === 'groups' ? (
                groupStandingsList.length === 0 ? (
                  <div className="glass-card p-10 text-center text-sm text-slate-400">
                    پس از افزودن حداقل ۴ تیم، دکمه «قرعه‌کشی و ساخت جدول» را بزنید تا تیم‌ها در گروه‌ها تقسیم شوند.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {groupStandingsList.map(({ group, standings, matches }) => (
                      <div key={group.id} className="glass-card p-5 space-y-4">
                        <h3 className="font-black text-base text-brand-700 dark:text-brand-400">
                          {group.name}
                        </h3>
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                              <th className="py-1.5 text-right">#</th>
                              <th className="py-1.5 text-right">تیم</th>
                              <th className="py-1.5 text-center">بازی</th>
                              <th className="py-1.5 text-center">تفاضل</th>
                              <th className="py-1.5 text-center font-black">امتیاز</th>
                            </tr>
                          </thead>
                          <tbody>
                            {standings.map((row, idx) => (
                              <tr
                                key={row.participantId}
                                className={`border-b border-slate-100 dark:border-slate-800 ${
                                  idx < 2 ? 'bg-emerald-50/50 dark:bg-emerald-950/20' : ''
                                }`}
                              >
                                <td className="py-2 font-bold">{toPersianDigits(idx + 1)}</td>
                                <td className="py-2 font-bold">{row.name}</td>
                                <td className="py-2 text-center">{toPersianDigits(row.played)}</td>
                                <td className="py-2 text-center">{toPersianDigits(row.goalDiff)}</td>
                                <td className="py-2 text-center font-black text-brand-700">
                                  {toPersianDigits(row.points)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                          {matches.map((m) => (
                            <button
                              key={m.id}
                              onClick={() => openMatchEditor(m)}
                              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-brand-50 flex items-center justify-between text-xs"
                            >
                              <span className="font-bold">
                                {participantMap.get(m.participantAId || '')?.name}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 font-black">
                                {m.scoreA !== null ? toPersianDigits(m.scoreA) : '-'} :{' '}
                                {m.scoreB !== null ? toPersianDigits(m.scoreB) : '-'}
                              </span>
                              <span className="font-bold">
                                {participantMap.get(m.participantBId || '')?.name}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <div className="glass-card p-5 overflow-x-auto">
                  {activeTournament.matches.filter((m) => m.stage === 'knockout').length === 0 ? (
                    <div className="text-center py-8 text-sm text-slate-400">
                      پس از پایان بازی‌های گروهی، دکمه «ساخت مرحله حذفی از تیم‌های ۱ و ۲ گروه‌ها» را بزنید.
                    </div>
                  ) : (
                    renderBracketColumns(
                      activeTournament.matches.filter((m) => m.stage === 'knockout'),
                      'مرحله حذفی (چیدمان ضربدری برترین‌های گروه‌ها)'
                    )
                  )}
                </div>
              )}
            </div>
          )}

          {/* ================= FORMAT 5: SWISS SYSTEM ================= */}
          {activeTournament.format === 'swiss' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 glass-card p-5 overflow-x-auto space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm">
                    جدول رده‌بندی سوئیسی (دور {toPersianDigits(activeTournament.currentSwissRound || 0)} از{' '}
                    {toPersianDigits(activeTournament.totalSwissRounds || 4)})
                  </h3>
                  {(activeTournament.currentSwissRound || 0) > 0 &&
                    (activeTournament.currentSwissRound || 0) <
                      (activeTournament.totalSwissRounds || 4) && (
                      <button onClick={handleGenerateNextSwiss} className="btn-primary !py-1.5 text-xs">
                        <Shuffle className="w-3.5 h-3.5" />
                        قرعه‌کشی دور بعدی
                      </button>
                    )}
                </div>

                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                      <th className="py-2 text-right">#</th>
                      <th className="py-2 text-right">بازیکن</th>
                      <th className="py-2 text-center">بازی</th>
                      <th className="py-2 text-center">برد</th>
                      <th className="py-2 text-center">مساوی</th>
                      <th className="py-2 text-center">باخت</th>
                      <th className="py-2 text-center">بوخهولتز</th>
                      <th className="py-2 text-center font-black text-brand-700">امتیاز</th>
                    </tr>
                  </thead>
                  <tbody>
                    {swissStandings.map((row, idx) => (
                      <tr key={row.participantId} className="border-b border-slate-100 dark:border-slate-800">
                        <td className="py-2.5 font-bold">{toPersianDigits(idx + 1)}</td>
                        <td className="py-2.5 font-bold">{row.name}</td>
                        <td className="py-2.5 text-center">{toPersianDigits(row.played)}</td>
                        <td className="py-2.5 text-center text-emerald-600">{toPersianDigits(row.won)}</td>
                        <td className="py-2.5 text-center">{toPersianDigits(row.drawn)}</td>
                        <td className="py-2.5 text-center text-rose-500">{toPersianDigits(row.lost)}</td>
                        <td className="py-2.5 text-center text-slate-500">
                          {toPersianDigits(row.buchholz)}
                        </td>
                        <td className="py-2.5 text-center font-black text-brand-700 dark:text-brand-400">
                          {toPersianDigits(row.points)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="lg:col-span-5 glass-card p-5 space-y-3">
                <h3 className="font-bold text-sm">
                  میزهای بازی سوئیسی (برد=۱، مساوی=۰.۵)
                </h3>
                {activeTournament.matches.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    دکمه «شروع / قرعه‌کشی دور ۱» را بزنید. در سیستم سوئیسی هیچ بازیکنی حذف نمی‌شود و در هر دور بازیکنان هم‌امتیاز با هم روبه‌رو می‌شوند.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[440px] overflow-y-auto pl-1">
                    {[...activeTournament.matches].reverse().map((m) => (
                      <button
                        key={m.id}
                        onClick={() => openMatchEditor(m)}
                        disabled={Boolean(m.isBye)}
                        className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-brand-50 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-xs disabled:opacity-75"
                      >
                        <span className="text-[10px] text-slate-400">
                          دور {toPersianDigits(m.round)}
                        </span>
                        <span className="font-bold">
                          {participantMap.get(m.participantAId || '')?.name}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 font-black">
                          {m.isBye
                            ? 'استراحت (+۱)'
                            : `${m.scoreA !== null ? toPersianDigits(m.scoreA) : '-'} : ${m.scoreB !== null ? toPersianDigits(m.scoreB) : '-'}`}
                        </span>
                        <span className="font-bold">
                          {m.isBye ? '—' : participantMap.get(m.participantBId || '')?.name}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= FORMAT 6: INDIVIDUAL / QURANIC / ART SCORING ================= */}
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
                            <div className="text-[11px] text-slate-500">
                              {item.participant.classLabel}
                            </div>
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
        subtitle="پشتیبانی از ۶ روش استاندارد برگزاری مسابقات ورزشی، قرآنی، شطرنج و هنری"
      >
        <form onSubmit={handleCreateTournament} className="space-y-4">
          <div>
            <label className="label-text">عنوان مسابقه *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field"
              placeholder="مثلاً: جام فوتسال دهه فجر، شطرنج سوئیسی یا تنیس دوحذفی"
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
              <label className="label-text">روش برگزاری (فرمت)</label>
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

          {/* Format-Specific Smart Options */}
          {format === 'knockout' && (
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
              <input
                type="checkbox"
                checked={includeThirdPlace}
                onChange={(e) => setIncludeThirdPlace(e.target.checked)}
                className="rounded text-brand-600"
              />
              برگزاری بازی رده‌بندی (تعیین مقام سوم و چهارم)
            </label>
          )}

          {format === 'league' && (
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
              <input
                type="checkbox"
                checked={doubleRoundRobin}
                onChange={(e) => setDoubleRoundRobin(e.target.checked)}
                className="rounded text-brand-600"
              />
              برگزاری لیگ به‌صورت رفت و برگشت (هر دو تیم ۲ بار با هم بازی کنند)
            </label>
          )}

          {format === 'group_knockout' && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
              <label className="label-text">تعداد گروه‌ها</label>
              <select
                value={groupCount}
                onChange={(e) => setGroupCount(Number(e.target.value))}
                className="input-field"
              >
                <option value={2}>۲ گروه (گروه A و B — صعود ۴ تیم به نیمه‌نهایی)</option>
                <option value={4}>۴ گروه (گروه A تا D — صعود ۸ تیم به یک‌چهارم)</option>
              </select>
            </div>
          )}

          {format === 'swiss' && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
              <label className="label-text">تعداد دورهای سیستم سوئیسی (پیشنهادی: ۴ یا ۵ دور)</label>
              <input
                type="number"
                min={2}
                max={9}
                value={totalSwissRounds}
                onChange={(e) => setTotalSwissRounds(Number(e.target.value) || 4)}
                className="input-field"
              />
            </div>
          )}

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

      {/* Edit Tournament Modal */}
      <Modal open={editingTournament} onClose={() => setEditingTournament(false)} title="ویرایش مشخصات مسابقه">
        <form onSubmit={saveTournamentDetails} className="space-y-4">
          <div><label className="label-text">عنوان مسابقه *</label><input required value={editTournamentTitle} onChange={(e) => setEditTournamentTitle(e.target.value)} className="input-field" /></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className="label-text">حوزه مسابقه</label><select value={editTournamentCategory} onChange={(e) => setEditTournamentCategory(e.target.value as TournamentCategory)} className="input-field">{Object.entries(CATEGORY_LABELS).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            <div><label className="label-text">روش برگزاری</label><select value={editTournamentFormat} onChange={(e) => setEditTournamentFormat(e.target.value as TournamentFormat)} className="input-field">{Object.entries(FORMAT_LABELS).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          </div>
          <JalaliDatePicker label="تاریخ شروع" value={editTournamentDate} onChange={setEditTournamentDate} required />
          {editTournamentFormat === 'knockout' && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={editIncludeThirdPlace} onChange={(e) => setEditIncludeThirdPlace(e.target.checked)} /> برگزاری بازی رده‌بندی</label>}
          {editTournamentFormat === 'league' && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={editDoubleRoundRobin} onChange={(e) => setEditDoubleRoundRobin(e.target.checked)} /> لیگ رفت و برگشت</label>}
          {editTournamentFormat === 'group_knockout' && <div><label className="label-text">تعداد گروه‌ها</label><select className="input-field" value={editGroupCount} onChange={(e) => setEditGroupCount(Number(e.target.value))}><option value={2}>۲ گروه</option><option value={4}>۴ گروه</option></select></div>}
          {editTournamentFormat === 'swiss' && <div><label className="label-text">تعداد دورها</label><input type="number" min={2} max={9} className="input-field" value={editSwissRounds} onChange={(e) => setEditSwissRounds(Number(e.target.value) || 4)} /></div>}
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={editTournamentTeamBased} onChange={(e) => setEditTournamentTeamBased(e.target.checked)} /> مسابقه تیمی / کلاسی</label>
          <div><label className="label-text">توضیحات و قوانین</label><textarea rows={3} value={editTournamentDescription} onChange={(e) => setEditTournamentDescription(e.target.value)} className="input-field" /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingTournament(false)} className="btn-secondary">انصراف</button><button type="submit" className="btn-primary">ذخیره تغییرات</button></div>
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

          <div className="rounded-2xl border border-brand-200 dark:border-brand-900 p-3 space-y-3">
            <h4 className="font-bold text-sm">افزودن تیم و اعضای آن</h4>
            <div><label className="label-text">نام تیم</label><input value={teamNameInput} onChange={(e) => setTeamNameInput(e.target.value)} className="input-field" placeholder="مثلاً: تیم کلاس چهارم" /></div>
            <div className="flex gap-2"><input value={teamMemberDraft} onChange={(e) => setTeamMemberDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && teamMemberDraft.trim()) { e.preventDefault(); setTeamMembers((prev) => [...prev, teamMemberDraft.trim()]); setTeamMemberDraft(''); } }} className="input-field" placeholder="نام یک عضو تیم" /><button type="button" disabled={!teamMemberDraft.trim()} onClick={() => { setTeamMembers((prev) => [...prev, teamMemberDraft.trim()]); setTeamMemberDraft(''); }} className="btn-secondary shrink-0"><Plus className="w-4 h-4" /> افزودن عضو</button></div>
            {teamMembers.length > 0 && <div className="flex flex-wrap gap-2">{teamMembers.map((member, index) => <span key={`${member}-${index}`} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs">{member}<button type="button" onClick={() => setTeamMembers((prev) => prev.filter((_, i) => i !== index))} className="text-rose-500 font-bold" aria-label={`حذف ${member}`}>×</button></span>)}</div>}
            <p className="text-[11px] text-slate-500">اعضا را یکی‌یکی اضافه کن؛ برای اصلاح یا حذف هر اسم از × کنار آن استفاده کن.</p>
          </div>
          <div><label className="label-text">افزودن شرکت‌کنندگان انفرادی (هر خط یک نفر)</label><textarea rows={3} value={manualName} onChange={(e) => setManualName(e.target.value)} className="input-field" placeholder={'علی رضایی\nمحمد احمدی\nرضا کریمی'} /></div>

          <div>
            <label className="label-text">برچسب کلاس / گروه (اختیاری)</label>
            <input
              value={manualClass}
              onChange={(e) => setManualClass(e.target.value)}
              className="input-field"
              placeholder="مثلاً: پایه ششم"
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

      {/* Participant Editor Modal */}
      <Modal open={Boolean(editingParticipant)} onClose={() => setEditingParticipant(null)} title="ویرایش شرکت‌کننده یا تیم">
        <form onSubmit={saveParticipant} className="space-y-4">
          <div>
            <label className="label-text">نام تیم / شرکت‌کننده *</label>
            <input required autoFocus value={participantNameInput} onChange={(e) => setParticipantNameInput(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-text">کلاس / گروه</label>
            <input value={participantClassInput} onChange={(e) => setParticipantClassInput(e.target.value)} className="input-field" />
          </div>
          <div className="space-y-2">
            <label className="label-text">اعضای تیم</label>
            <div className="flex gap-2"><input value={participantMemberDraft} onChange={(e) => setParticipantMemberDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && participantMemberDraft.trim()) { e.preventDefault(); setParticipantMembersList((prev) => [...prev, participantMemberDraft.trim()]); setParticipantMemberDraft(''); } }} className="input-field" placeholder="نام عضو جدید" /><button type="button" disabled={!participantMemberDraft.trim()} onClick={() => { setParticipantMembersList((prev) => [...prev, participantMemberDraft.trim()]); setParticipantMemberDraft(''); }} className="btn-secondary shrink-0"><Plus className="w-4 h-4" /> افزودن</button></div>
            {participantMembersList.length > 0 ? <div className="flex flex-wrap gap-2">{participantMembersList.map((member, index) => <span key={`${member}-${index}`} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs">{member}<button type="button" onClick={() => setParticipantMembersList((prev) => prev.filter((_, i) => i !== index))} className="text-rose-500 font-bold" aria-label={`حذف ${member}`}>×</button></span>)}</div> : <p className="text-[11px] text-slate-500">هنوز عضوی ثبت نشده است.</p>}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditingParticipant(null)} className="btn-secondary">انصراف</button>
            <button type="submit" className="btn-primary">ذخیره اصلاحات</button>
          </div>
        </form>
      </Modal>

      {/* Match Score Editor Modal */}
      <Modal
        open={Boolean(editingMatch)}
        onClose={() => setEditingMatch(null)}
        title="ثبت نتیجه مسابقه"
      >
        {editingMatch && activeTournament && (
          <form onSubmit={saveMatchResult} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-text">شرکت‌کننده اول این بازی</label>
                <select value={matchParticipantAInput} onChange={(e) => setMatchParticipantAInput(e.target.value)} className="input-field">
                  {activeTournament.participants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label-text">شرکت‌کننده دوم این بازی</label>
                <select value={matchParticipantBInput} onChange={(e) => setMatchParticipantBInput(e.target.value)} className="input-field">
                  {activeTournament.participants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            </div>
            <button type="button" onClick={saveMatchPairing} className="btn-secondary w-full">
              اصلاح چیدمان این بازی (قرعه‌کشی)
            </button>
            <div className="grid grid-cols-2 gap-4 items-center text-center">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800">
                <div className="font-bold text-sm mb-2">
                  {participantMap.get(editingMatch.participantAId || '')?.name}
                </div>
                <input
                  type="number"
                  min={0}
                  step={activeTournament.format === 'swiss' ? '0.5' : '1'}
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
                  step={activeTournament.format === 'swiss' ? '0.5' : '1'}
                  value={scoreBInput}
                  onChange={(e) => setScoreBInput(e.target.value)}
                  className="input-field text-center text-xl font-black"
                />
              </div>
            </div>

            {activeTournament.format === 'swiss' && (
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setScoreAInput('1');
                    setScoreBInput('0');
                  }}
                  className="btn-secondary !py-1.5 text-xs"
                >
                  برد نفر اول (۱-۰)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScoreAInput('0.5');
                    setScoreBInput('0.5');
                  }}
                  className="btn-secondary !py-1.5 text-xs"
                >
                  مساوی (۰.۵-۰.۵)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScoreAInput('0');
                    setScoreBInput('1');
                  }}
                  className="btn-secondary !py-1.5 text-xs"
                >
                  برد نفر دوم (۰-۱)
                </button>
              </div>
            )}

            {matchNeedsTieWinner(activeTournament, editingMatch) &&
              Number(scoreAInput) === Number(scoreBInput) && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                  <label className="label-text text-amber-900 dark:text-amber-200">
                    در مراحل حذفی هنگام تساوی، برنده (پنالتی / امتیاز طلایی) را مشخص کنید:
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
                ثبت نتیجه
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
