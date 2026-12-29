import type {
  MatchItem,
  ScoreEntry,
  StandingRow,
  SwissStandingRow,
  TournamentGroup,
  TournamentParticipant,
} from '../../core/types';

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* ============================================================================
   1. SINGLE ELIMINATION KNOCKOUT (+ optional 3rd Place Match)
   ============================================================================ */

export function generateKnockoutBracket(
  participants: TournamentParticipant[],
  shuffle = true,
  includeThirdPlace = true
): { matches: MatchItem[]; orderedParticipants: TournamentParticipant[] } {
  if (participants.length < 2) {
    return { matches: [], orderedParticipants: participants };
  }

  const ordered = shuffle ? shuffleArray(participants) : [...participants];
  let bracketSize = 2;
  while (bracketSize < ordered.length) bracketSize *= 2;

  const totalRounds = Math.log2(bracketSize);
  const matches: MatchItem[] = [];

  for (let r = 1; r <= totalRounds; r += 1) {
    const count = bracketSize / Math.pow(2, r);
    for (let i = 0; i < count; i += 1) {
      matches.push({
        id: `m-r${r}-${i}`,
        stage: 'knockout',
        round: r,
        matchIndex: i,
        participantAId: null,
        participantBId: null,
        scoreA: null,
        scoreB: null,
        winnerId: null,
        loserId: null,
        isBye: false,
      });
    }
  }

  if (includeThirdPlace && totalRounds >= 2 && ordered.length >= 4) {
    matches.push({
      id: 'm-third-place',
      stage: 'third_place',
      round: totalRounds,
      matchIndex: 1,
      participantAId: null,
      participantBId: null,
      scoreA: null,
      scoreB: null,
      winnerId: null,
      loserId: null,
    });
  }

  const r1Matches = matches.filter((m) => m.stage === 'knockout' && m.round === 1);
  const numByes = bracketSize - ordered.length;
  let pIdx = 0;

  for (let i = 0; i < r1Matches.length; i += 1) {
    const m = r1Matches[i];
    m.participantAId = ordered[pIdx++]?.id ?? null;
    if (i < r1Matches.length - numByes) {
      m.participantBId = ordered[pIdx++]?.id ?? null;
    } else {
      m.participantBId = null;
      m.isBye = true;
      m.winnerId = m.participantAId;
      m.loserId = null;
    }
  }

  propagateKnockoutWinners(matches);
  return { matches, orderedParticipants: ordered };
}

function propagateKnockoutWinners(matches: MatchItem[]): {
  championId: string | null;
  runnerUpId: string | null;
  thirdPlaceId: string | null;
} {
  const koMatches = matches.filter((m) => m.stage === 'knockout' || !m.stage);
  const maxRound = Math.max(...koMatches.map((m) => m.round), 1);

  for (let r = 1; r < maxRound; r += 1) {
    const currentRound = koMatches.filter((m) => m.round === r);
    for (const m of currentRound) {
      const nextMatchIndex = Math.floor(m.matchIndex / 2);
      const nextMatch = koMatches.find(
        (nm) => nm.round === r + 1 && nm.matchIndex === nextMatchIndex
      );
      if (!nextMatch) continue;

      const isSlotA = m.matchIndex % 2 === 0;
      const prevSlotVal = isSlotA ? nextMatch.participantAId : nextMatch.participantBId;

      if (prevSlotVal !== m.winnerId) {
        if (isSlotA) nextMatch.participantAId = m.winnerId;
        else nextMatch.participantBId = m.winnerId;
        nextMatch.scoreA = null;
        nextMatch.scoreB = null;
        nextMatch.winnerId = null;
        nextMatch.loserId = null;
      }
    }
  }

  // Populate 3rd place match from semifinal losers
  const thirdMatch = matches.find((m) => m.stage === 'third_place');
  if (thirdMatch && maxRound >= 2) {
    const sf0 = koMatches.find((m) => m.round === maxRound - 1 && m.matchIndex === 0);
    const sf1 = koMatches.find((m) => m.round === maxRound - 1 && m.matchIndex === 1);
    const newA = sf0?.loserId ?? null;
    const newB = sf1?.loserId ?? null;
    if (thirdMatch.participantAId !== newA || thirdMatch.participantBId !== newB) {
      thirdMatch.participantAId = newA;
      thirdMatch.participantBId = newB;
      thirdMatch.scoreA = null;
      thirdMatch.scoreB = null;
      thirdMatch.winnerId = null;
      thirdMatch.loserId = null;
    }
  }

  const finalMatch = koMatches.find((m) => m.round === maxRound && m.matchIndex === 0);
  return {
    championId: finalMatch?.winnerId ?? null,
    runnerUpId: finalMatch?.loserId ?? null,
    thirdPlaceId: thirdMatch?.winnerId ?? null,
  };
}

