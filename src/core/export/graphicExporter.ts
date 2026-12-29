import { formatJalaliReadable, toPersianDigits } from '../jalali/jalali';
import type { Tournament } from '../types';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCanvasHeader(
  ctx: CanvasRenderingContext2D,
  width: number,
  title: string,
  subtitle: string,
  schoolName: string
) {
  const grad = ctx.createLinearGradient(0, 0, width, 210);
  grad.addColorStop(0, '#0f766e');
  grad.addColorStop(0.55, '#115e59');
  grad.addColorStop(1, '#134e4a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, 210);

  // Subtle decorative arcs
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(140, 100, 150, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(width - 120, 180, 190, 0, Math.PI * 2);
  ctx.stroke();

  // Gold accent bar
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 204, width, 6);

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';

  ctx.fillStyle = '#fde68a';
  ctx.font = '600 24px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText(schoolName || 'معاونت پرورشی مدرسه', width / 2, 58);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText(title, width / 2, 122);

  ctx.fillStyle = '#ccfbf1';
  ctx.font = '500 22px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText(subtitle, width / 2, 170);
}

function drawCanvasFooter(ctx: CanvasRenderingContext2D, width: number, height: number, dateStr: string) {
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, height - 64, width, 64);
  ctx.fillStyle = '#475569';
  ctx.font = '500 18px Vazirmatn, Tahoma, sans-serif';
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillText(`تاریخ صدور: ${formatJalaliReadable(dateStr)}`, width - 48, height - 25);
  ctx.textAlign = 'left';
  ctx.fillText('تولید شده توسط سامانه پرورشیار', 48, height - 25);
}

