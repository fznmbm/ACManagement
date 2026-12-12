// lib/utils/pdfExport.ts
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatDate } from "./helpers";

// PDF styling constants
const COLORS = {
  primary: [34, 197, 94] as [number, number, number],
  secondary: [107, 114, 128] as [number, number, number],
  success: [34, 197, 94] as [number, number, number],
  danger: [239, 68, 68] as [number, number, number],
  warning: [249, 115, 22] as [number, number, number],
  light: [243, 244, 246] as [number, number, number],
  purple: [147, 51, 234] as [number, number, number],
  yellow: [234, 179, 8] as [number, number, number],
  info: [59, 130, 246] as [number, number, number],
  // Brand chrome (the madrasa's emerald) + a dark ink for body text, so printed
  // tables read crisply rather than in pale grey.
  brand: [17, 106, 76] as [number, number, number],
  ink: [31, 41, 55] as [number, number, number],
  muted: [163, 163, 163] as [number, number, number],
};

// Centre name shown on every report header. Hardcoded for now (was the generic
// "Attendance & Curriculum System"); wire to Centre Settings later if desired.
const ORG_NAME = "Al Hikmah Institute Crawley";

/**
 * Initialize PDF with a branded emerald header: centre name + report title.
 */
function initializePDF(title: string): jsPDF {
  const doc = new jsPDF();

  // Header band in the brand emerald
  doc.setFillColor(...COLORS.brand);
  doc.rect(0, 0, 210, 38, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont("helvetica", "bold");
  doc.text(ORG_NAME, 105, 18, { align: "center" });

  doc.setFontSize(14);
  doc.setFont("helvetica", "normal");
  doc.text(title, 105, 29, { align: "center" });

  // Reset text color
  doc.setTextColor(0, 0, 0);

  return doc;
}

/**
 * Add footer to PDF
 */
function addFooter(doc: jsPDF, pageNumber: number, totalPages: number) {
  const pageHeight = doc.internal.pageSize.height;

  doc.setFontSize(8);
  doc.setTextColor(...COLORS.secondary);
  doc.text(`Page ${pageNumber} of ${totalPages}`, 105, pageHeight - 10, {
    align: "center",
  });
  doc.text(
    `Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`,
    105,
    pageHeight - 5,
    { align: "center" }
  );
}

/**
 * Export Attendance Report to PDF
 */
export function exportAttendanceToPDF(data: {
  records: any[];
  statistics: any;
  filters?: any;
}) {
  const doc = initializePDF("Attendance Report");

  let yPos = 50;

  // Report Information
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");

  if (data.filters) {
    doc.text("Report Filters:", 20, yPos);
    yPos += 6;

    if (data.filters.class_name) {
      doc.text(`Class: ${data.filters.class_name}`, 25, yPos);
      yPos += 5;
    }
    if (data.filters.student_name) {
      doc.text(`Student: ${data.filters.student_name}`, 25, yPos);
      yPos += 5;
    }
    if (data.filters.from_date && data.filters.to_date) {
      doc.text(
        `Date Range: ${formatDate(data.filters.from_date)} to ${formatDate(
          data.filters.to_date
        )}`,
        25,
        yPos
      );
      yPos += 5;
    }
    yPos += 5;
  }

  // Statistics Summary
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Summary Statistics", 20, yPos);
  yPos += 8;

  // Statistics boxes
  const stats = [
    {
      label: "Total Records",
      value: data.statistics.total,
      color: COLORS.secondary,
    },
    {
      // Present = attended (a late pupil still turned up): present + late.
      label: "Present",
      value:
        data.statistics.attended ??
        data.statistics.present + (data.statistics.late || 0),
      color: COLORS.success,
    },
    { label: "Absent", value: data.statistics.absent, color: COLORS.danger },
    { label: "Late", value: data.statistics.late, color: COLORS.warning },
  ];

  let xPos = 20;
  stats.forEach((stat, index) => {
    doc.setFillColor(...stat.color);
    doc.rect(xPos, yPos, 42, 20, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text(String(stat.value), xPos + 21, yPos + 10, { align: "center" });

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text(stat.label, xPos + 21, yPos + 16, { align: "center" });

    xPos += 45;
  });

  // Attendance definition — late pupils count as attended.
  if (data.statistics.rate != null) {
    doc.setTextColor(...COLORS.ink);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    let caption = `Attendance rate: ${data.statistics.rate}%  (Present incl. late ÷ Total)`;
    if (data.statistics.punctuality != null) {
      caption += `      On time: ${data.statistics.punctuality}%`;
    }
    doc.text(caption, 20, yPos + 27);
  }

  yPos += 34;

  // Attendance Records Table
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Attendance Records", 20, yPos);
  yPos += 5;

  const tableData = data.records.map((record) => [
    formatDate(record.date, "short"),
    record.students
      ? `${record.students.first_name} ${record.students.last_name}`
      : "N/A",
    record.students?.student_number || "N/A",
    record.classes?.name || "N/A",
    record.status,
    record.notes || "-",
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [["Date", "Student", "Student #", "Class", "Status", "Notes"]],
    body: tableData,
    theme: "striped",
    headStyles: {
      fillColor: COLORS.primary,
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    styles: {
      fontSize: 9,
      cellPadding: 3,
    },
    columnStyles: {
      0: { cellWidth: 25 },
      1: { cellWidth: 35 },
      2: { cellWidth: 25 },
      3: { cellWidth: 35 },
      4: { cellWidth: 20 },
      5: { cellWidth: 45 },
    },
    didDrawPage: (data) => {
      // Add footer to each page
      const pageCount = doc.getNumberOfPages();
      addFooter(doc, data.pageNumber, pageCount);
    },
  });

  // Save PDF
  doc.save(`attendance-report-${new Date().toISOString().split("T")[0]}.pdf`);
}

/**
 * Export Attendance SUMMARY Report to PDF — the meeting-friendly shape.
 * Stat boxes (incl. Excused + Sick) plus one row per student with their
 * attendance rate. No per-record log. Use exportAttendanceToPDF for the
 * full detailed ledger.
 */
export function exportAttendanceSummaryToPDF(data: {
  statistics: {
    total: number;
    present: number;
    absent: number;
    late: number;
    excused: number;
    sick: number;
    attended?: number;
    rate: number;
    punctuality?: number;
  };
  students: Array<{
    name: string;
    number: string;
    present: number;
    absent: number;
    late: number;
    excused: number;
    sick: number;
    total: number;
  }>;
  filters?: any;
}) {
  const doc = initializePDF("Attendance Summary");

  let yPos = 50;

  // Report Information
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");

  if (data.filters) {
    doc.text("Report Filters:", 20, yPos);
    yPos += 6;

    if (data.filters.class_name) {
      doc.text(`Class: ${data.filters.class_name}`, 25, yPos);
      yPos += 5;
    }
    if (data.filters.from_date && data.filters.to_date) {
      doc.text(
        `Date Range: ${formatDate(data.filters.from_date)} to ${formatDate(
          data.filters.to_date
        )}`,
        25,
        yPos
      );
      yPos += 5;
    }
    yPos += 5;
  }

  // Statistics Summary
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Summary Statistics", 20, yPos);
  yPos += 8;

  const stats = [
    {
      label: "Attendance",
      value: `${data.statistics.rate}%`,
      color: COLORS.brand,
    },
    {
      // Present = attended (a late pupil still turned up): present + late.
      label: "Present",
      value:
        data.statistics.attended ??
        data.statistics.present + data.statistics.late,
      color: COLORS.success,
    },
    { label: "Late", value: data.statistics.late, color: COLORS.warning },
    { label: "Absent", value: data.statistics.absent, color: COLORS.danger },
    {
      label: "Excused",
      value: data.statistics.excused,
      color: COLORS.info,
    },
    { label: "Sick", value: data.statistics.sick, color: COLORS.purple },
  ];

  // Six boxes across the printable width (170mm between 20mm margins).
  const boxWidth = 27;
  const step = 28.3;
  let xPos = 20;
  stats.forEach((stat) => {
    doc.setFillColor(...stat.color);
    doc.rect(xPos, yPos, boxWidth, 20, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.text(String(stat.value), xPos + boxWidth / 2, yPos + 10, {
      align: "center",
    });

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text(stat.label, xPos + boxWidth / 2, yPos + 16, { align: "center" });

    xPos += step;
  });

  // Context caption under the boxes
  doc.setTextColor(...COLORS.ink);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  let caption = `Total records: ${data.statistics.total}`;
  if (data.statistics.punctuality != null) {
    caption += `      On time: ${data.statistics.punctuality}%`;
  }
  doc.text(caption, 20, yPos + 27);

  yPos += 34;

  // Per-student summary table
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Student Attendance Summary", 20, yPos);
  yPos += 5;

  const tableData = data.students.map((s) => {
    // Present = attended (a late pupil still turned up): present + late.
    const attended = s.present + s.late;
    const rate = s.total > 0 ? Math.round((attended / s.total) * 100) : 0;
    // Of the days attended, the share on time.
    const onTime = attended > 0 ? Math.round((s.present / attended) * 100) : 0;
    return [
      s.name,
      s.number || "-",
      attended,
      s.absent,
      s.late,
      s.excused,
      s.sick,
      s.total,
      `${rate}%`,
      `${onTime}%`,
    ];
  });

  autoTable(doc, {
    startY: yPos,
    margin: { left: 16, right: 12 },
    head: [
      [
        "Student",
        "Student #",
        "Present",
        "Absent",
        "Late",
        "Excused",
        "Sick",
        "Total",
        "Rate",
        "On time",
      ],
    ],
    body: tableData,
    theme: "striped",
    headStyles: {
      fillColor: COLORS.brand,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.5,
      halign: "center",
      valign: "middle",
    },
    styles: {
      fontSize: 8,
      cellPadding: 2.2,
      textColor: COLORS.ink,
      overflow: "linebreak",
    },
    columnStyles: {
      0: { cellWidth: 44, halign: "left" },
      1: { cellWidth: 18, halign: "left" },
      2: { cellWidth: 14, halign: "center" },
      3: { cellWidth: 14, halign: "center" },
      4: { cellWidth: 12, halign: "center" },
      5: { cellWidth: 16, halign: "center" },
      6: { cellWidth: 12, halign: "center" },
      7: { cellWidth: 13, halign: "center", fontStyle: "bold" },
      8: { cellWidth: 15, halign: "center", fontStyle: "bold" },
      9: { cellWidth: 15, halign: "center", fontStyle: "bold" },
    },
    // Quieten the zero-noise (absence columns) and colour-code the rates so the
    // low attenders / poor timekeepers are instantly visible on a printed sheet.
    didParseCell: (d) => {
      if (d.section !== "body") return;
      const col = d.column.index;
      // Absent / Late / Excused / Sick: show a muted dash instead of "0"
      if ((col === 3 || col === 4 || col === 5 || col === 6) && d.cell.raw === 0) {
        d.cell.text = ["–"];
        d.cell.styles.textColor = COLORS.muted;
      }
      // Attendance Rate column: green ≥90, amber 75–89, red < 75
      if (col === 8) {
        const pct = parseInt(String(d.cell.raw).replace("%", ""), 10);
        if (!Number.isNaN(pct)) {
          d.cell.styles.textColor =
            pct >= 90 ? COLORS.brand : pct >= 75 ? COLORS.warning : COLORS.danger;
        }
      }
      // On-time column: amber when below 100% (i.e. some lateness), else muted
      if (col === 9) {
        const pct = parseInt(String(d.cell.raw).replace("%", ""), 10);
        d.cell.styles.textColor = pct >= 100 ? COLORS.muted : COLORS.warning;
      }
    },
    didDrawPage: (d) => {
      const pageCount = doc.getNumberOfPages();
      addFooter(doc, d.pageNumber, pageCount);
    },
  });

  // Definition footnote
  const afterY = (doc as any).lastAutoTable?.finalY ?? yPos;
  doc.setTextColor(...COLORS.muted);
  doc.setFontSize(7.5);
  doc.setFont("helvetica", "italic");
  doc.text(
    "Present counts every day attended, including late (Late = how many were late).  Rate = Present ÷ Total.  On time = on-time days ÷ Present.",
    16,
    afterY + 6
  );

  doc.save(
    `attendance-summary-${new Date().toISOString().split("T")[0]}.pdf`
  );
}

/**
 * Export a dedicated LATENESS report — pupils who were late at least once,
 * ranked most-late first, with their on-time % and the dates they were late.
 */
export function exportLatenessToPDF(data: {
  students: Array<{
    name: string;
    number: string;
    late: number;
    present: number;
    attended: number;
    dates: string[];
  }>;
  totalLate: number;
  filters?: any;
}) {
  const doc = initializePDF("Lateness Report");

  let yPos = 50;

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");

  if (data.filters) {
    doc.text("Report Filters:", 20, yPos);
    yPos += 6;
    if (data.filters.class_name) {
      doc.text(`Class: ${data.filters.class_name}`, 25, yPos);
      yPos += 5;
    }
    if (data.filters.from_date && data.filters.to_date) {
      doc.text(
        `Date Range: ${formatDate(data.filters.from_date)} to ${formatDate(
          data.filters.to_date
        )}`,
        25,
        yPos
      );
      yPos += 5;
    }
    yPos += 5;
  }

  // Headline
  doc.setTextColor(...COLORS.ink);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text(
    `${data.students.length} pupil${
      data.students.length === 1 ? "" : "s"
    } late  ·  ${data.totalLate} late mark${
      data.totalLate === 1 ? "" : "s"
    } in total`,
    20,
    yPos
  );
  yPos += 8;

  if (data.students.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...COLORS.muted);
    doc.text("No late marks in the selected range.", 20, yPos + 4);
    doc.save(`lateness-report-${new Date().toISOString().split("T")[0]}.pdf`);
    return;
  }

  const tableData = data.students.map((s) => {
    const onTime =
      s.attended > 0 ? Math.round((s.present / s.attended) * 100) : 0;
    const dates = s.dates.map((d) => formatDate(d, "short")).join(", ");
    return [s.name, s.number || "-", s.late, `${onTime}%`, dates];
  });

  autoTable(doc, {
    startY: yPos,
    margin: { left: 16, right: 12 },
    head: [["Student", "Student #", "Times late", "On time", "Dates late"]],
    body: tableData,
    theme: "striped",
    headStyles: {
      fillColor: COLORS.brand,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8,
      halign: "center",
      valign: "middle",
    },
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: COLORS.ink,
      overflow: "linebreak",
    },
    columnStyles: {
      0: { cellWidth: 40, halign: "left" },
      1: { cellWidth: 20, halign: "left" },
      2: { cellWidth: 18, halign: "center", fontStyle: "bold" },
      3: { cellWidth: 16, halign: "center" },
      4: { cellWidth: 88, halign: "left" },
    },
    didParseCell: (d) => {
      if (d.section !== "body") return;
      // Times late: amber 2, red ≥3 — flag the habitual latecomers
      if (d.column.index === 2) {
        const n = Number(d.cell.raw) || 0;
        if (n >= 3) d.cell.styles.textColor = COLORS.danger;
        else if (n === 2) d.cell.styles.textColor = COLORS.warning;
      }
    },
    didDrawPage: (d) => {
      const pageCount = doc.getNumberOfPages();
      addFooter(doc, d.pageNumber, pageCount);
    },
  });

  doc.save(`lateness-report-${new Date().toISOString().split("T")[0]}.pdf`);
}

/**
 * Generic tabular report → PDF. Branded header, optional key/value summary,
 * one data table, footer on every page. Used by reports that don't need a
 * bespoke layout (Fee Collection, Prayer Compliance, …).
 */
export function exportTablePDF(opts: {
  title: string;
  subtitle?: string;
  summary?: Array<{ label: string; value: string | number }>;
  columns: string[];
  rows: (string | number)[][];
  filenameBase: string;
}) {
  const doc = initializePDF(opts.title);
  let yPos = 50;

  if (opts.subtitle) {
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...COLORS.secondary);
    doc.text(opts.subtitle, 20, yPos);
    doc.setTextColor(0, 0, 0);
    yPos += 8;
  }

  if (opts.summary && opts.summary.length > 0) {
    autoTable(doc, {
      startY: yPos,
      body: opts.summary.map((s) => [s.label, String(s.value)]),
      theme: "plain",
      styles: { fontSize: 10, cellPadding: 2 },
      columnStyles: {
        0: { fontStyle: "bold", textColor: COLORS.secondary },
        1: { halign: "right" },
      },
    });
    yPos = (doc as any).lastAutoTable.finalY + 6;
  }

  autoTable(doc, {
    startY: yPos,
    head: [opts.columns],
    body: opts.rows.map((r) => r.map((c) => String(c ?? ""))),
    theme: "striped",
    headStyles: {
      fillColor: COLORS.primary,
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    styles: { fontSize: 8, cellPadding: 2 },
    didDrawPage: (d: any) => {
      addFooter(doc, d.pageNumber, doc.getNumberOfPages());
    },
  });

  doc.save(`${opts.filenameBase}-${new Date().toISOString().split("T")[0]}.pdf`);
}

/**
 * Export Student Report to PDF
 */
export function exportStudentToPDF(data: {
  student: any;
  attendance: any;
  quranProgress: any[];
  academicProgress: any[];
  // Optional extra sections (pre-shaped by the caller so this stays decoupled
  // from the DB schema). When omitted, the section is skipped.
  prayer?: {
    compliance: number;
    submitted: number;
    expected: number | null;
    rates?: { name: string; rate: number }[];
  } | null;
  fees?: { label: string; due: string; paid: string; status: string }[];
  fines?: { label: string; amount: string; status: string; date: string }[];
  certificates?: { label: string; number: string; date: string }[];
  feedback?: { date: string; summary: string; note: string }[];
}) {
  const doc = initializePDF("Student Report");

  let yPos = 50;

  // Student Information
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("Student Information", 20, yPos);
  yPos += 10;

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");

  const studentInfo = [
    ["Name:", `${data.student.first_name} ${data.student.last_name}`],
    ["Student Number:", data.student.student_number],
    ["Class:", data.student.classes?.name || "No class assigned"],
    ["Gender:", data.student.gender],
    [
      "Date of Birth:",
      data.student.date_of_birth
        ? formatDate(data.student.date_of_birth)
        : "N/A",
    ],
    ["Status:", data.student.status],
  ];

  studentInfo.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold");
    doc.text(label, 20, yPos);
    doc.setFont("helvetica", "normal");
    doc.text(String(value), 60, yPos);
    yPos += 6;
  });

  yPos += 5;

  // Attendance Summary
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("Attendance Summary", 20, yPos);
  yPos += 10;

  // Statistics boxes
  const stats = [
    { label: "Total", value: data.attendance.total, color: COLORS.secondary },
    { label: "Present", value: data.attendance.present, color: COLORS.success },
    { label: "Absent", value: data.attendance.absent, color: COLORS.danger },
    { label: "Late", value: data.attendance.late, color: COLORS.warning },
    { label: "Rate", value: `${data.attendance.rate}%`, color: COLORS.primary },
  ];

  let xPos = 20;
  stats.forEach((stat) => {
    doc.setFillColor(...stat.color);
    doc.rect(xPos, yPos, 35, 18, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(String(stat.value), xPos + 17.5, yPos + 9, { align: "center" });

    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.text(stat.label, xPos + 17.5, yPos + 14, { align: "center" });

    xPos += 37;
  });

  yPos += 25;

  // Recent Attendance Table
  if (data.attendance.recent && data.attendance.recent.length > 0) {
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Recent Attendance (Last 30 Days)", 20, yPos);
    yPos += 5;

    const attendanceData = data.attendance.recent
      .slice(0, 20)
      .map((record: any) => [
        formatDate(record.date, "short"),
        record.status,
        record.notes || "-",
      ]);

    autoTable(doc, {
      startY: yPos,
      head: [["Date", "Status", "Notes"]],
      body: attendanceData,
      theme: "striped",
      headStyles: {
        fillColor: COLORS.primary,
        textColor: [255, 255, 255],
      },
      styles: {
        fontSize: 9,
      },
      columnStyles: {
        0: { cellWidth: 40 },
        1: { cellWidth: 30 },
        2: { cellWidth: 110 },
      },
    });

    yPos = (doc as any).lastAutoTable.finalY + 10;
  }

  // Quran Progress
  if (data.quranProgress && data.quranProgress.length > 0) {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Quran Progress", 20, yPos);
    yPos += 5;

    const quranData = data.quranProgress.map((progress: any) => [
      progress.surah_name,
      `${progress.verses_memorized}/${progress.verses_total}`,
      progress.progress_type,
      progress.proficiency_level || "N/A",
      progress.teacher_notes || "-",
    ]);

    autoTable(doc, {
      startY: yPos,
      head: [["Surah", "Verses", "Type", "Level", "Notes"]],
      body: quranData,
      theme: "striped",
      headStyles: {
        fillColor: COLORS.primary,
        textColor: [255, 255, 255],
      },
      styles: {
        fontSize: 9,
      },
      columnStyles: {
        0: { cellWidth: 35 },
        1: { cellWidth: 25 },
        2: { cellWidth: 30 },
        3: { cellWidth: 25 },
        4: { cellWidth: 75 },
      },
    });

    yPos = (doc as any).lastAutoTable.finalY + 10;
  }

  // Academic Progress
  if (data.academicProgress && data.academicProgress.length > 0) {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Academic Progress", 20, yPos);
    yPos += 5;

    const academicData = data.academicProgress.map((progress: any) => [
      progress.assessment_date
        ? formatDate(progress.assessment_date, "short")
        : "N/A",
      progress.subjects?.name || "N/A",
      progress.assessment_type || "N/A",
      progress.score && progress.max_score
        ? `${progress.score}/${progress.max_score}`
        : "N/A",
      progress.grade || "N/A",
    ]);

    autoTable(doc, {
      startY: yPos,
      head: [["Date", "Subject", "Assessment", "Score", "Grade"]],
      body: academicData,
      theme: "striped",
      headStyles: {
        fillColor: COLORS.primary,
        textColor: [255, 255, 255],
      },
      styles: {
        fontSize: 9,
      },
    });
  }

  // Prayer Compliance
  if (data.prayer) {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Prayer Compliance", 20, yPos);
    yPos += 5;

    const prayerRows: string[][] = [
      ["Overall compliance", `${data.prayer.compliance}%`],
      [
        "Weeks submitted",
        data.prayer.expected != null
          ? `${data.prayer.submitted}/${data.prayer.expected}`
          : `${data.prayer.submitted}`,
      ],
      ...(data.prayer.rates || []).map((r) => [r.name, `${r.rate}%`]),
    ];

    autoTable(doc, {
      startY: yPos,
      head: [["Measure", "Value"]],
      body: prayerRows,
      theme: "striped",
      headStyles: { fillColor: COLORS.primary, textColor: [255, 255, 255] },
      styles: { fontSize: 9 },
    });
    yPos = (doc as any).lastAutoTable.finalY + 10;
  }

  // Fees
  if (data.fees && data.fees.length > 0) {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Fee Invoices", 20, yPos);
    yPos += 5;

    autoTable(doc, {
      startY: yPos,
      head: [["Fee", "Due", "Paid", "Status"]],
      body: data.fees.map((f) => [f.label, f.due, f.paid, f.status]),
      theme: "striped",
      headStyles: { fillColor: COLORS.primary, textColor: [255, 255, 255] },
      styles: { fontSize: 9 },
    });
    yPos = (doc as any).lastAutoTable.finalY + 10;
  }

  // Fines
  if (data.fines && data.fines.length > 0) {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Fines", 20, yPos);
    yPos += 5;

    autoTable(doc, {
      startY: yPos,
      head: [["Type", "Amount", "Status", "Date"]],
      body: data.fines.map((f) => [f.label, f.amount, f.status, f.date]),
      theme: "striped",
      headStyles: { fillColor: COLORS.primary, textColor: [255, 255, 255] },
      styles: { fontSize: 9 },
    });
    yPos = (doc as any).lastAutoTable.finalY + 10;
  }

  // Certificates
  if (data.certificates && data.certificates.length > 0) {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Certificates", 20, yPos);
    yPos += 5;

    autoTable(doc, {
      startY: yPos,
      head: [["Certificate", "Number", "Issued"]],
      body: data.certificates.map((c) => [c.label, c.number, c.date]),
      theme: "striped",
      headStyles: { fillColor: COLORS.primary, textColor: [255, 255, 255] },
      styles: { fontSize: 9 },
    });
    yPos = (doc as any).lastAutoTable.finalY + 10;
  }

  // Recent Feedback
  if (data.feedback && data.feedback.length > 0) {
    if (yPos > 250) {
      doc.addPage();
      yPos = 20;
    }
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Recent Feedback", 20, yPos);
    yPos += 5;

    autoTable(doc, {
      startY: yPos,
      head: [["Date", "Class summary", "Personal note"]],
      body: data.feedback.map((f) => [f.date, f.summary, f.note]),
      theme: "striped",
      headStyles: { fillColor: COLORS.primary, textColor: [255, 255, 255] },
      styles: { fontSize: 9 },
      columnStyles: {
        0: { cellWidth: 28 },
        1: { cellWidth: 76 },
        2: { cellWidth: 76 },
      },
    });
    yPos = (doc as any).lastAutoTable.finalY + 10;
  }

  // Add footer to all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    addFooter(doc, i, pageCount);
  }

  // Save PDF
  doc.save(
    `student-report-${data.student.student_number}-${
      new Date().toISOString().split("T")[0]
    }.pdf`
  );
}