export function updateKnockoutMatchScore(
  matches: MatchItem[],
  matchId: string,
  scoreA: number,
  scoreB: number,
  tieWinnerId?: string
): {
  matches: MatchItem[];
  championId: string | null;
  runnerUpId: string | null;
  thirdPlaceId: string | null;
} {
  const cloned = matches.map((m) => ({ ...m }));
  const target = cloned.find((m) => m.id === matchId);
  if (!target || !target.participantAId || !target.participantBId) {
    return { matches: cloned, championId: null, runnerUpId: null, thirdPlaceId: null };
  }

  target.scoreA = scoreA;
  target.scoreB = scoreB;

  if (scoreA > scoreB) {
    target.winnerId = target.participantAId;
    target.loserId = target.participantBId;
  } else if (scoreB > scoreA) {
    target.winnerId = target.participantBId;
    target.loserId = target.participantAId;
  } else if (tieWinnerId === target.participantAId || tieWinnerId === target.participantBId) {
    target.winnerId = tieWinnerId;
    target.loserId =
      tieWinnerId === target.participantAId ? target.participantBId : target.participantAId;
  } else {
    target.winnerId = null;
    target.loserId = null;
  }

  const podium = propagateKnockoutWinners(cloned);
  return { matches: cloned, ...podium };
}

/* ============================================================================
   2. DOUBLE ELIMINATION (Winners Bracket + Losers Bracket + Grand Final + Reset)
   ============================================================================ */

export function generateDoubleEliminationBracket(
  participants: TournamentParticipant[],
  shuffle = true
): { matches: MatchItem[]; orderedParticipants: TournamentParticipant[] } {
  if (participants.length < 3) {
    return { matches: [], orderedParticipants: participants };
  }

  const ordered = shuffle ? shuffleArray(participants) : [...participants];
  let B = 4;
  while (B < ordered.length) B *= 2;
  const W = Math.log2(B);
  const L = 2 * (W - 1);

  const matches: MatchItem[] = [];

  // Winners Bracket rounds 1..W
  for (let r = 1; r <= W; r += 1) {
    const cnt = B / Math.pow(2, r);
    for (let i = 0; i < cnt; i += 1) {
      matches.push({
        id: `wb-r${r}-${i}`,
        stage: 'winners',
        round: r,
        matchIndex: i,
        participantAId: null,
        participantBId: null,
        scoreA: null,
        scoreB: null,
        winnerId: null,
        loserId: null,
      });
    }
  }

  // Losers Bracket rounds 1..L
  for (let r = 1; r <= L; r += 1) {
    const cnt = B / Math.pow(2, Math.floor((r + 1) / 2) + 1);
    for (let i = 0; i < cnt; i += 1) {
      matches.push({
        id: `lb-r${r}-${i}`,
        stage: 'losers',
        round: r,
        matchIndex: i,
        participantAId: null,
        participantBId: null,
        scoreA: null,
        scoreB: null,
        winnerId: null,
        loserId: null,
      });
    }
  }

  // Grand Final (and optional Reset match if LB champ beats WB champ in gf-1!)
  matches.push({
    id: 'gf-1',
    stage: 'grand_final',
    round: 1,
    matchIndex: 0,
    participantAId: null,
    participantBId: null,
    scoreA: null,
    scoreB: null,
    winnerId: null,
    loserId: null,
  });

  matches.push({
    id: 'gf-2',
    stage: 'grand_final',
    round: 2,
    matchIndex: 0,
    participantAId: null,
    participantBId: null,
    scoreA: null,
    scoreB: null,
    winnerId: null,
    loserId: null,
    isDeadBye: true, // hidden unless LB champ wins gf-1!
  });

  // Seed WB Round 1 with Bye slots
  const r1Cnt = B / 2;
  const numByes = B - ordered.length;
  let pIdx = 0;

  for (let i = 0; i < r1Cnt; i += 1) {
    const m = matches.find((x) => x.id === `wb-r1-${i}`)!;
    m.participantAId = ordered[pIdx++]?.id ?? null;
    if (i < r1Cnt - numByes) {
      m.participantBId = ordered[pIdx++]?.id ?? null;
    } else {
      m.participantBId = null;
      m.isBye = true;
      m.winnerId = m.participantAId;
      m.loserId = null;
    }
  }

  propagateDoubleElimination(matches);
  return { matches, orderedParticipants: ordered };
}