export async function exportKnockoutBracketPNG(
  tournament: Tournament,
  schoolName: string
): Promise<Blob> {
  const koMatches = tournament.matches.filter(
    (m) => !m.stage || m.stage === 'knockout' || m.stage === 'winners'
  );
  const rounds = Array.from(new Set(koMatches.map((m) => m.round))).sort((a, b) => a - b);
  const roundCount = Math.max(rounds.length, 1);
  const firstRoundMatches = koMatches.filter((m) => m.round === 1).length || 2;

  const width = Math.max(1280, roundCount * 330 + 180);
  const height = Math.max(820, firstRoundMatches * 135 + 340);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  drawCanvasHeader(
    ctx,
    width,
    tournament.title,
    `جدول رسمی مسابقات حذفی • شروع: ${formatJalaliReadable(tournament.startDate)}`,
    schoolName
  );

  const pMap = new Map(tournament.participants.map((p) => [p.id, p]));
  const areaTop = 250;
  const areaHeight = height - 340;
  const colWidth = (width - 120) / roundCount;
  const boxW = Math.min(250, colWidth - 52);
  const boxH = 82;

  const getRoundName = (r: number) => {
    const remaining = roundCount - r;
    if (remaining === 0) return 'فینال';
    if (remaining === 1) return 'نیمه‌نهایی';
    if (remaining === 2) return 'یک‌چهارم نهایی';
    return `دور ${toPersianDigits(r)}`;
  };

  // Draw from right (Round 1) to left (Final) for natural Persian RTL flow!
  const centers: Record<string, { xLeft: number; xRight: number; y: number }> = {};

  rounds.forEach((roundNum, rIdx) => {
    const roundMatches = koMatches
      .filter((m) => m.round === roundNum)
      .sort((a, b) => a.matchIndex - b.matchIndex);

    // Right-to-left column X
    const colX = width - 60 - (rIdx + 1) * colWidth + (colWidth - boxW) / 2;

    // Column Header Pill
    ctx.fillStyle = rIdx === roundCount - 1 ? '#fef3c7' : '#e2e8f0';
    roundRect(ctx, colX + 20, areaTop - 16, boxW - 40, 34, 17);
    ctx.fill();
    ctx.fillStyle = rIdx === roundCount - 1 ? '#92400e' : '#334155';
    ctx.font = '700 17px Vazirmatn, Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(getRoundName(roundNum), colX + boxW / 2, areaTop + 7);

    const slotH = areaHeight / Math.max(roundMatches.length, 1);

    roundMatches.forEach((match, idx) => {
      const cy = areaTop + 36 + slotH * idx + slotH / 2;
      const y = cy - boxH / 2;
      centers[`${roundNum}-${idx}`] = { xLeft: colX, xRight: colX + boxW, y: cy };

      // Connector lines from previous round
      if (rIdx > 0) {
        const prevA = centers[`${roundNum - 1}-${idx * 2}`];
        const prevB = centers[`${roundNum - 1}-${idx * 2 + 1}`];
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2.5;
        const midX = colX + boxW + (colWidth - boxW) / 2;
        if (prevA && prevB) {
          ctx.beginPath();
          ctx.moveTo(prevA.xLeft, prevA.y);
          ctx.lineTo(midX, prevA.y);
          ctx.lineTo(midX, prevB.y);
          ctx.lineTo(prevB.xLeft, prevB.y);
          ctx.moveTo(midX, cy);
          ctx.lineTo(colX + boxW, cy);
          ctx.stroke();
        }
      }

      // Match card shadow & border
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, colX, y, boxW, boxH, 12);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = match.winnerId ? '#0d9488' : '#cbd5e1';
      ctx.lineWidth = match.winnerId ? 2.5 : 1.5;
      roundRect(ctx, colX, y, boxW, boxH, 12);
      ctx.stroke();

      // Divider
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(colX + 8, cy);
      ctx.lineTo(colX + boxW - 8, cy);
      ctx.stroke();

      const pA = match.participantAId ? pMap.get(match.participantAId)?.name ?? 'نامشخص' : (match.isBye ? 'استراحت' : 'در انتظار...');
      const pB = match.participantBId ? pMap.get(match.participantBId)?.name ?? 'نامشخص' : (match.isBye ? 'استراحت' : 'در انتظار...');

      const drawSlot = (name: string, score: number | null, isWinner: boolean, topY: number) => {
        if (isWinner) {
          ctx.fillStyle = 'rgba(20, 184, 166, 0.12)';
          roundRect(ctx, colX + 3, topY + 2, boxW - 6, boxH / 2 - 4, 8);
          ctx.fill();
        }
        ctx.direction = 'rtl';
        ctx.textAlign = 'right';
        ctx.fillStyle = isWinner ? '#0f766e' : '#1e293b';
        ctx.font = `${isWinner ? '700' : '500'} 16px Vazirmatn, Tahoma, sans-serif`;
        const clipped = name.length > 18 ? `${name.slice(0, 17)}…` : name;
        ctx.fillText(clipped, colX + boxW - 14, topY + 27);

        if (score !== null && score !== undefined) {
          ctx.textAlign = 'left';
          ctx.fillStyle = isWinner ? '#0f766e' : '#64748b';
          ctx.font = '800 17px Vazirmatn, Tahoma, sans-serif';
          ctx.fillText(toPersianDigits(score), colX + 14, topY + 27);
        }
      };

      drawSlot(pA, match.scoreA, Boolean(match.winnerId && match.winnerId === match.participantAId), y);
      drawSlot(pB, match.scoreB, Boolean(match.winnerId && match.winnerId === match.participantBId), cy);
    });
  });

  // Champion banner if decided
  if (tournament.championId) {
    const champ = pMap.get(tournament.championId);
    if (champ) {
      const bw = 420;
      const bx = (width - bw) / 2;
      const by = height - 138;
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      roundRect(ctx, bx, by, bw, 56, 16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.font = '800 22px Vazirmatn, Tahoma, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`قهرمان مسابقات: ${champ.name}`, width / 2, by + 36);
    }
  }

  drawCanvasFooter(ctx, width, height, tournament.startDate);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('خطا در تولید تصویر جدول'));
    }, 'image/png');
  });
}

