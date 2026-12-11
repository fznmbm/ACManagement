// components/reports/AttendanceReportGenerator.tsx
"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Download, FileText, Table } from "lucide-react";
import { formatDate } from "@/lib/utils/helpers";
import {
  exportAttendanceToPDF,
  exportAttendanceSummaryToPDF,
} from "@/lib/utils/pdfExport";

interface StudentSummaryRow {
  name: string;
  number: string;
  present: number;
  absent: number;
  late: number;
  excused: number;
  sick: number;
  total: number;
}

// Roll the raw attendance records up into one row per student. Shared by the
// on-screen summary table and the Summary PDF so they always agree.
function buildStudentSummary(records: any[]): StudentSummaryRow[] {
  const map: Record<string, StudentSummaryRow> = {};
  records.forEach((r) => {
    const id = r.student_id;
    if (!map[id]) {
      map[id] = {
        name: `${r.students?.first_name ?? ""} ${
          r.students?.last_name ?? ""
        }`.trim(),
        number: r.students?.student_number || "",
        present: 0,
        absent: 0,
        late: 0,
        excused: 0,
        sick: 0,
        total: 0,
      };
    }
    if (
      r.status === "present" ||
      r.status === "absent" ||
      r.status === "late" ||
      r.status === "excused" ||
      r.status === "sick"
    ) {
      const key = r.status as
        | "present"
        | "absent"
        | "late"
        | "excused"
        | "sick";
      map[id][key]++;
    }
    map[id].total++;
  });
  return Object.values(map).sort((a, b) => a.name.localeCompare(b.name));
}

// Sensible default window so the report opens ready to run (last 3 months).
const TODAY_ISO = new Date().toISOString().split("T")[0];
const THREE_MONTHS_AGO_ISO = (() => {
  const d = new Date();
  d.setMonth(d.getMonth() - 3);
  return d.toISOString().split("T")[0];
})();

interface AttendanceReportGeneratorProps {
  classes: Array<{ id: string; name: string }>;
  students: Array<{
    id: string;
    first_name: string;
    last_name: string;
    student_number: string;
  }>;
}

