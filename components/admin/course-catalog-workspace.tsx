"use client";

import * as React from "react";
import Link from "next/link";
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileText,
  FileUp,
  Home,
  Loader2,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
  ClipboardList,
} from "lucide-react";

type PackageRow = {
  id: string;
  course_code: string;
  title: string;
  slug: string;
  description: string;
  course_name: string;
  exam_family: string;
  exam_name: string;
  exam_stage: string;
  language: string;
  price_inr: number;
  duration_months: number;
  is_special: boolean;
  sort_order: number;
  mock_test_ids: string[];
  batch_tags: string[];
  test_series_count: number;
  video_series_count: number;
  pdf_count: number;
  buyers_count: number;
  enrolled_count: number;
  is_published: boolean;
  created_at: string;
};

type MockTestOption = {
  id: string;
  title: string;
  exam_category?: string;
  subject?: string;
  status: string;
};

type StudentOption = {
  id: string;
  student_code: string;
  full_name: string;
  email: string;
  phone: string;
  batch: string;
};

type BatchOption = { name: string; count: number };

type PackageDetails = {
  buyers: any[];
  enrolledStudents: any[];
  assets: any[];
  modules: any[];
};

type ModalKind =
  | null
  | { type: "form"; pkg?: PackageRow }
  | { type: "tests"; pkg: PackageRow }
  | { type: "assets"; pkg: PackageRow }
  | { type: "buyers"; pkg: PackageRow }
  | { type: "enrolled"; pkg: PackageRow }
  | { type: "enroll"; pkg: PackageRow };