export async function exportStandingsPosterPNG(
  tournament: Tournament,
  rows: { rank: number; name: string; sub?: string; primaryStat: string; secondaryStat?: string }[],
  subtitle: string,
  schoolName: string
): Promise<Blob> {
  const width = 1080;
  const height = Math.max(1080, 420 + rows.length * 68 + 120);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  drawCanvasHeader(ctx, width, tournament.title, subtitle, schoolName);

  // Top 3 Podium Cards
  const top3 = rows.slice(0, 3);
  if (top3.length > 0) {
    const podiumColors = [
      { bg: '#fef3c7', border: '#f59e0b', badge: '#d97706', label: 'مقام اول' },
      { bg: '#f1f5f9', border: '#94a3b8', badge: '#475569', label: 'مقام دوم' },
      { bg: '#ffedd5', border: '#fb923c', badge: '#c2410c', label: 'مقام سوم' },
    ];
    const cardW = 300;
    const gap = 30;
    const totalW = top3.length * cardW + (top3.length - 1) * gap;
    const startX = (width - totalW) / 2;

    top3.forEach((item, idx) => {
      const style = podiumColors[idx];
      const x = startX + (top3.length - 1 - idx) * (cardW + gap);
      const y = 242;
      ctx.fillStyle = style.bg;
      ctx.strokeStyle = style.border;
      ctx.lineWidth = 2.5;
      roundRect(ctx, x, y, cardW, 132, 18);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = style.badge;
      roundRect(ctx, x + cardW / 2 - 55, y + 14, 110, 30, 15);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 16px Vazirmatn, Tahoma, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(style.label, x + cardW / 2, y + 35);

      ctx.fillStyle = '#0f172a';
      ctx.font = '800 22px Vazirmatn, Tahoma, sans-serif';
      ctx.fillText(item.name.slice(0, 20), x + cardW / 2, y + 78);

      ctx.fillStyle = '#475569';
      ctx.font = '600 17px Vazirmatn, Tahoma, sans-serif';
      ctx.fillText(item.primaryStat, x + cardW / 2, y + 110);
    });
  }

  // Full ranked table
  const tableTop = 408;
  const tableX = 64;
  const tableW = width - 128;

  ctx.fillStyle = '#0f766e';
  roundRect(ctx, tableX, tableTop, tableW, 52, 12);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px Vazirmatn, Tahoma, sans-serif';
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillText('رتبه', tableX + tableW - 24, tableTop + 33);
  ctx.fillText('نام شرکت‌کننده / تیم', tableX + tableW - 110, tableTop + 33);
  ctx.textAlign = 'left';
  ctx.fillText('امتیاز / آمار', tableX + 28, tableTop + 33);

  rows.forEach((row, i) => {
    const ry = tableTop + 62 + i * 58;
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#f1f5f9';
    roundRect(ctx, tableX, ry, tableW, 50, 10);
    ctx.fill();

    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = i < 3 ? '#0f766e' : '#334155';
    ctx.font = '800 19px Vazirmatn, Tahoma, sans-serif';
    ctx.fillText(toPersianDigits(row.rank), tableX + tableW - 34, ry + 32);

    ctx.fillStyle = '#0f172a';
    ctx.font = '700 18px Vazirmatn, Tahoma, sans-serif';
    ctx.fillText(`${row.name}${row.sub ? ` (${row.sub})` : ''}`, tableX + tableW - 110, ry + 32);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f766e';
    ctx.font = '700 17px Vazirmatn, Tahoma, sans-serif';
    ctx.fillText(
      row.secondaryStat ? `${row.primaryStat}  •  ${row.secondaryStat}` : row.primaryStat,
      tableX + 28,
      ry + 32
    );
  });

  drawCanvasFooter(ctx, width, height, tournament.startDate);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('خطا در تولید پوستر رتبه‌بندی'));
    }, 'image/png');
  });
}

export interface CertificateRenderOptions {
  schoolName: string;
  recipientName: string;
  classLabel?: string;
  title: string;
  reason: string;
  rankLabel?: string;
  date: string;
  deputyName: string;
  principalName: string;
  theme: 'emerald' | 'gold' | 'navy';
}