function setMatchSlots(
  m: MatchItem,
  newA: string | null,
  newB: string | null,
  bothSourcesDone: boolean
) {
  const changed = m.participantAId !== newA || m.participantBId !== newB;
  if (changed) {
    m.participantAId = newA;
    m.participantBId = newB;
    m.scoreA = null;
    m.scoreB = null;
    m.winnerId = null;
    m.loserId = null;
    m.isBye = false;
    m.isDeadBye = false;
  }

  if (bothSourcesDone) {
    if (m.participantAId && !m.participantBId) {
      m.isBye = true;
      m.isDeadBye = false;
      m.winnerId = m.participantAId;
      m.loserId = null;
    } else if (m.participantBId && !m.participantAId) {
      m.isBye = true;
      m.isDeadBye = false;
      m.winnerId = m.participantBId;
      m.loserId = null;
    } else if (!m.participantAId && !m.participantBId) {
      m.isBye = false;
      m.isDeadBye = true;
      m.winnerId = null;
      m.loserId = null;
    }
  }
}

function propagateDoubleElimination(matches: MatchItem[]): {
  championId: string | null;
  runnerUpId: string | null;
  thirdPlaceId: string | null;
} {
  const byId = new Map(matches.map((m) => [m.id, m]));
  const wbMatches = matches.filter((m) => m.stage === 'winners');
  const lbMatches = matches.filter((m) => m.stage === 'losers');
  const W = Math.max(...wbMatches.map((m) => m.round), 2);
  const L = Math.max(...lbMatches.map((m) => m.round), 2);
  const B = Math.pow(2, W);

  // 1. Propagate Winners Bracket
  for (let r = 1; r < W; r += 1) {
    const cnt = B / Math.pow(2, r + 1);
    for (let i = 0; i < cnt; i += 1) {
      const srcA = byId.get(`wb-r${r}-${2 * i}`)!;
      const srcB = byId.get(`wb-r${r}-${2 * i + 1}`)!;
      const dst = byId.get(`wb-r${r + 1}-${i}`)!;
      const bothDone = Boolean(srcA.winnerId && srcB.winnerId);
      setMatchSlots(dst, srcA.winnerId, srcB.winnerId, bothDone);
    }
  }

  // 2. Drop WB R1 losers into LB R1
  const lb1Cnt = B / 4;
  for (let i = 0; i < lb1Cnt; i += 1) {
    const wA = byId.get(`wb-r1-${2 * i}`)!;
    const wB = byId.get(`wb-r1-${2 * i + 1}`)!;
    const lm = byId.get(`lb-r1-${i}`)!;
    const bothDone = Boolean(wA.winnerId && wB.winnerId);
    setMatchSlots(lm, wA.loserId ?? null, wB.loserId ?? null, bothDone);
  }

  // 3. Propagate LB rounds 2..L
  for (let r = 2; r <= L; r += 1) {
    const cnt = B / Math.pow(2, Math.floor((r + 1) / 2) + 1);
    if (r % 2 === 0) {
      const wbR = r / 2 + 1;
      for (let i = 0; i < cnt; i += 1) {
        const prevLb = byId.get(`lb-r${r - 1}-${i}`)!;
        const wbSrc = byId.get(`wb-r${wbR}-${cnt - 1 - i}`)!;
        const lm = byId.get(`lb-r${r}-${i}`)!;
        const prevDone = Boolean(prevLb.winnerId || prevLb.isDeadBye);
        const wbDone = Boolean(wbSrc.winnerId);
        setMatchSlots(lm, prevLb.winnerId, wbSrc.loserId ?? null, prevDone && wbDone);
      }
    } else {
      for (let i = 0; i < cnt; i += 1) {
        const prevA = byId.get(`lb-r${r - 1}-${2 * i}`)!;
        const prevB = byId.get(`lb-r${r - 1}-${2 * i + 1}`)!;
        const lm = byId.get(`lb-r${r}-${i}`)!;
        const aDone = Boolean(prevA.winnerId || prevA.isDeadBye);
        const bDone = Boolean(prevB.winnerId || prevB.isDeadBye);
        setMatchSlots(lm, prevA.winnerId, prevB.winnerId, aDone && bDone);
      }
    }
  }

  // 4. Grand Final
  const wbFinal = byId.get(`wb-r${W}-0`)!;
  const lbFinal = byId.get(`lb-r${L}-0`)!;
  const gf1 = byId.get('gf-1')!;
  const gf2 = byId.get('gf-2');

  if (gf1.participantAId !== wbFinal.winnerId || gf1.participantBId !== lbFinal.winnerId) {
    gf1.participantAId = wbFinal.winnerId;
    gf1.participantBId = lbFinal.winnerId;
    gf1.scoreA = null;
    gf1.scoreB = null;
    gf1.winnerId = null;
    gf1.loserId = null;
  }

  let championId: string | null = null;
  let runnerUpId: string | null = null;
  const thirdPlaceId: string | null = lbFinal.loserId ?? null;

  if (gf1.winnerId) {
    // If WB champion (Slot A) wins GF1 -> immediate champion!
    if (gf1.winnerId === gf1.participantAId) {
      championId = gf1.participantAId;
      runnerUpId = gf1.participantBId;
      if (gf2) {
        gf2.isDeadBye = true;
        gf2.participantAId = null;
        gf2.participantBId = null;
        gf2.scoreA = null;
        gf2.scoreB = null;
        gf2.winnerId = null;
        gf2.loserId = null;
      }
    } else if (gf2) {
      // LB champion (Slot B) beat WB champion -> Activate Grand Final Reset (both now have 1 loss!)
      gf2.isDeadBye = false;
      if (
        gf2.participantAId !== gf1.participantAId ||
        gf2.participantBId !== gf1.participantBId
      ) {
        gf2.participantAId = gf1.participantAId;
        gf2.participantBId = gf1.participantBId;
        gf2.scoreA = null;
        gf2.scoreB = null;
        gf2.winnerId = null;
        gf2.loserId = null;
      }
      if (gf2.winnerId) {
        championId = gf2.winnerId;
        runnerUpId = gf2.loserId ?? null;
      }
    }
  } else if (gf2) {
    gf2.isDeadBye = true;
  }

  return { championId, runnerUpId, thirdPlaceId };
}

