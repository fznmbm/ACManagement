"use client";

import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  Printer,
  User,
  Calendar,
  BookOpen,
  MessageSquare,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  Star,
} from "lucide-react";
import Link from "next/link";
import { formatDate } from "@/lib/utils/helpers";

interface Student {
  id: string;
  student_number: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: string;
  parent_name: string;
  parent_phone: string;
  parent_email: string;
  enrollment_date: string;
  status: string;
  classes?: { name: string } | null;
}

interface AttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
}

interface FeedbackSession {
  id: string;
  session_date: string;
  class_summary: string;
  homework: string | null;
  studentNote: string | null;
}

interface AcademicNote {
  id: string;
  title: string;
  message: string;
  created_at: string;
}

interface PrayerSummary {
  total_sheets: number;
  submitted: number;
  fajr_rate: number;
  dhuhr_rate: number;
  asr_rate: number;
  maghrib_rate: number;
  isha_rate: number;
}

interface Fine {
  id: string;
  fine_type: string;
  amount: number;
  status: string;
  issued_date: string;
  notes: string | null;
}

interface AcademicRecord {
  id: string;
  subject_name: string;
  assessment_type: string;
  percentage: number;
  assessment_date: string;
}

interface Certificate {
  id: string;
  certificate_type: string;
  certificate_number: string;
  issue_date: string;
}

interface FeeInvoice {
  id: string;
  invoice_number: string;
  amount_due: number;
  amount_paid: number;
  status: string;
  due_date: string;
  period_name: string | null;
  fee_structures: { name: string }[] | { name: string } | null;
}

interface AttendanceTrendPoint {
  month: string; // YYYY-MM
  label: string;
  present: number;
  total: number;
  rate: number;
}

interface EngagementSummary {
  portal: "active" | "invite_opened" | "not_started";
  notif_total: number;
  notif_read: number;
  notif_rate: number | null;
  prayer_sheets: number;
  feedback_views: number;
  meetings_attended: number;
}

const PORTAL_LABEL = {
  active: "Portal active",
  invite_opened: "Invite opened",
  not_started: "Not activated",
} as const;

const PORTAL_BADGE = {
  active: "bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400",
  invite_opened:
    "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-400",
  not_started: "bg-muted text-muted-foreground",
} as const;