export async function renderCertificateToCanvas(
  canvas: HTMLCanvasElement,
  opts: CertificateRenderOptions
): Promise<void> {
  const width = 1754; // A4 landscape high-res ratio
  const height = 1240;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const palettes = {
    emerald: { primary: '#0f766e', dark: '#115e59', accent: '#d97706', bg: '#fcfdfb', tint: '#f0fdfa' },
    gold: { primary: '#92400e', dark: '#78350f', accent: '#d97706', bg: '#fffdf7', tint: '#fef3c7' },
    navy: { primary: '#1e3a8a', dark: '#172554', accent: '#0284c7', bg: '#f8fafc', tint: '#eff6ff' },
  };
  const p = palettes[opts.theme];

  // Background paper
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, width, height);

  // Outer ornate frame
  ctx.strokeStyle = p.primary;
  ctx.lineWidth = 18;
  ctx.strokeRect(44, 44, width - 88, height - 88);

  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(70, 70, width - 140, height - 140);

  // Corner diamonds
  const corners = [
    [70, 70],
    [width - 70, 70],
    [70, height - 70],
    [width - 70, height - 70],
  ];
  ctx.fillStyle = p.accent;
  corners.forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 22);
    ctx.lineTo(cx + 22, cy);
    ctx.lineTo(cx, cy + 22);
    ctx.lineTo(cx - 22, cy);
    ctx.closePath();
    ctx.fill();
  });

  // Top Header Ribbon
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';

  ctx.fillStyle = p.primary;
  ctx.font = '700 32px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText('بسمه تعالی', width / 2, 160);

  ctx.fillStyle = '#475569';
  ctx.font = '600 28px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText(opts.schoolName || 'معاونت پرورشی مدرسه', width / 2, 218);

  // Main Banner
  ctx.fillStyle = p.tint;
  roundRect(ctx, width / 2 - 260, 265, 520, 96, 48);
  ctx.fill();
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = p.dark;
  ctx.font = '900 56px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText('لوح تقدیر', width / 2, 332);

  // Recipient
  ctx.fillStyle = '#334155';
  ctx.font = '600 32px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText('دانش‌آموز گرامی و افتخارآفرین', width / 2, 450);

  ctx.fillStyle = p.primary;
  ctx.font = '900 54px Vazirmatn, Tahoma, sans-serif';
  const recipientLine = opts.classLabel
    ? `${opts.recipientName} (${opts.classLabel})`
    : opts.recipientName || 'نام دانش‌آموز';
  ctx.fillText(recipientLine, width / 2, 535);

  if (opts.rankLabel) {
    ctx.fillStyle = p.accent;
    ctx.font = '800 34px Vazirmatn, Tahoma, sans-serif';
    ctx.fillText(`★  ${opts.rankLabel} — ${opts.title}  ★`, width / 2, 610);
  } else {
    ctx.fillStyle = p.accent;
    ctx.font = '800 34px Vazirmatn, Tahoma, sans-serif';
    ctx.fillText(opts.title, width / 2, 610);
  }

  // Multi-line body text wrapping
  ctx.fillStyle = '#1e293b';
  ctx.font = '500 30px Vazirmatn, Tahoma, sans-serif';
  const bodyText =
    opts.reason ||
    'بدین‌وسیله از تلاش‌های ارزشمند، تعهد اخلاقی و مشارکت فعال شما در برنامه‌های پرورشی و فرهنگی آموزشگاه صمیمانه تقدیر و تشکر می‌گردد. توفیق روزافزون شما را در تمامی مراحل زندگی از خداوند متعال خواستاریم.';

  const words = bodyText.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > width - 360) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  lines.slice(0, 4).forEach((line, idx) => {
    ctx.fillText(line, width / 2, 705 + idx * 54);
  });

  // Date & Signatures
  ctx.fillStyle = '#64748b';
  ctx.font = '600 24px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText(`تاریخ صدور: ${formatJalaliReadable(opts.date)}`, width / 2, 975);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 26px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText(opts.deputyName || 'معاون پرورشی آموزشگاه', width - 410, 1070);
  ctx.fillText(opts.principalName || 'مدیریت آموزشگاه', 410, 1070);

  ctx.fillStyle = '#64748b';
  ctx.font = '500 20px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText('امضا و مهر معاونت پرورشی', width - 410, 1110);
  ctx.fillText('امضا و مهر مدیریت مدرسه', 410, 1110);
}

export async function exportCertificatePNG(opts: CertificateRenderOptions): Promise<Blob> {
  const canvas = document.createElement('canvas');
  await renderCertificateToCanvas(canvas, opts);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('خطا در تولید فایل تصویر لوح تقدیر'));
    }, 'image/png');
  });
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function shareOrDownloadImage(blob: Blob, fileName: string, title: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({ title, files: [file] });
      return 'shared';
    } catch {
      // User cancelled or failed -> fallback to download
    }
  }
  downloadBlob(blob, fileName);
  return 'downloaded';
}
export async function exportLeagueStandingsPosterPNG(options: {
  title: string;
  subtitle: string;
  schoolName: string;
  dateStr: string;
  rows: { rank: number; name: string; sub?: string; primaryStat: string; secondaryStat?: string }[];
}): Promise<Blob> {
  const pseudoTournament: Tournament = {
    id: 'league-poster',
    title: options.title,
    category: 'cultural',
    format: 'scoring',
    status: 'active',
    startDate: options.dateStr,
    isTeamBased: true,
    participants: [],
    matches: [],
    scores: [],
    createdAt: '',
    updatedAt: '',
  };
  return exportStandingsPosterPNG(pseudoTournament, options.rows, options.subtitle, options.schoolName);
}