export function updateDoubleEliminationMatchScore(
  matches: MatchItem[],
  matchId: string,
  scoreA: number,
  scoreB: number,
  tieWinnerId?: string
): {
  matches: MatchItem[];
  championId: string | null;
  runnerUpId: string | null;
  thirdPlaceId: string | null;
} {
  const cloned = matches.map((m) => ({ ...m }));
  const target = cloned.find((m) => m.id === matchId);
  if (!target || !target.participantAId || !target.participantBId) {
    return { matches: cloned, championId: null, runnerUpId: null, thirdPlaceId: null };
  }

  target.scoreA = scoreA;
  target.scoreB = scoreB;

  if (scoreA > scoreB) {
    target.winnerId = target.participantAId;
    target.loserId = target.participantBId;
  } else if (scoreB > scoreA) {
    target.winnerId = target.participantBId;
    target.loserId = target.participantAId;
  } else if (tieWinnerId === target.participantAId || tieWinnerId === target.participantBId) {
    target.winnerId = tieWinnerId;
    target.loserId =
      tieWinnerId === target.participantAId ? target.participantBId : target.participantAId;
  } else {
    target.winnerId = null;
    target.loserId = null;
  }

  const podium = propagateDoubleElimination(cloned);
  return { matches: cloned, ...podium };
}