/**
 * Export Class Report to PDF
 */
export function exportClassToPDF(data: {
  classInfo: any;
  students: any[];
  statistics: any;
}) {
  const doc = initializePDF("Class Report");

  let yPos = 50;

  // Class Information
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("Class Information", 20, yPos);
  yPos += 10;

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");

  const classInfo = [
    ["Class Name:", data.classInfo.name],
    ["Level:", data.classInfo.level || "N/A"],
    ["Teacher:", data.classInfo.profiles?.full_name || "No teacher assigned"],
    ["Academic Year:", data.classInfo.academic_year || "N/A"],
    ["Total Students:", String(data.statistics.totalStudents)],
  ];

  classInfo.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold");
    doc.text(label, 20, yPos);
    doc.setFont("helvetica", "normal");
    doc.text(String(value), 65, yPos);
    yPos += 6;
  });

  yPos += 5;

  // Overall Statistics
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Overall Class Statistics", 20, yPos);
  yPos += 8;

  const stats = [
    {
      label: "Total Records",
      value: data.statistics.totalRecords,
      color: COLORS.secondary,
    },
    {
      label: "Present",
      value: data.statistics.totalPresent,
      color: COLORS.success,
    },
    {
      label: "Absent",
      value: data.statistics.totalAbsent,
      color: COLORS.danger,
    },
    { label: "Late", value: data.statistics.totalLate, color: COLORS.warning },
    {
      label: "Class Rate",
      value: `${data.statistics.classRate}%`,
      color: COLORS.primary,
    },
  ];

  let xPos = 20;
  stats.forEach((stat) => {
    doc.setFillColor(...stat.color);
    doc.rect(xPos, yPos, 35, 18, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(String(stat.value), xPos + 17.5, yPos + 9, { align: "center" });

    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.text(stat.label, xPos + 17.5, yPos + 14, { align: "center" });

    xPos += 37;
  });

  yPos += 25;

  // Student Details Table
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Student Attendance Details", 20, yPos);
  yPos += 5;

  const studentData = data.students.map((student) => [
    student.student_number,
    `${student.first_name} ${student.last_name}`,
    String(student.attendance.total),
    String(student.attendance.present),
    String(student.attendance.absent),
    String(student.attendance.late),
    `${student.attendance.rate}%`,
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [["Student #", "Name", "Total", "Present", "Absent", "Late", "Rate"]],
    body: studentData,
    theme: "striped",
    headStyles: {
      fillColor: COLORS.primary,
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    styles: {
      fontSize: 9,
      cellPadding: 3,
    },
    columnStyles: {
      0: { cellWidth: 25 },
      1: { cellWidth: 50 },
      2: { cellWidth: 20 },
      3: { cellWidth: 20 },
      4: { cellWidth: 20 },
      5: { cellWidth: 20 },
      6: { cellWidth: 25 },
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      addFooter(doc, data.pageNumber, pageCount);
    },
  });

  // Save PDF
  doc.save(
    `class-report-${data.classInfo.name.replace(/\s+/g, "-")}-${
      new Date().toISOString().split("T")[0]
    }.pdf`
  );
}

/**
 * Export Academic Report to PDF
 */
export function exportAcademicToPDF(data: {
  records: any[];
  statistics: { total: number; average: string; students: number };
  filters?: {
    student_name?: string;
    class_name?: string;
    date_from?: string;
    date_to?: string;
  };
}) {
  const doc = initializePDF("Academic Progress Report");

  let yPos = 50;

  // Report Filters
  if (data.filters) {
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Report Filters:", 20, yPos);
    yPos += 6;

    if (data.filters.student_name) {
      doc.text(`Student: ${data.filters.student_name}`, 25, yPos);
      yPos += 5;
    }
    if (data.filters.class_name) {
      doc.text(`Class: ${data.filters.class_name}`, 25, yPos);
      yPos += 5;
    }
    if (data.filters.date_from && data.filters.date_to) {
      doc.text(
        `Date Range: ${formatDate(data.filters.date_from)} to ${formatDate(
          data.filters.date_to
        )}`,
        25,
        yPos
      );
      yPos += 5;
    }
    yPos += 5;
  }

  // Summary Statistics
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Summary Statistics", 20, yPos);
  yPos += 8;

  const stats = [
    {
      label: "Total Assessments",
      value: data.statistics.total,
      color: COLORS.secondary,
    },
    {
      label: "Average Score",
      value: `${data.statistics.average}%`,
      color: COLORS.primary,
    },
    {
      label: "Students",
      value: data.statistics.students,
      color: COLORS.success,
    },
  ];

  let xPos = 20;
  stats.forEach((stat) => {
    doc.setFillColor(...stat.color);
    doc.rect(xPos, yPos, 55, 20, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text(String(stat.value), xPos + 27.5, yPos + 10, { align: "center" });

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text(stat.label, xPos + 27.5, yPos + 16, { align: "center" });

    xPos += 60;
  });

  yPos += 30;

  // Assessment Records Table
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Assessment Records", 20, yPos);
  yPos += 5;

  const tableData = data.records.map((record) => [
    formatDate(record.assessment_date, "short"),
    record.students
      ? `${record.students.first_name} ${record.students.last_name}`
      : "N/A",
    record.subjects?.name || "N/A",
    record.assessment_type || "N/A",
    record.score && record.max_score
      ? `${record.score}/${record.max_score}`
      : "N/A",
    `${record.percentage}%`,
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [["Date", "Student", "Subject", "Type", "Score", "Percentage"]],
    body: tableData,
    theme: "striped",
    headStyles: {
      fillColor: COLORS.primary,
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    styles: {
      fontSize: 9,
      cellPadding: 3,
    },
    columnStyles: {
      0: { cellWidth: 28 },
      1: { cellWidth: 40 },
      2: { cellWidth: 35 },
      3: { cellWidth: 25 },
      4: { cellWidth: 25 },
      5: { cellWidth: 27 },
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      addFooter(doc, data.pageNumber, pageCount);
    },
  });

  doc.save(`academic-report-${new Date().toISOString().split("T")[0]}.pdf`);
}

/**
 * Export Memorization Report to PDF
 */
export function exportMemorizationToPDF(data: {
  records: any[];
  statistics: { total: number; mastered: number; learning: number };
  filters?: {
    student_name?: string;
    item_type?: string;
    status?: string;
  };
}) {
  const doc = initializePDF("Memorization Progress Report");

  let yPos = 50;

  // Report Filters
  if (data.filters) {
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Report Filters:", 20, yPos);
    yPos += 6;

    if (data.filters.student_name) {
      doc.text(`Student: ${data.filters.student_name}`, 25, yPos);
      yPos += 5;
    }
    if (data.filters.item_type) {
      doc.text(`Type: ${data.filters.item_type}`, 25, yPos);
      yPos += 5;
    }
    if (data.filters.status) {
      doc.text(`Status: ${data.filters.status}`, 25, yPos);
      yPos += 5;
    }
    yPos += 5;
  }

  // Summary Statistics
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Summary Statistics", 20, yPos);
  yPos += 8;

  const stats = [
    {
      label: "Total Items",
      value: data.statistics.total,
      color: COLORS.secondary,
    },
    {
      label: "Mastered",
      value: data.statistics.mastered,
      color: [147, 51, 234],
    }, // purple
    {
      label: "In Progress",
      value: data.statistics.learning,
      color: COLORS.primary,
    },
  ];

  let xPos = 20;
  stats.forEach((stat) => {
    doc.setFillColor(...(stat.color as [number, number, number]));
    doc.rect(xPos, yPos, 55, 20, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text(String(stat.value), xPos + 27.5, yPos + 10, { align: "center" });

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text(stat.label, xPos + 27.5, yPos + 16, { align: "center" });

    xPos += 60;
  });

  yPos += 30;

  // Memorization Records Table
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Memorization Progress Records", 20, yPos);
  yPos += 5;

  const tableData = data.records.map((record) => [
    record.students
      ? `${record.students.first_name} ${record.students.last_name}`
      : "N/A",
    record.memorization_items?.title || "N/A",
    record.memorization_items?.item_type || "N/A",
    record.status ? record.status.replace("_", " ") : "N/A",
    record.proficiency_rating ? `${record.proficiency_rating}/5` : "N/A",
    formatDate(record.updated_at, "short"),
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [
      ["Student", "Item", "Type", "Status", "Proficiency", "Last Updated"],
    ],
    body: tableData,
    theme: "striped",
    headStyles: {
      fillColor: COLORS.primary,
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    styles: {
      fontSize: 9,
      cellPadding: 3,
    },
    columnStyles: {
      0: { cellWidth: 35 },
      1: { cellWidth: 40 },
      2: { cellWidth: 25 },
      3: { cellWidth: 30 },
      4: { cellWidth: 25 },
      5: { cellWidth: 25 },
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      addFooter(doc, data.pageNumber, pageCount);
    },
  });

  doc.save(`memorization-report-${new Date().toISOString().split("T")[0]}.pdf`);
}

/**
 * Export Certificate Report to PDF
 */
export function exportCertificateToPDF(data: {
  records: any[];
  statistics: { total: number; students: number };
  filters?: {
    student_name?: string;
    certificate_type?: string;
    date_from?: string;
    date_to?: string;
  };
}) {
  const doc = initializePDF("Certificate Report");

  let yPos = 50;

  // Report Filters
  if (data.filters) {
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Report Filters:", 20, yPos);
    yPos += 6;

    if (data.filters.student_name) {
      doc.text(`Student: ${data.filters.student_name}`, 25, yPos);
      yPos += 5;
    }
    if (data.filters.certificate_type) {
      doc.text(`Type: ${data.filters.certificate_type}`, 25, yPos);
      yPos += 5;
    }
    if (data.filters.date_from && data.filters.date_to) {
      doc.text(
        `Date Range: ${formatDate(data.filters.date_from)} to ${formatDate(
          data.filters.date_to
        )}`,
        25,
        yPos
      );
      yPos += 5;
    }
    yPos += 5;
  }

  // Summary Statistics
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Summary Statistics", 20, yPos);
  yPos += 8;

  const stats = [
    {
      label: "Total Certificates",
      value: data.statistics.total,
      color: [234, 179, 8], // yellow
    },
    {
      label: "Students",
      value: data.statistics.students,
      color: COLORS.primary,
    },
  ];

  let xPos = 20;
  stats.forEach((stat) => {
    doc.setFillColor(...(stat.color as [number, number, number]));
    doc.rect(xPos, yPos, 80, 20, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text(String(stat.value), xPos + 40, yPos + 10, { align: "center" });

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text(stat.label, xPos + 40, yPos + 16, { align: "center" });

    xPos += 85;
  });

  yPos += 30;

  // Certificate Records Table
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Certificate Records", 20, yPos);
  yPos += 5;

  const tableData = data.records.map((record) => [
    record.certificate_number || "N/A",
    record.students
      ? `${record.students.first_name} ${record.students.last_name}`
      : "N/A",
    record.certificate_type
      ? record.certificate_type.replace(/_/g, " ")
      : "N/A",
    formatDate(record.issue_date, "short"),
    record.details || "-",
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [["Certificate #", "Student", "Type", "Issue Date", "Details"]],
    body: tableData,
    theme: "striped",
    headStyles: {
      fillColor: COLORS.primary,
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    styles: {
      fontSize: 9,
      cellPadding: 3,
    },
    columnStyles: {
      0: { cellWidth: 35 },
      1: { cellWidth: 40 },
      2: { cellWidth: 40 },
      3: { cellWidth: 28 },
      4: { cellWidth: 37 },
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      addFooter(doc, data.pageNumber, pageCount);
    },
  });

  doc.save(`certificate-report-${new Date().toISOString().split("T")[0]}.pdf`);
}

/**
 * Export Low Attendance Report to PDF
 */
export function exportLowAttendanceToPDF(data: {
  records: any[];
  threshold: number;
}) {
  const doc = initializePDF("Low Attendance Alert Report");

  let yPos = 50;

  // Alert Banner
  doc.setFillColor(239, 68, 68); // red
  doc.rect(20, yPos, 170, 15, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text(
    `ALERT: ${data.records.length} Student${
      data.records.length !== 1 ? "s" : ""
    } Below ${data.threshold}% Attendance`,
    105,
    yPos + 10,
    { align: "center" }
  );

  yPos += 25;

  // Description
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(
    "These students require immediate attention and follow-up with parents.",
    20,
    yPos
  );
  yPos += 10;

  // Student Records Table
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Student Details", 20, yPos);
  yPos += 5;

  const tableData = data.records.map((record) => [
    record.student_number || "N/A",
    record.first_name && record.last_name
      ? `${record.first_name} ${record.last_name}`
      : "N/A",
    record.className || "N/A",
    `${record.percentage}%`,
    `${record.present}/${record.total}`,
    String(record.absent),
    record.parent_name || "N/A",
    record.parent_phone || "N/A",
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [
      [
        "Student #",
        "Name",
        "Class",
        "Rate",
        "Present/Total",
        "Absent",
        "Parent",
        "Phone",
      ],
    ],
    body: tableData,
    theme: "striped",
    headStyles: {
      fillColor: COLORS.danger,
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    styles: {
      fontSize: 8,
      cellPadding: 2,
    },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 35 },
      2: { cellWidth: 25 },
      3: { cellWidth: 18, fontStyle: "bold" },
      4: { cellWidth: 22 },
      5: { cellWidth: 18 },
      6: { cellWidth: 25 },
      7: { cellWidth: 25 },
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      addFooter(doc, data.pageNumber, pageCount);
    },
  });

  doc.save(
    `low-attendance-alert-${new Date().toISOString().split("T")[0]}.pdf`
  );
}

/**
 * Export a single certificate as a real, downloadable A4 PDF.
 *
 * This is a clean, formal rendering (not the ornate on-screen HTML version,
 * which is still available via Print). It needs no external canvas library.
 */
export function exportSingleCertificatePDF(
  certificate: any,
  schoolInfo?: any,
) {
  const doc = new jsPDF({ unit: "mm", format: "a4" }); // 210 x 297
  const W = 210;
  const gold: [number, number, number] = [202, 138, 4];
  const ink: [number, number, number] = [31, 41, 55];
  const grey: [number, number, number] = [107, 114, 128];

  const titles: Record<string, string> = {
    subject_completion: "Certificate of Subject Completion",
    memorization_completion: "Certificate of Memorisation Achievement",
    academic_excellence: "Certificate of Academic Excellence",
    year_completion: "Certificate of Year Completion",
  };
  const bodies: Record<string, string> = {
    subject_completion: `has successfully completed the study of ${
      certificate.subjects?.name || "the subject"
    }`,
    memorization_completion:
      "has successfully completed the memorisation requirements",
    academic_excellence: "has demonstrated outstanding academic excellence",
    year_completion: "has successfully completed the academic year",
  };

  const title =
    titles[certificate.certificate_type] || "Certificate of Achievement";
  const body =
    bodies[certificate.certificate_type] ||
    "is hereby recognised for their achievement";

  const studentName = certificate.students
    ? `${certificate.students.first_name} ${certificate.students.last_name}`
    : "Student";
  const schoolName =
    schoolInfo?.centre_name || "Islamic Education Centre";

  // Decorative double border
  doc.setDrawColor(...gold);
  doc.setLineWidth(1.5);
  doc.rect(12, 12, W - 24, 297 - 24);
  doc.setLineWidth(0.4);
  doc.rect(16, 16, W - 32, 297 - 32);

  // School name
  doc.setTextColor(...ink);
  doc.setFont("times", "bold");
  doc.setFontSize(24);
  doc.text(schoolName, W / 2, 46, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...grey);
  doc.text("ISLAMIC EDUCATION", W / 2, 53, { align: "center" });

  // Title band
  doc.setDrawColor(...gold);
  doc.setLineWidth(0.5);
  doc.line(40, 66, W - 40, 66);
  doc.setFont("times", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...gold);
  doc.text(title, W / 2, 80, { align: "center" });
  doc.line(40, 86, W - 40, 86);

  // Certify line
  doc.setFont("times", "italic");
  doc.setFontSize(13);
  doc.setTextColor(...ink);
  doc.text("This is to certify that", W / 2, 104, { align: "center" });

  // Student name
  doc.setFont("times", "bold");
  doc.setFontSize(30);
  doc.text(studentName, W / 2, 122, { align: "center" });

  // Body text (wrapped)
  doc.setFont("times", "normal");
  doc.setFontSize(14);
  const bodyLines = doc.splitTextToSize(body, W - 80) as string[];
  let y = 138;
  bodyLines.forEach((ln) => {
    doc.text(ln, W / 2, y, { align: "center" });
    y += 8;
  });

  // Grade
  if (certificate.grade) {
    doc.setFont("times", "bold");
    doc.setFontSize(16);
    doc.setTextColor(...gold);
    doc.text(`with grade: ${certificate.grade}`, W / 2, y + 4, {
      align: "center",
    });
    y += 12;
  }

  // Remarks
  if (certificate.remarks) {
    doc.setFont("times", "italic");
    doc.setFontSize(11);
    doc.setTextColor(...grey);
    const remarkLines = doc.splitTextToSize(
      `"${certificate.remarks}"`,
      W - 90,
    ) as string[];
    remarkLines.forEach((ln) => {
      doc.text(ln, W / 2, y + 6, { align: "center" });
      y += 6;
    });
  }

  // Date + certificate number
  doc.setTextColor(...ink);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...grey);
  doc.text("DATE OF ISSUE", 55, 236, { align: "center" });
  doc.text("CERTIFICATE NO.", W - 55, 236, { align: "center" });
  doc.setTextColor(...ink);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(
    certificate.issue_date ? formatDate(certificate.issue_date, "long") : "—",
    55,
    243,
    { align: "center" },
  );
  doc.text(certificate.certificate_number || "—", W - 55, 243, {
    align: "center",
  });

  // Signatures
  doc.setDrawColor(...grey);
  doc.setLineWidth(0.3);
  doc.line(45, 266, 95, 266);
  doc.line(W - 95, 266, W - 45, 266);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...ink);
  doc.text(
    schoolInfo?.director_name || certificate.profiles?.full_name || "Director",
    70,
    272,
    { align: "center" },
  );
  doc.text("Teacher", W - 70, 272, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...grey);
  doc.text("Authorised Signature", 70, 277, { align: "center" });
  doc.text("Academic Authority", W - 70, 277, { align: "center" });

  // Printed-externally marker
  if (certificate.source === "printed_externally") {
    doc.setFontSize(7);
    doc.setTextColor(...grey);
    doc.text("Record of an externally printed certificate", W / 2, 285, {
      align: "center",
    });
  }

  doc.save(
    `certificate-${certificate.certificate_number || "unnumbered"}.pdf`,
  );
}
