import { formatJalaliReadable, getTodayJalaliString } from '../jalali/jalali';

export function openPrintableReport(options: {
  title: string;
  schoolName: string;
  subtitle?: string;
  bodyHtml: string;
  landscape?: boolean;
}): void {
  const win = window.open('', '_blank', 'width=960,height=720');
  if (!win) {
    window.print();
    return;
  }

  const today = formatJalaliReadable(getTodayJalaliString());
  const html = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${options.title}</title>
  <link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 ${options.landscape ? 'landscape' : 'portrait'}; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Vazirmatn', Tahoma, sans-serif;
      color: #0f172a;
      background: #fff;
      margin: 0;
      padding: 20px;
      line-height: 1.75;
    }
    .header {
      border-bottom: 3px solid #0f766e;
      padding-bottom: 14px;
      margin-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .header h1 { margin: 0 0 4px 0; font-size: 20px; color: #0f766e; }
    .header .sub { font-size: 13px; color: #475569; }
    .meta { text-align: left; font-size: 12px; color: #475569; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; }
    th { background: #f0fdfa; color: #0f766e; font-weight: 700; }
    tr:nth-child(even) td { background: #f8fafc; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px; text-align: center; background: #f8fafc; }
    .kpi .v { font-size: 20px; font-weight: 800; color: #0f766e; }
    .kpi .l { font-size: 11px; color: #64748b; }
    .footer { margin-top: 32px; border-top: 1px dashed #cbd5e1; padding-top: 12px; display: flex; justify-content: space-between; font-size: 12px; color: #475569; }
    @media print {
      .no-print { display: none !important; }
      body { padding: 0; }
    }
    .print-bar {
      margin-bottom: 16px;
      padding: 10px 14px;
      background: #f0fdfa;
      border: 1px solid #99f6e4;
      border-radius: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .print-btn {
      background: #0f766e;
      color: #fff;
      border: none;
      padding: 8px 18px;
      border-radius: 8px;
      font-family: inherit;
      font-weight: 600;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div class="print-bar no-print">
    <span>پیش‌نمایش چاپ و خروجی PDF — برای ذخیره PDF در پنجره چاپ گزینه Save as PDF را انتخاب کنید.</span>
    <button class="print-btn" onclick="window.print()">چاپ / ذخیره PDF</button>
  </div>
  <div class="header">
    <div>
      <h1>${options.title}</h1>
      <div class="sub">${options.schoolName}${options.subtitle ? ` — ${options.subtitle}` : ''}</div>
    </div>
    <div class="meta">
      <div>تاریخ گزارش: ${today}</div>
      <div>سامانه پرورشیار</div>
    </div>
  </div>
  ${options.bodyHtml}
  <div class="footer">
    <span>امضا و مهر معاونت پرورشی</span>
    <span>امضا و مهر مدیریت آموزشگاه</span>
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}