/* ============================================================================
   3. ROUND-ROBIN LEAGUE (Single or Double / رفت و برگشت)
   ============================================================================ */

export function generateLeagueSchedule(
  participants: TournamentParticipant[],
  shuffle = true,
  doubleRoundRobin = false,
  stage: MatchItem['stage'] = 'league',
  groupName?: string
): MatchItem[] {
  if (participants.length < 2) return [];
  const list: (TournamentParticipant | null)[] = shuffle
    ? shuffleArray(participants)
    : [...participants];

  if (list.length % 2 !== 0) {
    list.push(null);
  }

  const n = list.length;
  const totalRounds = n - 1;
  const half = n / 2;
  const matches: MatchItem[] = [];
  const prefix = groupName ? `grp-${groupName}` : 'lg';

  for (let round = 1; round <= totalRounds; round += 1) {
    let idxInRound = 0;
    for (let i = 0; i < half; i += 1) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a && b) {
        matches.push({
          id: `${prefix}-r${round}-${idxInRound}`,
          stage,
          groupName,
          round,
          matchIndex: idxInRound,
          participantAId: a.id,
          participantBId: b.id,
          scoreA: null,
          scoreB: null,
          winnerId: null,
        });
        idxInRound += 1;
      }
    }
    const last = list.pop()!;
    list.splice(1, 0, last);
  }

  if (doubleRoundRobin) {
    const returnLeg = matches.map((m) => ({
      ...m,
      id: `${prefix}-r${m.round + totalRounds}-${m.matchIndex}`,
      round: m.round + totalRounds,
      participantAId: m.participantBId,
      participantBId: m.participantAId,
    }));
    matches.push(...returnLeg);
  }

  return matches;
}

export function computeLeagueStandings(
  participants: TournamentParticipant[],
  matches: MatchItem[]
): StandingRow[] {
  const map = new Map<string, StandingRow>();
  for (const p of participants) {
    map.set(p.id, {
      participantId: p.id,
      name: p.name,
      classLabel: p.classLabel,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDiff: 0,
      points: 0,
    });
  }

  for (const m of matches) {
    if (
      !m.participantAId ||
      !m.participantBId ||
      m.scoreA === null ||
      m.scoreB === null
    ) {
      continue;
    }
    const rowA = map.get(m.participantAId);
    const rowB = map.get(m.participantBId);
    if (!rowA || !rowB) continue;

    rowA.played += 1;
    rowB.played += 1;
    rowA.goalsFor += m.scoreA;
    rowA.goalsAgainst += m.scoreB;
    rowB.goalsFor += m.scoreB;
    rowB.goalsAgainst += m.scoreA;

    if (m.scoreA > m.scoreB) {
      rowA.won += 1;
      rowA.points += 3;
      rowB.lost += 1;
    } else if (m.scoreB > m.scoreA) {
      rowB.won += 1;
      rowB.points += 3;
      rowA.lost += 1;
    } else {
      rowA.drawn += 1;
      rowB.drawn += 1;
      rowA.points += 1;
      rowB.points += 1;
    }
  }

  const rows = Array.from(map.values()).map((r) => ({
    ...r,
    goalDiff: r.goalsFor - r.goalsAgainst,
  }));

  return rows.sort(
    (a, b) =>
      b.points - a.points ||
      b.goalDiff - a.goalDiff ||
      b.goalsFor - a.goalsFor ||
      a.name.localeCompare(b.name, 'fa')
  );
}

/* ============================================================================
   4. GROUP STAGE + KNOCKOUT (World Cup / Futsal School Cup)
   ============================================================================ */