function formatDdMmYyyy(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function CourseCatalogWorkspace() {
  const [packages, setPackages] = React.useState<PackageRow[]>([]);
  const [courseNames, setCourseNames] = React.useState<string[]>([]);
  const [mockTests, setMockTests] = React.useState<MockTestOption[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");

  const [search, setSearch] = React.useState("");
  const [courseFilter, setCourseFilter] = React.useState("all");
  const [pageSize, setPageSize] = React.useState(10);
  const [page, setPage] = React.useState(1);

  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);
  const [modal, setModal] = React.useState<ModalKind>(null);
  const [details, setDetails] = React.useState<PackageDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = React.useState(false);

  // Form modal state (Add / Edit Package)
  const [form, setForm] = React.useState({
    title: "",
    courseName: "",
    description: "",
    priceInr: "0",
    durationMonths: "12",
    isSpecial: false,
    sortOrder: "1",
    isPublished: true,
    examFamily: "national",
    examStage: "test-series",
    language: "English",
  });

  // Test series linker state
  const [selectedTestIds, setSelectedTestIds] = React.useState<string[]>([]);

  // Asset / PDF uploader state
  const [assetTitle, setAssetTitle] = React.useState("");
  const [assetUrl, setAssetUrl] = React.useState("");
  const [assetFile, setAssetFile] = React.useState<File | null>(null);

  // Enroll Students modal state
  const [studentsDir, setStudentsDir] = React.useState<StudentOption[]>([]);
  const [batchesDir, setBatchesDir] = React.useState<BatchOption[]>([]);
  const [dirLoading, setDirLoading] = React.useState(false);
  const [enrollBatch, setEnrollBatch] = React.useState("");
  const [enrollSearch, setEnrollSearch] = React.useState("");
  const [selectedStudentIds, setSelectedStudentIds] = React.useState<string[]>([]);

  const importCsvRef = React.useRef<HTMLInputElement | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/packages", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok || !body.ok) {
        throw new Error(body.error || "Unable to load packages");
      }
      setPackages(body.packages || []);
      setCourseNames(body.courseNames || []);
      setMockTests(body.mockTests || []);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load packages");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    if (!openMenuId) return;
    const close = () => setOpenMenuId(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [openMenuId]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return packages.filter((pkg) => {
      const matchesCourse =
        courseFilter === "all" || pkg.course_name === courseFilter;
      const matchesQuery =
        !q ||
        `${pkg.title} ${pkg.course_name} ${pkg.course_code}`
          .toLowerCase()
          .includes(q);
      return matchesCourse && matchesQuery;
    });
  }, [packages, search, courseFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  React.useEffect(() => setPage(1), [search, courseFilter, pageSize]);

  const postPackageAction = async (payload: Record<string, any>) => {
    const response = await fetch("/api/admin/packages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok || !data.ok) {
      throw new Error(data.error || "Operation failed");
    }
    return data;
  };

  const loadDetails = async (packageId: string) => {
    setDetailsLoading(true);
    setDetails(null);
    try {
      const response = await fetch(
        `/api/admin/packages?view=details&packageId=${encodeURIComponent(packageId)}`,
        { cache: "no-store" }
      );
      const data = await response.json();
      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Unable to load package details");
      }
      setDetails({
        buyers: data.buyers || [],
        enrolledStudents: data.enrolledStudents || [],
        assets: data.assets || [],
        modules: data.modules || [],
      });
    } catch (err: any) {
      setError(err?.message || "Unable to load package details");
    } finally {
      setDetailsLoading(false);
    }
  };

  const loadStudentDirectory = async () => {
    if (studentsDir.length) return;
    setDirLoading(true);
    try {
      const response = await fetch("/api/admin/packages?view=student_directory", {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Unable to load student directory");
      }
      setStudentsDir(data.students || []);
      setBatchesDir(data.batches || []);
    } catch (err: any) {
      setError(err?.message || "Unable to load students");
    } finally {
      setDirLoading(false);
    }
  };

  const openAddModal = () => {
    setForm({
      title: "",
      courseName: courseNames[0] || "",
      description: "",
      priceInr: "0",
      durationMonths: "12",
      isSpecial: false,
      sortOrder: "1",
      isPublished: true,
      examFamily: "national",
      examStage: "test-series",
      language: "English",
    });
    setModal({ type: "form" });
  };

  const openEditModal = (pkg: PackageRow) => {
    setForm({
      title: pkg.title,
      courseName: pkg.course_name,
      description: pkg.description,
      priceInr: String(pkg.price_inr ?? 0),
      durationMonths: String(pkg.duration_months ?? 12),
      isSpecial: pkg.is_special,
      sortOrder: String(pkg.sort_order ?? 1),
      isPublished: pkg.is_published,
      examFamily: pkg.exam_family || "national",
      examStage: pkg.exam_stage || "test-series",
      language: pkg.language || "English",
    });
    setModal({ type: "form", pkg });
  };

  const saveForm = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const editing = modal?.type === "form" ? modal.pkg : undefined;
      await postPackageAction({
        action: editing ? "update_package" : "create_package",
        ...(editing ? { packageId: editing.id } : {}),
        title: form.title,
        courseName: form.courseName,
        description: form.description,
        priceInr: Number(form.priceInr || 0),
        durationMonths: Number(form.durationMonths || 12),
        isSpecial: form.isSpecial,
        sortOrder: Number(form.sortOrder || 1),
        isPublished: form.isPublished,
        examFamily: form.examFamily,
        examStage: form.examStage,
        language: form.language,
      });
      setModal(null);
      setNotice(editing ? "Package updated." : "Package created.");
      await load();
    } catch (err: any) {
      setError(err?.message || "Unable to save package");
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (pkg: PackageRow) => {
    setBusy(true);
    setError("");
    try {
      await postPackageAction({
        action: "toggle_status",
        packageId: pkg.id,
        published: !pkg.is_published,
      });
      setNotice(
        `${pkg.title} ${!pkg.is_published ? "published" : "moved to draft"}.`
      );
      await load();
    } catch (err: any) {
      setError(err?.message || "Unable to update status");
    } finally {
      setBusy(false);
    }
  };

  const deletePkg = async (pkg: PackageRow) => {
    if (!window.confirm(`Delete package "${pkg.title}"?`)) return;
    setBusy(true);
    setError("");
    try {
      await postPackageAction({ action: "delete_package", packageId: pkg.id });
      setNotice(`Deleted "${pkg.title}".`);
      await load();
    } catch (err: any) {
      setError(err?.message || "Unable to delete package");
    } finally {
      setBusy(false);
    }
  };

  const saveTestSeries = async () => {
    if (modal?.type !== "tests") return;
    setBusy(true);
    setError("");
    try {
      await postPackageAction({
        action: "save_test_series",
        packageId: modal.pkg.id,
        mockTestIds: selectedTestIds,
      });
      setNotice(`Linked ${selectedTestIds.length} test series to "${modal.pkg.title}".`);
      setModal(null);
      await load();
    } catch (err: any) {
      setError(err?.message || "Unable to save test series mapping");
    } finally {
      setBusy(false);
    }
  };

  const uploadPackageAsset = async (event: React.FormEvent) => {
    event.preventDefault();
    if (modal?.type !== "assets") return;
    if (!assetFile && !assetUrl.trim()) {
      setError("Choose a PDF/video file or enter an HTTPS URL.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      let upload: Record<string, any> = {};
      if (assetFile) {
        const fd = new FormData();
        fd.set("file", assetFile);
        fd.set("section_path", `courses/${modal.pkg.slug}`);
        const upRes = await fetch("/api/cms/upload", { method: "POST", body: fd });
        upload = await upRes.json();
        if (!upRes.ok) throw new Error(String(upload.error || "Upload failed"));
      }
      const ext = assetFile?.name.split(".").pop()?.toLowerCase();
      const linkExt = assetUrl
        ? new URL(assetUrl).pathname.split(".").pop()?.toLowerCase()
        : "";
      const mediaType = assetUrl
        ? /youtu(?:\.be|be\.com)/i.test(assetUrl)
          ? "youtube"
          : linkExt === "pdf"
            ? "pdf"
            : "video"
        : ext === "pdf"
          ? "pdf"
          : ["mp4", "mov", "webm"].includes(ext || "")
            ? "video"
            : ["doc", "docx"].includes(ext || "")
              ? "word"
              : "file";

      await postPackageAction({
        action: "attach_asset",
        packageId: modal.pkg.id,
        title: assetTitle.trim() || assetFile?.name || "Package Material",
        mediaType,
        storagePath: upload.storage_path || "",
        fileName: upload.file_name || null,
        fileSize: upload.file_size || null,
        mimeType: upload.mime_type || null,
        externalUrl: assetUrl.trim(),
      });
      setAssetTitle("");
      setAssetUrl("");
      setAssetFile(null);
      await Promise.all([loadDetails(modal.pkg.id), load()]);
      setNotice("Material added to package.");
    } catch (err: any) {
      setError(err?.message || "Unable to attach material");
    } finally {
      setBusy(false);
    }
  };

  const deleteAsset = async (assetId: string) => {
    if (modal?.type !== "assets") return;
    setBusy(true);
    try {
      await postPackageAction({ action: "delete_asset", assetId });
      await Promise.all([loadDetails(modal.pkg.id), load()]);
    } catch (err: any) {
      setError(err?.message || "Unable to remove material");
    } finally {
      setBusy(false);
    }
  };

  const submitEnrollStudents = async () => {
    if (modal?.type !== "enroll") return;
    setBusy(true);
    setError("");
    try {
      const res = await postPackageAction({
        action: "enroll_students",
        packageId: modal.pkg.id,
        batchName: enrollBatch || undefined,
        studentIds: selectedStudentIds,
      });
      setNotice(`Enrolled ${res.enrolled || 0} student(s) into "${modal.pkg.title}".`);
      setEnrollBatch("");
      setSelectedStudentIds([]);
      setModal(null);
      await load();
    } catch (err: any) {
      setError(err?.message || "Unable to enroll students");
    } finally {
      setBusy(false);
    }
  };

  const unenrollStudent = async (studentId: string) => {
    if (modal?.type !== "enrolled") return;
    setBusy(true);
    try {
      await postPackageAction({
        action: "unenroll_student",
        packageId: modal.pkg.id,
        studentId,
      });
      await Promise.all([loadDetails(modal.pkg.id), load()]);
    } catch (err: any) {
      setError(err?.message || "Unable to remove enrollment");
    } finally {
      setBusy(false);
    }
  };

  const importPackagesCsv = async (file: File) => {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      setError("Package CSV file is empty.");
      return;
    }
    const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const idx = (names: string[]) =>
      names.map((n) => header.indexOf(n)).find((i) => i >= 0) ?? -1;
    const iPkg = idx(["package", "title", "package name", "name"]);
    const iCourse = idx(["course", "course name", "exam"]);
    const iPrice = idx(["price", "price_inr", "amount"]);
    const iSpecial = idx(["is special", "is_special", "special"]);
    const iSort = idx(["sort", "sort_order"]);
    const iStatus = idx(["status"]);

    if (iPkg < 0) {
      setError("CSV must contain a Package / Title column.");
      return;
    }

    const records = lines.slice(1).map((line) => {
      const c = parseCsvLine(line);
      return {
        title: c[iPkg] || "",
        courseName: iCourse >= 0 ? c[iCourse] || "General" : "General",
        priceInr: iPrice >= 0 ? Number(c[iPrice] || 0) : 0,
        isSpecial: iSpecial >= 0 ? c[iSpecial] : "No",
        sortOrder: iSort >= 0 ? Number(c[iSort] || 1) : 1,
        status: iStatus >= 0 ? c[iStatus] : "Published",
      };
    });

    setBusy(true);
    setError("");
    try {
      const res = await postPackageAction({
        action: "bulk_import_packages",
        records,
      });
      setNotice(`Imported ${res.created || 0} packages (${res.skipped || 0} skipped).`);
      await load();
    } catch (err: any) {
      setError(err?.message || "Package import failed");
    } finally {
      setBusy(false);
      if (importCsvRef.current) importCsvRef.current.value = "";
    }
  };

  const pageNumbers = React.useMemo(() => {
    const start = Math.max(1, currentPage - 2);
    const end = Math.min(pageCount, start + 4);
    const arr: number[] = [];
    for (let i = start; i <= end; i += 1) arr.push(i);
    return arr;
  }, [currentPage, pageCount]);

  const matchingEnrollStudents = React.useMemo(() => {
    const q = enrollSearch.trim().toLowerCase();
    return studentsDir
      .filter(
        (s) =>
          !q ||
          `${s.full_name} ${s.email} ${s.phone} ${s.batch} ${s.student_code}`
            .toLowerCase()
            .includes(q)
      )
      .slice(0, 60);
  }, [studentsDir, enrollSearch]);

  return (
    <main className="min-h-screen bg-[#f3f5f9] p-4 text-slate-900 lg:p-6">
      <div className="mx-auto max-w-[1600px]">
        {/* Top Page Heading & Breadcrumb matching reference */}
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-800">
              Package/Batch
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Manage packages, batches, linked test series, PDFs, videos, buyers and student enrollments.
            </p>
          </div>
          <nav className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Home className="h-3.5 w-3.5" />
            <Link href="/admin/dashboard" className="hover:text-slate-800">
              Home
            </Link>
            <span>&gt;</span>
            <span className="font-semibold text-slate-700">Package/Batch</span>
          </nav>
        </header>

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
          >
            <span>{error}</span>
            <button type="button" onClick={() => setError("")}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="mb-4 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
          >
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice("")}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Main Card */}
        <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
          {/* Card Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-bold text-slate-800">Package List</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  aria-label="Search Packages"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search Packages"
                  className="h-9 w-56 rounded border border-slate-300 bg-white pl-8 pr-3 text-xs outline-none focus:border-[#3b82f6]"
                />
              </div>

              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex h-9 items-center gap-1 rounded bg-[#3b7ddd] px-3.5 text-xs font-bold text-white shadow-sm hover:bg-[#316bc2]"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>

              <Link
                href="/admin/courses/new"
                className="inline-flex h-9 items-center gap-1 rounded border border-[#3b7ddd] bg-white px-3.5 text-xs font-bold text-[#3b7ddd] hover:bg-blue-50"
              >
                <BookOpen className="h-3.5 w-3.5" /> + Create Course
              </Link>

              <button
                type="button"
                onClick={() => importCsvRef.current?.click()}
                className="inline-flex h-9 items-center gap-1 rounded border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FileUp className="h-3.5 w-3.5" /> Import CSV
              </button>
              <input
                ref={importCsvRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void importPackagesCsv(f);
                }}
              />
            </div>
          </div>

          {/* Filter Row */}
          <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 px-5 py-3 text-xs">
            <label className="flex items-center gap-2 font-semibold text-slate-700">
              <span>Show</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="h-9 rounded border border-slate-300 bg-white px-2.5 text-xs"
              >
                {[10, 20, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>

            <select
              aria-label="Select Course"
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="h-9 min-w-[240px] rounded border border-slate-300 bg-white px-3 text-xs text-slate-700"
            >
              <option value="all">Select Course</option>
              {courseNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <span className="ml-auto text-xs font-medium text-slate-500">
              {filtered.length} package{filtered.length === 1 ? "" : "s"}
            </span>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1220px] border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold text-slate-700">
                <tr>
                  <th className="w-10 px-3 py-3">#</th>
                  <th className="px-3 py-3">Package</th>
                  <th className="px-3 py-3">Course</th>
                  <th className="px-3 py-3">Price</th>
                  <th className="px-3 py-3">Is Special</th>
                  <th className="px-3 py-3">No of Test Series</th>
                  <th className="px-3 py-3">No of Video Series</th>
                  <th className="px-3 py-3">Buyers</th>
                  <th className="px-3 py-3">Enrolled Students</th>
                  <th className="px-3 py-3">Sort</th>
                  <th className="px-3 py-3">Created Date</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={13} className="px-4 py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
                      Loading packages…
                    </td>
                  </tr>
                ) : visible.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="px-4 py-12 text-center text-slate-500">
                      {packages.length
                        ? "No packages match the current filter."
                        : 'No packages yet. Click "+ Add" or "+ Create Course" to create your first package.'}
                    </td>
                  </tr>
                ) : (
                  visible.map((pkg, idx) => (
                    <tr
                      key={pkg.id}
                      className="border-b border-slate-100 hover:bg-slate-50/70"
                    >
                      <td className="px-3 py-3 font-semibold text-slate-600">
                        {(currentPage - 1) * pageSize + idx + 1}
                      </td>
                      <td className="max-w-[340px] px-3 py-3">
                        <button
                          type="button"
                          onClick={() => openEditModal(pkg)}
                          className="text-left font-semibold text-slate-800 hover:text-[#3b7ddd]"
                        >
                          {pkg.title}
                        </button>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                          {pkg.course_code ? <span>{pkg.course_code}</span> : null}
                          {pkg.pdf_count > 0 ? (
                            <span className="rounded bg-blue-50 px-1.5 py-0.5 font-semibold text-blue-700">
                              {pkg.pdf_count} PDF{pkg.pdf_count === 1 ? "" : "s"}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="max-w-[240px] px-3 py-3 text-slate-600">
                        {pkg.course_name}
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-700">
                        {pkg.price_inr}
                      </td>
                      <td className="px-3 py-3 text-slate-700">
                        {pkg.is_special ? "Yes" : "No"}
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTestIds(pkg.mock_test_ids || []);
                            setModal({ type: "tests", pkg });
                          }}
                          className="font-semibold text-slate-700 hover:text-[#3b7ddd] hover:underline"
                          title="Manage Test Series"
                        >
                          {pkg.test_series_count}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setModal({ type: "assets", pkg });
                            void loadDetails(pkg.id);
                          }}
                          className="font-semibold text-slate-700 hover:text-[#3b7ddd] hover:underline"
                          title="Manage Video Series & PDFs"
                        >
                          {pkg.video_series_count > 0 ? pkg.video_series_count : "—"}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setModal({ type: "buyers", pkg });
                            void loadDetails(pkg.id);
                          }}
                          className="font-semibold text-slate-700 hover:text-[#3b7ddd] hover:underline"
                        >
                          view{pkg.buyers_count > 0 ? ` (${pkg.buyers_count})` : ""}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setModal({ type: "enrolled", pkg });
                            void loadDetails(pkg.id);
                          }}
                          className="font-semibold text-slate-700 hover:text-[#3b7ddd] hover:underline"
                        >
                          view{pkg.enrolled_count > 0 ? ` (${pkg.enrolled_count})` : ""}
                        </button>
                      </td>
                      <td className="px-3 py-3 text-slate-700">{pkg.sort_order}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                        {formatDdMmYyyy(pkg.created_at)}
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void toggleStatus(pkg)}
                          className={`rounded px-2 py-0.5 text-[10px] font-bold text-white ${
                            pkg.is_published
                              ? "bg-[#28a745] hover:bg-emerald-700"
                              : "bg-amber-500 hover:bg-amber-600"
                          }`}
                        >
                          {pkg.is_published ? "Published" : "Draft"}
                        </button>
                      </td>
                      <td className="relative px-3 py-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId((cur) => (cur === pkg.id ? null : pkg.id));
                          }}
                          className="inline-flex items-center gap-1 rounded bg-[#e89d28] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#d68d1b]"
                        >
                          <ChevronDown className="h-3 w-3" />
                          Action
                        </button>

                        {openMenuId === pkg.id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-3 top-10 z-50 w-52 rounded-md border border-slate-200 bg-white py-1 shadow-xl"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                openEditModal(pkg);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Edit3 className="h-3.5 w-3.5 text-slate-500" />
                              Edit Package
                            </button>
                            <Link
                              href={`/admin/courses/${pkg.id}/edit`}
                              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <BookOpen className="h-3.5 w-3.5 text-slate-500" />
                              Full Course Builder
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setSelectedTestIds(pkg.mock_test_ids || []);
                                setModal({ type: "tests", pkg });
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <ClipboardList className="h-3.5 w-3.5 text-slate-500" />
                              Manage Test Series ({pkg.test_series_count})
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setModal({ type: "assets", pkg });
                                void loadDetails(pkg.id);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <FileText className="h-3.5 w-3.5 text-slate-500" />
                              Manage PDFs &amp; Videos ({pkg.pdf_count + pkg.video_series_count})
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setEnrollBatch("");
                                setSelectedStudentIds([]);
                                setModal({ type: "enroll", pkg });
                                void loadStudentDirectory();
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-[#174699] hover:bg-blue-50"
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                              Enroll Students / Batch
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setModal({ type: "enrolled", pkg });
                                void loadDetails(pkg.id);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Users className="h-3.5 w-3.5 text-slate-500" />
                              View Enrolled ({pkg.enrolled_count})
                            </button>
                            <div className="my-1 border-t border-slate-100" />
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                void deletePkg(pkg);
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Bar matching screenshot */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3 text-xs">
            <div className="inline-flex items-center overflow-hidden rounded border border-slate-200">
              {currentPage > 1 && (
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-8 items-center gap-1 border-r border-slate-200 bg-white px-3 text-slate-600 hover:bg-slate-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Prev
                </button>
              )}
              {pageNumbers.map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setPage(num)}
                  className={`h-8 min-w-8 border-r border-slate-200 px-3 font-semibold ${
                    num === currentPage
                      ? "bg-[#3b7ddd] text-white"
                      : "bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {num}
                </button>
              ))}
              {currentPage < pageCount && (
                <>
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                    className="inline-flex h-8 items-center gap-1 border-r border-slate-200 bg-white px-3 text-slate-600 hover:bg-slate-50"
                  >
                    Next <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage(pageCount)}
                    className="h-8 bg-white px-3 text-slate-600 hover:bg-slate-50"
                  >
                    Last ›
                  </button>
                </>
              )}
            </div>
            <span className="text-slate-500">
              Page {currentPage} of {pageCount}
            </span>
          </div>
        </section>
      </div>

      {/* Add / Edit Package Modal */}
      {modal?.type === "form" && (
        <ModalShell
          title={modal.pkg ? "Edit Package / Batch" : "Add Package / Batch"}
          onClose={() => setModal(null)}
        >
          <form onSubmit={saveForm} className="space-y-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block font-bold text-slate-700 sm:col-span-2">
                Package Name *
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="#84 SSC, Banking & Others | Test Series (2026)"
                  className="mt-1 h-10 w-full rounded border border-slate-300 px-3 text-sm"
                />
              </label>

              <label className="block font-bold text-slate-700 sm:col-span-2">
                Course Name *
                <input
                  required
                  list="package-course-suggestions"
                  value={form.courseName}
                  onChange={(e) => setForm({ ...form, courseName: e.target.value })}
                  placeholder="SSC, Banking & Others Test Series 2026"
                  className="mt-1 h-10 w-full rounded border border-slate-300 px-3 text-sm"
                />
                <datalist id="package-course-suggestions">
                  {courseNames.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </label>

              <label className="block font-bold text-slate-700">
                Price (₹)
                <input
                  type="number"
                  min={0}
                  value={form.priceInr}
                  onChange={(e) => setForm({ ...form, priceInr: e.target.value })}
                  className="mt-1 h-10 w-full rounded border border-slate-300 px-3 text-sm"
                />
              </label>

              <label className="block font-bold text-slate-700">
                Sort Order
                <input
                  type="number"
                  min={1}
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                  className="mt-1 h-10 w-full rounded border border-slate-300 px-3 text-sm"
                />
              </label>

              <label className="block font-bold text-slate-700">
                Access Duration (Months)
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={form.durationMonths}
                  onChange={(e) =>
                    setForm({ ...form, durationMonths: e.target.value })
                  }
                  className="mt-1 h-10 w-full rounded border border-slate-300 px-3 text-sm"
                />
              </label>

              <div className="flex items-end gap-5 pb-2">
                <label className="flex cursor-pointer items-center gap-2 font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.isSpecial}
                    onChange={(e) =>
                      setForm({ ...form, isSpecial: e.target.checked })
                    }
                  />
                  Is Special
                </label>
                <label className="flex cursor-pointer items-center gap-2 font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) =>
                      setForm({ ...form, isPublished: e.target.checked })
                    }
                  />
                  Published
                </label>
              </div>

              <label className="block font-bold text-slate-700 sm:col-span-2">
                Description
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Package details shown to students..."
                  className="mt-1 w-full rounded border border-slate-300 p-3 text-sm"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t pt-3">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="h-9 rounded border border-slate-300 px-4 font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-9 items-center gap-1.5 rounded bg-[#3b7ddd] px-4 font-bold text-white disabled:opacity-50"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {modal.pkg ? "Save Changes" : "Create Package"}
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* Manage Test Series Modal */}
      {modal?.type === "tests" && (
        <ModalShell
          title={`Manage Test Series — ${modal.pkg.title}`}
          onClose={() => setModal(null)}
        >
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <p className="text-slate-600">
                Select tests from Mock Test &amp; AI Exam Maker to include in this package.
              </p>
              <Link
                href="/admin/mock-test"
                className="font-bold text-[#3b7ddd] hover:underline"
              >
                Open Mock Test Maker ↗
              </Link>
            </div>
            <div className="max-h-80 space-y-1.5 overflow-y-auto rounded border border-slate-200 p-2">
              {mockTests.length === 0 ? (
                <p className="p-4 text-center text-slate-500">
                  No mock tests created yet.
                </p>
              ) : (
                mockTests.map((t) => {
                  const checked = selectedTestIds.includes(t.id);
                  return (
                    <label
                      key={t.id}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded p-2 ${
                        checked ? "bg-blue-50" : "hover:bg-slate-50"
                      }`}
                    >
                      <span className="flex items-center gap-2 font-semibold text-slate-800">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedTestIds((cur) =>
                              e.target.checked
                                ? [...cur, t.id]
                                : cur.filter((id) => id !== t.id)
                            )
                          }
                        />
                        {t.title}
                      </span>
                      <span className="text-[10px] uppercase text-slate-500">
                        {t.exam_category || "Exam"} · {t.status}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
            <div className="flex justify-end gap-2 border-t pt-3">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="h-9 rounded border border-slate-300 px-4 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveTestSeries()}
                className="h-9 rounded bg-[#3b7ddd] px-4 font-bold text-white"
              >
                Save Test Series ({selectedTestIds.length})
              </button>
            </div>
          </div>
        </ModalShell>
      )}

      {/* Manage PDFs & Videos Modal */}
      {modal?.type === "assets" && (
        <ModalShell
          title={`Manage PDFs & Videos — ${modal.pkg.title}`}
          onClose={() => setModal(null)}
        >
          <div className="space-y-4 text-xs">
            <form
              onSubmit={uploadPackageAsset}
              className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2"
            >
              <label className="font-bold text-slate-700 sm:col-span-2">
                Material Title
                <input
                  value={assetTitle}
                  onChange={(e) => setAssetTitle(e.target.value)}
                  placeholder="e.g. Banking Quantitative Aptitude Notes PDF"
                  className="mt-1 h-9 w-full rounded border border-slate-300 bg-white px-3"
                />
              </label>
              <label className="font-bold text-slate-700">
                Upload PDF / Video / File
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.mp4,.mov,.webm,.mp3,.wav,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => setAssetFile(e.target.files?.[0] || null)}
                  className="mt-1 block w-full rounded border border-slate-300 bg-white p-1.5"
                />
              </label>
              <label className="font-bold text-slate-700">
                Or HTTPS Video / PDF Link
                <input
                  type="url"
                  value={assetUrl}
                  onChange={(e) => setAssetUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 h-9 w-full rounded border border-slate-300 bg-white px-3"
                />
              </label>
              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-9 items-center gap-1.5 rounded bg-[#3b7ddd] px-4 font-bold text-white"
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Add PDF / Video
                </button>
              </div>
            </form>

            {detailsLoading ? (
              <p className="py-6 text-center text-slate-500">Loading materials…</p>
            ) : (details?.assets || []).length === 0 ? (
              <p className="rounded border border-dashed p-6 text-center text-slate-500">
                No PDFs or videos attached to this package yet.
              </p>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {(details?.assets || []).map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded border border-slate-200 p-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {["video", "youtube"].includes(a.media_type) ? (
                        <Video className="h-4 w-4 shrink-0 text-indigo-600" />
                      ) : (
                        <FileText className="h-4 w-4 shrink-0 text-blue-600" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate font-bold text-slate-800">
                          {a.title}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {a.asset_number} · {a.media_type}
                          {a.file_name ? ` · ${a.file_name}` : ""}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void deleteAsset(a.id)}
                      className="rounded px-2 py-1 text-[11px] font-bold text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </ModalShell>
      )}

      {/* Enroll Students / Batch Modal */}
      {modal?.type === "enroll" && (
        <ModalShell
          title={`Enroll Students — ${modal.pkg.title}`}
          onClose={() => setModal(null)}
        >
          <div className="space-y-4 text-xs">
            <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-3">
              <label className="block font-bold text-[#174699]">
                Option 1: Bulk Enroll an Entire Student Batch
                <select
                  value={enrollBatch}
                  onChange={(e) => setEnrollBatch(e.target.value)}
                  className="mt-1.5 h-9 w-full rounded border border-slate-300 bg-white px-3 text-xs text-slate-800"
                >
                  <option value="">-- Select a Batch (optional) --</option>
                  {batchesDir.map((b) => (
                    <option key={b.name} value={b.name}>
                      {b.name} ({b.count} students)
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div>
              <label className="block font-bold text-slate-700">
                Option 2: Select Individual Students ({selectedStudentIds.length} selected)
                <input
                  value={enrollSearch}
                  onChange={(e) => setEnrollSearch(e.target.value)}
                  placeholder="Search name, email, mobile or batch..."
                  className="mt-1.5 h-9 w-full rounded border border-slate-300 px-3"
                />
              </label>
              <div className="mt-2 max-h-60 space-y-1 overflow-y-auto rounded border border-slate-200 p-2">
                {dirLoading ? (
                  <p className="py-6 text-center text-slate-500">
                    Loading student directory…
                  </p>
                ) : (
                  matchingEnrollStudents.map((s) => {
                    const checked = selectedStudentIds.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded p-1.5 ${
                          checked ? "bg-blue-50" : "hover:bg-slate-50"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedStudentIds((cur) =>
                                e.target.checked
                                  ? [...cur, s.id]
                                  : cur.filter((id) => id !== s.id)
                              )
                            }
                          />
                          <span>
                            <b className="text-slate-800">{s.full_name}</b>
                            <span className="ml-2 text-slate-500">{s.email}</span>
                          </span>
                        </span>
                        {s.batch && (
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                            {s.batch}
                          </span>
                        )}
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t pt-3">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="h-9 rounded border border-slate-300 px-4 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || (!enrollBatch && selectedStudentIds.length === 0)}
                onClick={() => void submitEnrollStudents()}
                className="inline-flex h-9 items-center gap-1.5 rounded bg-[#28a745] px-4 font-bold text-white disabled:opacity-50"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm Enrollment
              </button>
            </div>
          </div>
        </ModalShell>
      )}

      {/* Buyers Modal */}
      {modal?.type === "buyers" && (
        <ModalShell
          title={`Buyers — ${modal.pkg.title}`}
          onClose={() => setModal(null)}
        >
          <div className="text-xs">
            {detailsLoading ? (
              <p className="py-6 text-center text-slate-500">Loading buyers…</p>
            ) : (details?.buyers || []).length === 0 ? (
              <p className="rounded border border-dashed p-6 text-center text-slate-500">
                No paid checkout orders recorded for this package yet.
              </p>
            ) : (
              <div className="max-h-80 overflow-y-auto">
                <table className="w-full border-collapse text-left">
                  <thead className="border-b bg-slate-50">
                    <tr>
                      <th className="p-2">Buyer</th>
                      <th className="p-2">Email</th>
                      <th className="p-2">Amount</th>
                      <th className="p-2">Receipt</th>
                      <th className="p-2">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(details?.buyers || []).map((b) => (
                      <tr key={b.id} className="border-b">
                        <td className="p-2 font-semibold">{b.buyer_name}</td>
                        <td className="p-2">{b.buyer_email}</td>
                        <td className="p-2 font-bold">
                          ₹{Math.round((b.amount_paise || 0) / 100)}
                        </td>
                        <td className="p-2 font-mono">{b.receipt_number || "—"}</td>
                        <td className="p-2">{formatDdMmYyyy(b.paid_at || b.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </ModalShell>
      )}

      {/* Enrolled Students Modal */}
      {modal?.type === "enrolled" && (
        <ModalShell
          title={`Enrolled Students — ${modal.pkg.title}`}
          onClose={() => setModal(null)}
        >
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-600">
                {(details?.enrolledStudents || []).length} enrolled student(s)
              </span>
              <button
                type="button"
                onClick={() => {
                  const pkg = modal.pkg;
                  setEnrollBatch("");
                  setSelectedStudentIds([]);
                  setModal({ type: "enroll", pkg });
                  void loadStudentDirectory();
                }}
                className="inline-flex h-8 items-center gap-1 rounded bg-[#3b7ddd] px-3 font-bold text-white"
              >
                <UserPlus className="h-3.5 w-3.5" /> Enroll Students
              </button>
            </div>
            {detailsLoading ? (
              <p className="py-6 text-center text-slate-500">
                Loading enrolled students…
              </p>
            ) : (details?.enrolledStudents || []).length === 0 ? (
              <p className="rounded border border-dashed p-6 text-center text-slate-500">
                No students enrolled yet. Click &ldquo;Enroll Students&rdquo; above to add students or an entire batch.
              </p>
            ) : (
              <div className="max-h-80 overflow-y-auto">
                <table className="w-full border-collapse text-left">
                  <thead className="border-b bg-slate-50">
                    <tr>
                      <th className="p-2">Student</th>
                      <th className="p-2">Email</th>
                      <th className="p-2">Via</th>
                      <th className="p-2">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(details?.enrolledStudents || []).map((st) => (
                      <tr key={st.user_id} className="border-b">
                        <td className="p-2 font-semibold">{st.full_name}</td>
                        <td className="p-2">{st.email}</td>
                        <td className="p-2 capitalize">
                          {String(st.enrolled_via || "").replaceAll("_", " ")}
                        </td>
                        <td className="p-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void unenrollStudent(st.user_id)}
                            className="font-semibold text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </ModalShell>
      )}
    </main>
  );
}

function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[180] grid place-items-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h3 className="truncate pr-4 text-sm font-bold text-slate-800">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[80vh] overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