export default function ParentMeetingPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const printRef = useRef<HTMLDivElement>(null);

  const [student, setStudent] = useState<Student | null>(null);
  const [attendance, setAttendance] = useState<AttendanceSummary | null>(null);
  const [feedbackSessions, setFeedbackSessions] = useState<FeedbackSession[]>(
    [],
  );
  const [academicNotes, setAcademicNotes] = useState<AcademicNote[]>([]);
  const [prayerSummary, setPrayerSummary] = useState<PrayerSummary | null>(
    null,
  );
  const [academicRecords, setAcademicRecords] = useState<AcademicRecord[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [fines, setFines] = useState<Fine[]>([]);
  const [fees, setFees] = useState<FeeInvoice[]>([]);
  const [attendanceTrend, setAttendanceTrend] = useState<AttendanceTrendPoint[]>(
    [],
  );
  const [engagement, setEngagement] = useState<EngagementSummary | null>(null);
  const [linkedParentIds, setLinkedParentIds] = useState<string[]>([]);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteMessage, setNoteMessage] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [meetingDate] = useState(
    new Date().toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
  );

  useEffect(() => {
    fetchAllData();
  }, [params.id]);

  const fetchAllData = async () => {
    try {
      setLoading(true);
      const studentId = params.id as string;

      // Fetch student details
      const { data: studentData } = await supabase
        .from("students")
        .select("*, classes(name)")
        .eq("id", studentId)
        .maybeSingle();

      if (!studentData) {
        router.push("/students");
        return;
      }
      setStudent(studentData);

      // Fetch attendance summary
      const { data: attendanceData } = await supabase
        .from("attendance")
        .select("status, date")
        .eq("student_id", studentId);

      if (attendanceData) {
        const summary = {
          total: attendanceData.length,
          present: attendanceData.filter((a) => a.status === "present").length,
          absent: attendanceData.filter((a) => a.status === "absent").length,
          late: attendanceData.filter((a) => a.status === "late").length,
          excused: attendanceData.filter((a) => a.status === "excused").length,
        };
        setAttendance(summary);

        // Recent attendance trend — last 6 months, so a late decline is visible
        const buckets: Record<string, { present: number; total: number }> = {};
        attendanceData.forEach((a: any) => {
          const m = (a.date || "").slice(0, 7);
          if (!m) return;
          if (!buckets[m]) buckets[m] = { present: 0, total: 0 };
          buckets[m].total++;
          // Late pupils attended, so they count toward the attendance trend.
          if (a.status === "present" || a.status === "late")
            buckets[m].present++;
        });
        const trend = Object.entries(buckets)
          .sort(([x], [y]) => x.localeCompare(y))
          .slice(-6)
          .map(([month, v]) => ({
            month,
            label: new Date(month + "-01").toLocaleDateString("en-GB", {
              month: "short",
              year: "2-digit",
            }),
            present: v.present,
            total: v.total,
            rate: v.total > 0 ? Math.round((v.present / v.total) * 100) : 0,
          }));
        setAttendanceTrend(trend);
      }

      // Fetch academic progress
      const { data: academicData } = await supabase
        .from("academic_progress")
        .select(
          "id, percentage, assessment_type, assessment_date, subjects(name)",
        )
        .eq("student_id", studentId)
        .order("assessment_date", { ascending: false })
        .limit(10);

      setAcademicRecords(
        (academicData || []).map((r: any) => ({
          id: r.id,
          subject_name: r.subjects?.name || "Unknown",
          assessment_type: r.assessment_type,
          percentage: r.percentage,
          assessment_date: r.assessment_date,
        })),
      );

      // Fetch class feedback sessions with student notes
      const { data: classData } = await supabase
        .from("class_feedback_sessions")
        .select("id, session_date, class_summary, homework")
        .eq("class_id", studentData.class_id)
        .eq("status", "completed")
        .order("session_date", { ascending: false })
        .limit(20);

      if (classData && classData.length > 0) {
        const sessionIds = classData.map((s) => s.id);
        const { data: notesData } = await supabase
          .from("student_feedback")
          .select("session_id, feedback_text")
          .eq("student_id", studentId)
          .in("session_id", sessionIds);

        const notesMap: Record<string, string> = {};
        notesData?.forEach((n) => {
          notesMap[n.session_id] = n.feedback_text;
        });

        setFeedbackSessions(
          classData.map((s) => ({
            ...s,
            studentNote: notesMap[s.id] || null,
          })),
        );
      }

      // Fetch all parent links for this student (both parents may be linked).
      // Tolerate a missing or duplicate primary link.
      const { data: linkRows } = await supabase
        .from("parent_student_links")
        .select("parent_user_id, is_primary")
        .eq("student_id", studentId);
      const allParentIds = Array.from(
        new Set((linkRows || []).map((l: any) => l.parent_user_id)),
      );
      setLinkedParentIds(allParentIds);
      const primaryParentId =
        (linkRows || []).find((l: any) => l.is_primary)?.parent_user_id ||
        allParentIds[0];

      if (primaryParentId) {
        const { data: notesData } = await supabase
          .from("parent_notifications")
          .select("id, title, message, created_at")
          .eq("parent_user_id", primaryParentId)
          .eq("student_id", studentId)
          .eq("type", "academic_note")
          .order("created_at", { ascending: false });

        setAcademicNotes(notesData || []);
      }

      // Fetch prayer summary
      const { data: prayerData } = await supabase
        .from("prayer_sheets")
        .select("*")
        .eq("student_id", studentId);

      if (prayerData && prayerData.length > 0) {
        // Live prayer_sheets stores a `status` plus 35 per-day booleans
        // (monday_fajr … sunday_isha) — not a `submitted` flag or a `prayers`
        // JSON blob. Compute from the real columns.
        const submitted = prayerData.filter(
          (p: any) => p.status === "submitted" || p.status === "verified",
        ).length;
        const weekDays = [
          "monday",
          "tuesday",
          "wednesday",
          "thursday",
          "friday",
          "saturday",
          "sunday",
        ];
        const calcRate = (prayer: string) => {
          let prayed = 0;
          let totalDays = 0;
          prayerData.forEach((sheet: any) => {
            weekDays.forEach((day) => {
              const v = sheet[`${day}_${prayer}`];
              if (v !== null && v !== undefined) {
                totalDays++;
                if (v === true) prayed++;
              }
            });
          });
          return totalDays > 0 ? Math.round((prayed / totalDays) * 100) : 0;
        };

        setPrayerSummary({
          total_sheets: prayerData.length,
          submitted,
          fajr_rate: calcRate("fajr"),
          dhuhr_rate: calcRate("dhuhr"),
          asr_rate: calcRate("asr"),
          maghrib_rate: calcRate("maghrib"),
          isha_rate: calcRate("isha"),
        });

        // Parent engagement signals for this student's parent(s)
        if (allParentIds.length > 0) {
          const prayerSubmitted = (prayerData as any[]).filter(
            (p) => p.status === "submitted" || p.status === "verified",
          ).length;

          let portal: EngagementSummary["portal"] = "not_started";
          try {
            const { data: portalRows } = await supabase
              .from("parent_portal_status")
              .select("portal_status")
              .in("id", allParentIds);
            const statuses = (portalRows || []).map((p: any) => p.portal_status);
            portal = statuses.includes("active")
              ? "active"
              : statuses.includes("link_clicked")
                ? "invite_opened"
                : "not_started";
          } catch {
            const { data: profs } = await supabase
              .from("profiles")
              .select("password_set")
              .in("id", allParentIds);
            portal = (profs || []).some((p: any) => p.password_set)
              ? "active"
              : "not_started";
          }

          const { data: notifRows } = await supabase
            .from("parent_notifications")
            .select("is_read")
            .in("parent_user_id", allParentIds);
          const notifTotal = notifRows?.length || 0;
          const notifRead =
            notifRows?.filter((n: any) => n.is_read).length || 0;

          const { data: viewRows } = await supabase
            .from("parent_feedback_session_views")
            .select("id")
            .in("parent_user_id", allParentIds);

          const { data: meetingRows } = await supabase
            .from("parent_meeting_attendance")
            .select("attended")
            .in("parent_user_id", allParentIds);
          const meetingsAttended =
            meetingRows?.filter((m: any) => m.attended).length || 0;

          setEngagement({
            portal,
            notif_total: notifTotal,
            notif_read: notifRead,
            notif_rate:
              notifTotal > 0 ? Math.round((notifRead / notifTotal) * 100) : null,
            prayer_sheets: prayerSubmitted,
            feedback_views: viewRows?.length || 0,
            meetings_attended: meetingsAttended,
          });
        }
      }

      // Fetch fines
      const { data: finesData } = await supabase
        .from("fines")
        .select("id, fine_type, amount, status, issued_date, notes")
        .eq("student_id", studentId)
        .order("issued_date", { ascending: false });

      setFines(finesData || []);

      // Fetch fee invoices
      const { data: feesData } = await supabase
        .from("fee_invoices")
        .select(
          "id, invoice_number, amount_due, amount_paid, status, due_date, period_name, fee_structures(name)",
        )
        .eq("student_id", studentId)
        .neq("status", "cancelled")
        .order("due_date", { ascending: false });

      setFees(feesData || []);

      // Fetch certificates
      const { data: certsData } = await supabase
        .from("certificates")
        .select("id, certificate_type, certificate_number, issue_date")
        .eq("student_id", studentId)
        .order("issue_date", { ascending: false });

      setCertificates(certsData || []);
    } catch (err) {
      console.error("Error fetching meeting data:", err);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => window.print();

  const saveMeetingNote = async () => {
    if (!noteMessage.trim() || linkedParentIds.length === 0) return;
    setSavingNote(true);
    setNoteSaved(false);
    try {
      const studentId = params.id as string;
      const title = noteTitle.trim() || `Parent meeting — ${meetingDate}`;
      const message = noteMessage.trim();
      const { error } = await supabase.from("parent_notifications").insert(
        linkedParentIds.map((pid) => ({
          parent_user_id: pid,
          student_id: studentId,
          type: "academic_note",
          priority: "normal",
          title,
          message,
          is_read: false,
        })),
      );
      if (error) throw error;
      // Reflect immediately in the Academic Notes section above
      setAcademicNotes((prev) => [
        {
          id: `tmp-${Date.now()}`,
          title,
          message,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setNoteTitle("");
      setNoteMessage("");
      setNoteSaved(true);
    } catch (err) {
      console.error("Error saving meeting note:", err);
      alert("Could not save the note. Please try again.");
    } finally {
      setSavingNote(false);
    }
  };

  const prayerCompliance = prayerSummary
    ? Math.round(
        (prayerSummary.fajr_rate +
          prayerSummary.dhuhr_rate +
          prayerSummary.asr_rate +
          prayerSummary.maghrib_rate +
          prayerSummary.isha_rate) /
          5,
      )
    : 0;

  // A late pupil still attended → Present + Late count as attended.
  const attendanceRate =
    attendance && attendance.total > 0
      ? Math.round(
          ((attendance.present + attendance.late) / attendance.total) * 100,
        )
      : 0;

  const pendingFines = fines.filter((f) => f.status === "pending");

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!student) return null;

  return (
    <>
      {/* Print styles */}
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-break { page-break-before: always; }
          body { background: white !important; }
          .print-area { padding: 0 !important; }
        }
      `}</style>

      <div className="space-y-6 print-area">
        {/* Header — hidden on print */}
        <div className="no-print flex items-center justify-between">
          <div>
            <h1 className="text-xl md:text-2xl font-bold">
              Parent Meeting View
            </h1>
            <p className="text-sm text-muted-foreground">
              {student.first_name} {student.last_name} · {meetingDate}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="btn-primary flex items-center gap-2"
            >
              <Printer className="h-4 w-4" />
              <span className="hidden sm:inline">Print Report</span>
            </button>
            <button
              onClick={() => window.close()}
              className="btn-outline flex items-center gap-2"
            >
              <span>Close Tab</span>
            </button>
          </div>
        </div>

        {/* Print header — only shown on print */}
        <div className="hidden print:block border-b-2 border-primary pb-4 mb-6">
          <h1 className="text-2xl font-bold text-primary">
            Al Hikmah Institute Crawley
          </h1>
          <p className="text-lg font-semibold mt-1">Parent Meeting Report</p>
          <p className="text-sm text-muted-foreground mt-1">{meetingDate}</p>
        </div>

        {/* Student Info Card */}
        <div className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-start gap-4">
            <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <span className="text-primary font-bold text-lg">
                {student.first_name[0]}
                {student.last_name[0]}
              </span>
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-bold">
                {student.first_name} {student.last_name}
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3 text-sm">
                <div>
                  <p className="text-muted-foreground text-xs">Student #</p>
                  <p className="font-medium">{student.student_number}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Class</p>
                  <p className="font-medium">
                    {student.classes?.name || "Unassigned"}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Parent</p>
                  <p className="font-medium">{student.parent_name}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Enrolled</p>
                  <p className="font-medium">
                    {formatDate(student.enrollment_date)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {/* Attendance Rate */}
          <div
            className={`rounded-xl border p-4 text-center ${
              attendanceRate >= 80
                ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800"
                : attendanceRate >= 60
                  ? "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800"
                  : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"
            }`}
          >
            <p
              className={`text-3xl font-bold ${
                attendanceRate >= 80
                  ? "text-green-700 dark:text-green-400"
                  : attendanceRate >= 60
                    ? "text-yellow-700 dark:text-yellow-400"
                    : "text-red-700 dark:text-red-400"
              }`}
            >
              {attendanceRate}%
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Attendance Rate
            </p>
            <p className="text-xs text-muted-foreground">
              {attendance ? attendance.present + attendance.late : 0}/
              {attendance?.total} sessions attended
            </p>
          </div>

          {/* Absences */}
          <div className="bg-card border border-border rounded-xl p-4 text-center">
            <p className="text-3xl font-bold text-red-600 dark:text-red-400">
              {attendance?.absent || 0}
            </p>
            <p className="text-xs text-muted-foreground mt-1">Absences</p>
            <p className="text-xs text-muted-foreground">
              {attendance?.late || 0} late · {attendance?.excused || 0} excused
            </p>
          </div>

          {/* Prayer Compliance */}
          <div className="bg-card border border-border rounded-xl p-4 text-center">
            <p className="text-3xl font-bold text-primary">
              {prayerCompliance}%
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Prayer Compliance
            </p>
            <p className="text-xs text-muted-foreground">
              {prayerSummary?.submitted || 0}/{prayerSummary?.total_sheets || 0}{" "}
              sheets submitted
            </p>
          </div>

          {/* Pending Fines */}
          <div
            className={`rounded-xl border p-4 text-center ${
              pendingFines.length > 0
                ? "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"
                : "bg-card border-border"
            }`}
          >
            <p
              className={`text-3xl font-bold ${
                pendingFines.length > 0
                  ? "text-red-600 dark:text-red-400"
                  : "text-foreground"
              }`}
            >
              £{pendingFines.reduce((sum, f) => sum + f.amount, 0).toFixed(0)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Outstanding Fines
            </p>
            <p className="text-xs text-muted-foreground">
              {pendingFines.length} pending
            </p>
          </div>

          {/* Outstanding Fees */}
          {(() => {
            const outstandingFees = fees.filter((f) =>
              ["pending", "partial", "overdue"].includes(f.status),
            );
            const outstandingAmount = outstandingFees.reduce(
              (sum, f) => sum + (f.amount_due - f.amount_paid),
              0,
            );
            return (
              <div
                className={`rounded-xl border p-4 text-center ${
                  outstandingAmount > 0
                    ? "bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800"
                    : "bg-card border-border"
                }`}
              >
                <p
                  className={`text-3xl font-bold ${
                    outstandingAmount > 0
                      ? "text-orange-600 dark:text-orange-400"
                      : "text-foreground"
                  }`}
                >
                  £{outstandingAmount.toFixed(0)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Outstanding Fees
                </p>
                <p className="text-xs text-muted-foreground">
                  {outstandingFees.length} invoice
                  {outstandingFees.length !== 1 ? "s" : ""}
                </p>
              </div>
            );
          })()}
        </div>

        {/* Parent Engagement */}
        {engagement && (
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <h3 className="font-semibold flex items-center gap-2">
                <User className="h-4 w-4 text-primary" />
                Parent Engagement
              </h3>
              <span
                className={`text-xs px-2 py-1 rounded-full font-medium ${PORTAL_BADGE[engagement.portal]}`}
              >
                {PORTAL_LABEL[engagement.portal]}
              </span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
              <div className="p-3 bg-muted/30 rounded-lg">
                <p className="text-xl font-bold">
                  {engagement.notif_rate === null
                    ? "—"
                    : `${engagement.notif_rate}%`}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Notifications read
                </p>
                <p className="text-xs text-muted-foreground">
                  {engagement.notif_read}/{engagement.notif_total}
                </p>
              </div>
              <div className="p-3 bg-muted/30 rounded-lg">
                <p className="text-xl font-bold">{engagement.prayer_sheets}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Prayer sheets
                </p>
              </div>
              <div className="p-3 bg-muted/30 rounded-lg">
                <p className="text-xl font-bold">{engagement.feedback_views}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Feedback viewed
                </p>
              </div>
              <div className="p-3 bg-muted/30 rounded-lg">
                <p className="text-xl font-bold">
                  {engagement.meetings_attended}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Meetings attended
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Recent Attendance Trend */}
        {attendanceTrend.length > 0 && (
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" />
              Recent Attendance
              <span className="text-xs font-normal text-muted-foreground">
                (last {attendanceTrend.length} months)
              </span>
            </h3>
            <div className="flex items-end justify-between gap-2 sm:gap-4">
              {attendanceTrend.map((m) => (
                <div key={m.month} className="flex-1 text-center">
                  <div className="flex items-end justify-center h-24">
                    <div
                      className={`w-full max-w-[3rem] mx-auto rounded-t ${
                        m.rate >= 80
                          ? "bg-green-500"
                          : m.rate >= 60
                            ? "bg-yellow-500"
                            : "bg-red-500"
                      }`}
                      style={{ height: `${Math.max(m.rate, 4)}%` }}
                    />
                  </div>
                  <p className="text-sm font-semibold mt-1">{m.rate}%</p>
                  <p className="text-xs text-muted-foreground">{m.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {m.present}/{m.total}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Prayer Breakdown */}
        {prayerSummary && (
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              🙏 Prayer Compliance
            </h3>
            <div className="grid grid-cols-5 gap-2">
              {[
                { name: "Fajr", rate: prayerSummary.fajr_rate },
                { name: "Dhuhr", rate: prayerSummary.dhuhr_rate },
                { name: "Asr", rate: prayerSummary.asr_rate },
                { name: "Maghrib", rate: prayerSummary.maghrib_rate },
                { name: "Isha", rate: prayerSummary.isha_rate },
              ].map((prayer) => (
                <div key={prayer.name} className="text-center">
                  <div
                    className={`text-lg font-bold ${
                      prayer.rate >= 80
                        ? "text-green-600 dark:text-green-400"
                        : prayer.rate >= 50
                          ? "text-yellow-600 dark:text-yellow-400"
                          : "text-red-600 dark:text-red-400"
                    }`}
                  >
                    {prayer.rate}%
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {prayer.name}
                  </div>
                  <div
                    className={`h-1.5 rounded-full mt-1 ${
                      prayer.rate >= 80
                        ? "bg-green-500"
                        : prayer.rate >= 50
                          ? "bg-yellow-500"
                          : "bg-red-500"
                    }`}
                    style={{ width: `${prayer.rate}%` }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Academic Progress */}
        {academicRecords.length > 0 && (
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              📊 Academic Progress
              <span className="text-xs font-normal text-muted-foreground">
                (last {academicRecords.length} assessments)
              </span>
            </h3>
            <div className="space-y-2">
              {academicRecords.map((record) => (
                <div
                  key={record.id}
                  className="flex items-center justify-between p-3 border border-border rounded-lg text-sm"
                >
                  <div>
                    <p className="font-medium">{record.subject_name}</p>
                    <p className="text-xs text-muted-foreground capitalize">
                      {record.assessment_type} ·{" "}
                      {formatDate(record.assessment_date)}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-semibold ${
                      record.percentage >= 80
                        ? "bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400"
                        : record.percentage >= 60
                          ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-400"
                          : "bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-400"
                    }`}
                  >
                    {record.percentage}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Academic Notes */}
        {academicNotes.length > 0 && (
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              📝 Academic Notes
              <span className="text-xs font-normal text-muted-foreground">
                ({academicNotes.length})
              </span>
            </h3>
            <div className="space-y-3">
              {academicNotes.map((note) => (
                <div
                  key={note.id}
                  className="bg-primary/5 border border-primary/20 rounded-lg p-4"
                >
                  <div className="flex items-center justify-between mb-1">
                    <p className="font-medium text-sm">{note.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(note.created_at).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {note.message}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Log meeting outcome — writes a parent-visible academic note */}
        <div className="no-print bg-card border border-border rounded-xl p-5">
          <h3 className="font-semibold mb-1 flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-primary" />
            Log Meeting Outcome
          </h3>
          <p className="text-xs text-muted-foreground mb-4">
            Saves a note the parent will see in their portal, and adds it to
            Academic Notes above.
          </p>
          {linkedParentIds.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No parent portal account is linked to this student yet, so there
              is nobody to send the note to.
            </p>
          ) : (
            <div className="space-y-3">
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => {
                  setNoteTitle(e.target.value);
                  setNoteSaved(false);
                }}
                placeholder={`Parent meeting — ${meetingDate}`}
                className="form-input"
              />
              <textarea
                value={noteMessage}
                onChange={(e) => {
                  setNoteMessage(e.target.value);
                  setNoteSaved(false);
                }}
                rows={4}
                placeholder="What was discussed and agreed…"
                className="form-input"
              />
              <div className="flex items-center gap-3">
                <button
                  onClick={saveMeetingNote}
                  disabled={savingNote || !noteMessage.trim()}
                  className="btn-primary flex items-center gap-2 disabled:opacity-50"
                >
                  {savingNote ? "Saving…" : "Save & notify parent"}
                </button>
                {noteSaved && (
                  <span className="text-sm text-green-600 dark:text-green-400">
                    Saved ✓
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Class Feedback Sessions */}
        <div className="bg-card border border-border rounded-xl p-5">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-primary" />
            Feedback History
            <span className="text-xs font-normal text-muted-foreground">
              (last {feedbackSessions.length} sessions)
            </span>
          </h3>
          {feedbackSessions.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              No feedback sessions recorded yet
            </p>
          ) : (
            <div className="space-y-3">
              {feedbackSessions.map((session) => (
                <div
                  key={session.id}
                  className="border border-border rounded-lg p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">
                      {new Date(session.session_date).toLocaleDateString(
                        "en-GB",
                        {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        },
                      )}
                    </p>
                    {session.studentNote && (
                      <span className="text-xs px-2 py-0.5 bg-orange-100 text-orange-700 dark:bg-orange-900/20 dark:text-orange-400 rounded-full">
                        Personal note
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {session.class_summary}
                  </p>
                  {session.homework && (
                    <div className="bg-blue-50 dark:bg-blue-900/20 rounded px-3 py-1.5">
                      <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                        📝 Homework:{" "}
                        <span className="font-normal">{session.homework}</span>
                      </p>
                    </div>
                  )}
                  {session.studentNote && (
                    <div className="bg-orange-50 dark:bg-orange-900/20 rounded px-3 py-1.5">
                      <p className="text-xs font-medium text-orange-700 dark:text-orange-400">
                        💬 Personal Note:{" "}
                        <span className="font-normal">
                          {session.studentNote}
                        </span>
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Fines History */}
        {fines.length > 0 && (
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-orange-500" />
              Fines Record
            </h3>
            <div className="space-y-2">
              {fines.map((fine) => (
                <div
                  key={fine.id}
                  className="flex items-center justify-between p-3 border border-border rounded-lg text-sm"
                >
                  <div>
                    <p className="font-medium capitalize">
                      {fine.fine_type.replace("_", " ")}
                    </p>
                    {fine.notes && (
                      <p className="text-xs text-muted-foreground">
                        {fine.notes}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {formatDate(fine.issued_date)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">£{fine.amount.toFixed(2)}</p>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        fine.status === "paid"
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {fine.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Fee Invoices */}
        {fees.length > 0 && (
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              💳 Fee Invoices
            </h3>
            <div className="space-y-2">
              {fees.map((fee) => (
                <div
                  key={fee.id}
                  className="flex items-center justify-between p-3 border border-border rounded-lg text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {Array.isArray(fee.fee_structures)
                        ? fee.fee_structures[0]?.name
                        : fee.fee_structures?.name}
                    </p>
                    {fee.period_name && (
                      <p className="text-xs text-muted-foreground">
                        {fee.period_name}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Due: {formatDate(fee.due_date)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">
                      £{fee.amount_due.toFixed(2)}
                    </p>
                    {fee.amount_paid > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Paid: £{fee.amount_paid.toFixed(2)}
                      </p>
                    )}
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        fee.status === "paid"
                          ? "bg-green-100 text-green-700"
                          : fee.status === "overdue"
                            ? "bg-red-100 text-red-700"
                            : fee.status === "partial"
                              ? "bg-orange-100 text-orange-700"
                              : "bg-yellow-100 text-yellow-700"
                      }`}
                    >
                      {fee.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Certificates */}
        {certificates.length > 0 && (
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              🎓 Certificates Earned
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {certificates.map((cert) => (
                <div
                  key={cert.id}
                  className="flex items-center gap-3 p-3 border border-border rounded-lg"
                >
                  <div className="h-10 w-10 bg-yellow-100 dark:bg-yellow-900/20 rounded-lg flex items-center justify-center shrink-0">
                    <span className="text-lg">🏆</span>
                  </div>
                  <div>
                    <p className="font-medium text-sm capitalize">
                      {cert.certificate_type.replace(/_/g, " ")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(cert.issue_date)} · {cert.certificate_number}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Print footer */}
        <div className="hidden print:block border-t border-border pt-4 mt-8 text-xs text-muted-foreground text-center">
          <p>
            Al Hikmah Institute Crawley · Confidential Parent Meeting Report ·{" "}
            {meetingDate}
          </p>
          <p className="mt-1">
            +44 7411 061242 | +44 7738 314404 |
            alhikmahinstitutecrawley@gmail.com
          </p>
        </div>
      </div>
    </>
  );
}