const GROUP_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export function generateGroupStage(
  participants: TournamentParticipant[],
  requestedGroups = 2
): { groups: TournamentGroup[]; matches: MatchItem[] } {
  const numGroups = Math.min(Math.max(requestedGroups, 2), Math.floor(participants.length / 2));
  const shuffled = shuffleArray(participants);
  const groups: TournamentGroup[] = Array.from({ length: numGroups }, (_, idx) => ({
    id: `group-${GROUP_LETTERS[idx] ?? idx + 1}`,
    name: `گروه ${GROUP_LETTERS[idx] ?? idx + 1}`,
    participantIds: [],
  }));

  shuffled.forEach((p, idx) => {
    groups[idx % numGroups].participantIds.push(p.id);
  });

  const pMap = new Map(participants.map((p) => [p.id, p]));
  const matches: MatchItem[] = [];

  for (const grp of groups) {
    const grpParticipants = grp.participantIds
      .map((id) => pMap.get(id))
      .filter((p): p is TournamentParticipant => Boolean(p));
    const grpMatches = generateLeagueSchedule(grpParticipants, false, false, 'group', grp.name);
    matches.push(...grpMatches);
  }

  return { groups, matches };
}

export function generateKnockoutFromGroups(
  participants: TournamentParticipant[],
  groups: TournamentGroup[],
  existingGroupMatches: MatchItem[]
): MatchItem[] {
  const pMap = new Map(participants.map((p) => [p.id, p]));
  const qualifiers: TournamentParticipant[] = [];

  // Cross-seed top 2 from each pair of groups: 1A vs 2B, 1B vs 2A, 1C vs 2D, 1D vs 2C
  const groupRankings = groups.map((g) => {
    const gParts = g.participantIds
      .map((id) => pMap.get(id))
      .filter((p): p is TournamentParticipant => Boolean(p));
    const gMatches = existingGroupMatches.filter(
      (m) => m.stage === 'group' && m.groupName === g.name
    );
    return computeLeagueStandings(gParts, gMatches);
  });

  for (let i = 0; i < groupRankings.length; i += 2) {
    const g1 = groupRankings[i];
    const g2 = groupRankings[i + 1];
    if (g1 && g2) {
      if (g1[0] && pMap.get(g1[0].participantId)) qualifiers.push(pMap.get(g1[0].participantId)!);
      if (g2[1] && pMap.get(g2[1].participantId)) qualifiers.push(pMap.get(g2[1].participantId)!);
      if (g2[0] && pMap.get(g2[0].participantId)) qualifiers.push(pMap.get(g2[0].participantId)!);
      if (g1[1] && pMap.get(g1[1].participantId)) qualifiers.push(pMap.get(g1[1].participantId)!);
    } else if (g1) {
      if (g1[0] && pMap.get(g1[0].participantId)) qualifiers.push(pMap.get(g1[0].participantId)!);
      if (g1[1] && pMap.get(g1[1].participantId)) qualifiers.push(pMap.get(g1[1].participantId)!);
    }
  }

  const { matches: koMatches } = generateKnockoutBracket(qualifiers, false, true);
  return [...existingGroupMatches.filter((m) => m.stage === 'group'), ...koMatches];
}

/* ============================================================================
   5. SWISS SYSTEM (Chess / Large Non-Elimination Tournaments + Buchholz)
   ============================================================================ */

export function computeSwissStandings(
  participants: TournamentParticipant[],
  matches: MatchItem[]
): SwissStandingRow[] {
  const map = new Map<string, SwissStandingRow>();
  const opponents = new Map<string, string[]>();

  for (const p of participants) {
    map.set(p.id, {
      participantId: p.id,
      name: p.name,
      classLabel: p.classLabel,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      points: 0,
      buchholz: 0,
      hadBye: false,
    });
    opponents.set(p.id, []);
  }

  for (const m of matches) {
    if (m.isBye && m.participantAId) {
      const rowA = map.get(m.participantAId);
      if (rowA) {
        rowA.points += 1;
        rowA.won += 1;
        rowA.played += 1;
        rowA.hadBye = true;
      }
      continue;
    }

    if (!m.participantAId || !m.participantBId || m.scoreA === null || m.scoreB === null) {
      continue;
    }

    const rowA = map.get(m.participantAId);
    const rowB = map.get(m.participantBId);
    if (!rowA || !rowB) continue;

    rowA.played += 1;
    rowB.played += 1;
    opponents.get(m.participantAId)?.push(m.participantBId);
    opponents.get(m.participantBId)?.push(m.participantAId);

    if (m.scoreA > m.scoreB) {
      rowA.won += 1;
      rowA.points += 1;
      rowB.lost += 1;
    } else if (m.scoreB > m.scoreA) {
      rowB.won += 1;
      rowB.points += 1;
      rowA.lost += 1;
    } else {
      rowA.drawn += 1;
      rowB.drawn += 1;
      rowA.points += 0.5;
      rowB.points += 0.5;
    }
  }

  // Compute Buchholz tie-breaker (sum of opponents' points)
  for (const row of map.values()) {
    const oppIds = opponents.get(row.participantId) ?? [];
    row.buchholz = oppIds.reduce((sum, oid) => sum + (map.get(oid)?.points ?? 0), 0);
  }

  return Array.from(map.values()).sort(
    (a, b) =>
      b.points - a.points ||
      b.buchholz - a.buchholz ||
      b.won - a.won ||
      a.name.localeCompare(b.name, 'fa')
  );
}