export default function AttendanceReportGenerator({
  classes,
  students,
}: AttendanceReportGeneratorProps) {
  const supabase = createClient();

  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState<any>(null);

  const [filters, setFilters] = useState({
    class_id: "",
    student_id: "",
    from_date: THREE_MONTHS_AGO_ISO,
    to_date: TODAY_ISO,
    status: "",
  });

  const handleFilterChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    setFilters({
      ...filters,
      [e.target.name]: e.target.value,
    });
  };

  const generateReport = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("attendance")
        .select(
          `
          *,
          students (
            id,
            first_name,
            last_name,
            student_number
          ),
          classes (
            id,
            name
          )
        `,
        )
        .order("date", { ascending: false });

      // Apply filters
      if (filters.class_id) {
        query = query.eq("class_id", filters.class_id);
      }
      if (filters.student_id) {
        query = query.eq("student_id", filters.student_id);
      }
      if (filters.from_date) {
        query = query.gte("date", filters.from_date);
      }
      if (filters.to_date) {
        query = query.lte("date", filters.to_date);
      }
      if (filters.status) {
        query = query.eq("status", filters.status);
      }

      const { data, error } = await query;

      if (error) throw error;

      // Calculate statistics
      const total = data?.length || 0;
      const present = data?.filter((a) => a.status === "present").length || 0;
      const absent = data?.filter((a) => a.status === "absent").length || 0;
      const late = data?.filter((a) => a.status === "late").length || 0;
      const excused = data?.filter((a) => a.status === "excused").length || 0;
      const sick = data?.filter((a) => a.status === "sick").length || 0;

      setReportData({
        records: data,
        statistics: {
          total,
          present,
          absent,
          late,
          excused,
          sick,
          presentRate: total > 0 ? Math.round((present / total) * 100) : 0,
        },
      });
    } catch (error) {
      console.error("Error generating report:", error);
      alert("Failed to generate report");
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = () => {
    if (!reportData || !reportData.records) return;

    const headers = [
      "Date",
      "Student",
      "Student Number",
      "Class",
      "Status",
      "Notes",
    ];
    const rows = reportData.records.map((record: any) => [
      record.date,
      `${record.students?.first_name} ${record.students?.last_name}`,
      record.students?.student_number || "",
      record.classes?.name || "",
      record.status,
      record.notes || "",
    ]);

    const csv = [
      headers.join(","),
      ...rows.map((row: any[]) => row.map((cell) => `"${cell}"`).join(",")),
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-report-${
      new Date().toISOString().split("T")[0]
    }.csv`;
    a.click();
  };

  const exportToPDF = () => {
    if (!reportData) return;

    const appliedFilters = {
      class_name: filters.class_id
        ? classes.find((c) => c.id === filters.class_id)?.name || null
        : null,
      student_name: filters.student_id
        ? (() => {
            const student = students.find((s) => s.id === filters.student_id);
            return student
              ? `${student.first_name} ${student.last_name}`
              : null;
          })()
        : null,
      from_date: filters.from_date || null,
      to_date: filters.to_date || null,
    };

    exportAttendanceToPDF({
      records: reportData.records,
      statistics: reportData.statistics,
      filters: appliedFilters,
    });
  };

  const exportSummaryToPDF = () => {
    if (!reportData) return;

    const appliedFilters = {
      class_name: filters.class_id
        ? classes.find((c) => c.id === filters.class_id)?.name || null
        : null,
      from_date: filters.from_date || null,
      to_date: filters.to_date || null,
    };

    exportAttendanceSummaryToPDF({
      statistics: reportData.statistics,
      students: buildStudentSummary(reportData.records),
      filters: appliedFilters,
    });
  };

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="form-label">Class</label>
          <select
            name="class_id"
            value={filters.class_id}
            onChange={handleFilterChange}
            className="form-input"
          >
            <option value="">All Classes</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="form-label">Student</label>
          <select
            name="student_id"
            value={filters.student_id}
            onChange={handleFilterChange}
            className="form-input"
          >
            <option value="">All Students</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {student.first_name} {student.last_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="form-label">Status</label>
          <select
            name="status"
            value={filters.status}
            onChange={handleFilterChange}
            className="form-input"
          >
            <option value="">All Status</option>
            <option value="present">Present</option>
            <option value="absent">Absent</option>
            <option value="late">Late</option>
            <option value="excused">Excused</option>
            <option value="sick">Sick</option>
          </select>
        </div>

        <div>
          <label className="form-label">From Date</label>
          <input
            type="date"
            name="from_date"
            value={filters.from_date}
            onChange={handleFilterChange}
            className="form-input"
          />
        </div>

        <div>
          <label className="form-label">To Date</label>
          <input
            type="date"
            name="to_date"
            value={filters.to_date}
            onChange={handleFilterChange}
            className="form-input"
          />
        </div>

        <div className="flex items-end">
          <button
            onClick={generateReport}
            disabled={loading}
            className="btn-primary w-full"
          >
            {loading ? "Generating..." : "Generate Report"}
          </button>
        </div>
      </div>

      {/* Report Results */}
      {reportData && (
        <div className="space-y-6">
          {/* Statistics */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="bg-card border border-border rounded-lg p-4 text-center">
              <p className="text-2xl font-bold">
                {reportData.statistics.total}
              </p>
              <p className="text-sm text-muted-foreground">Total Records</p>
            </div>
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-green-700">
                {reportData.statistics.present}
              </p>
              <p className="text-sm text-green-600">Present</p>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-red-700">
                {reportData.statistics.absent}
              </p>
              <p className="text-sm text-red-600">Absent</p>
            </div>
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-orange-700">
                {reportData.statistics.late}
              </p>
              <p className="text-sm text-orange-600">Late</p>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-blue-700">
                {reportData.statistics.presentRate}%
              </p>
              <p className="text-sm text-blue-600">Attendance Rate</p>
            </div>
          </div>

          {/* Export Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={exportSummaryToPDF}
              className="btn-primary flex items-center space-x-2"
              title="One page per-student summary with attendance rates — ideal for meetings"
            >
              <FileText className="h-4 w-4" />
              <span>Summary PDF</span>
            </button>
            <button
              onClick={exportToPDF}
              className="btn-outline flex items-center space-x-2"
              title="Full log of every attendance record in range"
            >
              <FileText className="h-4 w-4" />
              <span>Detailed PDF</span>
            </button>
            <button
              onClick={exportToCSV}
              className="btn-outline flex items-center space-x-2"
            >
              <Table className="h-4 w-4" />
              <span>Export to Excel (CSV)</span>
            </button>
          </div>
          <p className="text-xs text-muted-foreground -mt-3">
            <strong>Summary PDF</strong> — one row per student with attendance
            rate (meeting-friendly). <strong>Detailed PDF</strong> — every
            individual record.
          </p>

          {/* Per-student summary — shown when no specific student selected */}
          {!filters.student_id &&
            (() => {
              const rows = buildStudentSummary(reportData.records);
              return (
                <div className="border border-border rounded-lg overflow-hidden">
                  <div className="px-4 py-3 bg-muted/50 border-b">
                    <h4 className="font-semibold text-sm">
                      Student Attendance Summary
                    </h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/30">
                        <tr>
                          <th className="px-4 py-2 text-left font-medium">
                            Student
                          </th>
                          <th className="px-4 py-2 text-center font-medium text-green-600">
                            Present
                          </th>
                          <th className="px-4 py-2 text-center font-medium text-red-600">
                            Absent
                          </th>
                          <th className="px-4 py-2 text-center font-medium text-orange-600">
                            Late
                          </th>
                          <th className="px-4 py-2 text-center font-medium text-blue-600">
                            Excused
                          </th>
                          <th className="px-4 py-2 text-center font-medium text-purple-600">
                            Sick
                          </th>
                          <th className="px-4 py-2 text-center font-medium">
                            Rate
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {rows.map((row, i) => {
                          const rate =
                            row.total > 0
                              ? Math.round((row.present / row.total) * 100)
                              : 0;
                          return (
                            <tr key={i} className="hover:bg-muted/30">
                              <td className="px-4 py-2">
                                <p className="font-medium">{row.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {row.number}
                                </p>
                              </td>
                              <td className="px-4 py-2 text-center">
                                {row.present}
                              </td>
                              <td className="px-4 py-2 text-center">
                                {row.absent}
                              </td>
                              <td className="px-4 py-2 text-center">
                                {row.late}
                              </td>
                              <td className="px-4 py-2 text-center">
                                {row.excused}
                              </td>
                              <td className="px-4 py-2 text-center">
                                {row.sick}
                              </td>
                              <td className="px-4 py-2 text-center">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                    rate >= 80
                                      ? "bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400"
                                      : rate >= 60
                                        ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-400"
                                        : "bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-400"
                                  }`}
                                >
                                  {rate}%
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}

          {/* Preview Table */}
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-border bg-muted/50">
              <h4 className="font-semibold">Report Preview</h4>
              <p className="text-sm text-muted-foreground">
                Showing {reportData.records.length} records
              </p>
            </div>
            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 sticky top-0">
                  <tr>
                    <th className="px-4 py-2 text-left">Date</th>
                    <th className="px-4 py-2 text-left">Student</th>
                    <th className="px-4 py-2 text-left">Class</th>
                    <th className="px-4 py-2 text-left">Status</th>
                    <th className="px-4 py-2 text-left">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {reportData.records.slice(0, 50).map((record: any) => (
                    <tr key={record.id} className="hover:bg-muted/30">
                      <td className="px-4 py-2">
                        {formatDate(record.date, "short")}
                      </td>
                      <td className="px-4 py-2">
                        {record.students?.first_name}{" "}
                        {record.students?.last_name}
                        <span className="text-xs text-muted-foreground ml-2">
                          #{record.students?.student_number}
                        </span>
                      </td>
                      <td className="px-4 py-2">{record.classes?.name}</td>
                      <td className="px-4 py-2">
                        <span
                          className={`px-2 py-1 text-xs rounded-full ${
                            record.status === "present"
                              ? "bg-green-100 text-green-800"
                              : record.status === "absent"
                                ? "bg-red-100 text-red-800"
                                : record.status === "late"
                                  ? "bg-orange-100 text-orange-800"
                                  : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {record.status}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-muted-foreground">
                        {record.notes || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {reportData.records.length > 50 && (
                <div className="px-4 py-3 text-sm text-muted-foreground text-center border-t">
                  Showing first 50 of {reportData.records.length} records.
                  Export to see all.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
