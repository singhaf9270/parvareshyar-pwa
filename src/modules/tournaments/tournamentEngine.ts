import type {
  MatchItem,
  ScoreEntry,
  StandingRow,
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

/**
 * Generates a full Single-Elimination Knockout bracket for N >= 2 participants.
 * Automatically pads to next power of 2 with Bye slots and advances Bye winners to Round 2.
 */
export function generateKnockoutBracket(
  participants: TournamentParticipant[],
  shuffle = true
): { matches: MatchItem[]; orderedParticipants: TournamentParticipant[] } {
  if (participants.length < 2) {
    return { matches: [], orderedParticipants: participants };
  }

  const ordered = shuffle ? shuffleArray(participants) : [...participants];
  let bracketSize = 2;
  while (bracketSize < ordered.length) bracketSize *= 2;

  const totalRounds = Math.log2(bracketSize);
  const matches: MatchItem[] = [];

  // Build empty matches for all rounds
  for (let r = 1; r <= totalRounds; r += 1) {
    const count = bracketSize / Math.pow(2, r);
    for (let i = 0; i < count; i += 1) {
      matches.push({
        id: `m-r${r}-${i}`,
        round: r,
        matchIndex: i,
        participantAId: null,
        participantBId: null,
        scoreA: null,
        scoreB: null,
        winnerId: null,
        isBye: false,
      });
    }
  }

  // Distribute participants into Round 1 minimizing double-byes
  const r1Matches = matches.filter((m) => m.round === 1);
  const numByes = bracketSize - ordered.length;
  let pIdx = 0;

  for (let i = 0; i < r1Matches.length; i += 1) {
    const m = r1Matches[i];
    m.participantAId = ordered[pIdx++]?.id ?? null;
    if (i < r1Matches.length - numByes) {
      m.participantBId = ordered[pIdx++]?.id ?? null;
    } else {
      // Bye slot: participant A auto-advances
      m.participantBId = null;
      m.isBye = true;
      m.winnerId = m.participantAId;
    }
  }

  // Propagate Round 1 Bye winners into Round 2
  propagateKnockoutWinners(matches);

  return { matches, orderedParticipants: ordered };
}

function propagateKnockoutWinners(matches: MatchItem[]): string | null {
  const maxRound = Math.max(...matches.map((m) => m.round), 1);

  for (let r = 1; r < maxRound; r += 1) {
    const currentRound = matches.filter((m) => m.round === r);
    for (const m of currentRound) {
      const nextMatchIndex = Math.floor(m.matchIndex / 2);
      const nextMatch = matches.find(
        (nm) => nm.round === r + 1 && nm.matchIndex === nextMatchIndex
      );
      if (!nextMatch) continue;

      const isSlotA = m.matchIndex % 2 === 0;
      const prevSlotVal = isSlotA ? nextMatch.participantAId : nextMatch.participantBId;

      if (prevSlotVal !== m.winnerId) {
        if (isSlotA) nextMatch.participantAId = m.winnerId;
        else nextMatch.participantBId = m.winnerId;
        // Reset downstream score if participant changed
        nextMatch.scoreA = null;
        nextMatch.scoreB = null;
        nextMatch.winnerId = null;
      }
    }
  }

  const finalMatch = matches.find((m) => m.round === maxRound && m.matchIndex === 0);
  return finalMatch?.winnerId ?? null;
}

export function updateKnockoutMatchScore(
  matches: MatchItem[],
  matchId: string,
  scoreA: number,
  scoreB: number,
  tieWinnerId?: string
): { matches: MatchItem[]; championId: string | null } {
  const cloned = matches.map((m) => ({ ...m }));
  const target = cloned.find((m) => m.id === matchId);
  if (!target || !target.participantAId || !target.participantBId) {
    return { matches: cloned, championId: null };
  }

  target.scoreA = scoreA;
  target.scoreB = scoreB;

  if (scoreA > scoreB) {
    target.winnerId = target.participantAId;
  } else if (scoreB > scoreA) {
    target.winnerId = target.participantBId;
  } else if (tieWinnerId === target.participantAId || tieWinnerId === target.participantBId) {
    target.winnerId = tieWinnerId;
  } else {
    target.winnerId = null;
  }

  const championId = propagateKnockoutWinners(cloned);
  return { matches: cloned, championId };
}

/**
 * Generates a balanced Round-Robin League schedule using the standard circle method.
 */
export function generateLeagueSchedule(
  participants: TournamentParticipant[],
  shuffle = true
): MatchItem[] {
  if (participants.length < 2) return [];
  const list: (TournamentParticipant | null)[] = shuffle
    ? shuffleArray(participants)
    : [...participants];

  if (list.length % 2 !== 0) {
    list.push(null); // Bye marker
  }

  const n = list.length;
  const totalRounds = n - 1;
  const half = n / 2;
  const matches: MatchItem[] = [];

  for (let round = 1; round <= totalRounds; round += 1) {
    let idxInRound = 0;
    for (let i = 0; i < half; i += 1) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a && b) {
        matches.push({
          id: `lg-r${round}-${idxInRound}`,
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
    // Rotate all except index 0
    const last = list.pop()!;
    list.splice(1, 0, last);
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

  combined.sort((a, b) => b.score - a.score || a.participant.name.localeCompare(b.participant.name, 'fa'));

  let currentRank = 1;
  return combined.map((item, idx) => {
    if (idx > 0 && item.score < combined[idx - 1].score) {
      currentRank = idx + 1;
    }
    return { rank: currentRank, ...item };
  });
}