export function generateNextSwissRound(
  participants: TournamentParticipant[],
  existingMatches: MatchItem[],
  roundNumber: number
): MatchItem[] {
  const standings =
    roundNumber === 1
      ? shuffleArray(participants).map((p) => ({
          participantId: p.id,
          hadBye: false,
        }))
      : computeSwissStandings(participants, existingMatches);

  // Build set of already-played pairs
  const playedPairs = new Set<string>();
  for (const m of existingMatches) {
    if (m.participantAId && m.participantBId) {
      playedPairs.add(`${m.participantAId}::${m.participantBId}`);
      playedPairs.add(`${m.participantBId}::${m.participantAId}`);
    }
  }

  const pool = standings.map((s) => s.participantId);
  const newMatches: MatchItem[] = [];
  let matchIdx = 0;

  // If odd number of players, assign Bye to lowest-ranked player who hasn't had a Bye yet
  if (pool.length % 2 !== 0) {
    let byeIdx = pool.length - 1;
    for (let i = pool.length - 1; i >= 0; i -= 1) {
      if (!standings[i].hadBye) {
        byeIdx = i;
        break;
      }
    }
    const [byePlayerId] = pool.splice(byeIdx, 1);
    newMatches.push({
      id: `sw-r${roundNumber}-bye`,
      stage: 'swiss',
      round: roundNumber,
      matchIndex: 999,
      participantAId: byePlayerId,
      participantBId: null,
      scoreA: 1,
      scoreB: 0,
      winnerId: byePlayerId,
      isBye: true,
    });
  }

  // Greedy Swiss pairing avoiding rematches where possible
  const remaining = [...pool];
  while (remaining.length >= 2) {
    const playerA = remaining.shift()!;
    let partnerIdx = remaining.findIndex((cand) => !playedPairs.has(`${playerA}::${cand}`));
    if (partnerIdx === -1) partnerIdx = 0; // fallback if all remaining were played
    const [playerB] = remaining.splice(partnerIdx, 1);
    newMatches.push({
      id: `sw-r${roundNumber}-${matchIdx}`,
      stage: 'swiss',
      round: roundNumber,
      matchIndex: matchIdx,
      participantAId: playerA,
      participantBId: playerB,
      scoreA: null,
      scoreB: null,
      winnerId: null,
    });
    matchIdx += 1;
  }

  return [...existingMatches, ...newMatches];
}

/* ============================================================================
   6. INDIVIDUAL / CULTURAL / QURANIC SCORING
   ============================================================================ */

export function computeScoringRankings(
  participants: TournamentParticipant[],
  scores: ScoreEntry[]
): Array<{
  rank: number;
  participant: TournamentParticipant;
  score: number;
  judgeNote: string;
}> {
  const scoreMap = new Map(scores.map((s) => [s.participantId, s]));
  const combined = participants.map((p) => {
    const entry = scoreMap.get(p.id);
    return {
      participant: p,
      score: entry?.score ?? 0,
      judgeNote: entry?.judgeNote ?? '',
    };
  });

  combined.sort(
    (a, b) => b.score - a.score || a.participant.name.localeCompare(b.participant.name, 'fa')
  );

  let currentRank = 1;
  return combined.map((item, idx) => {
    if (idx > 0 && item.score < combined[idx - 1].score) {
      currentRank = idx + 1;
    }
    return { rank: currentRank, ...item };
  });
}
