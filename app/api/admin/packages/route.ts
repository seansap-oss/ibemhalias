import { NextRequest, NextResponse } from "next/server";
import { canManageCourses } from "@/lib/course-admin";
import { createCmsServiceClient } from "@/lib/supabase/cms-server";
import { logAdminWork } from "@/lib/admin-audit";
import {
  fetchAllRows,
  listAllAuthUsers,
  normalizeStudentBatch,
} from "@/lib/students/provisioning";

export const dynamic = "force-dynamic";

type AnyRow = Record<string, any>;

type PackageMeta = {
  is_special?: boolean;
  sort_order?: number;
  parent_course?: string;
  mock_test_ids?: string[];
  batch_tags?: string[];
};

const uuid = (value: unknown) =>
  /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(String(value || ""));

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 82);

const fail = (message: string, status = 400) =>
  NextResponse.json({ ok: false, error: message }, { status });

function parseMeta(raw: unknown): PackageMeta {
  if (!raw || typeof raw !== "string") return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function readMetaForCourse(db: any, courseId: string): Promise<PackageMeta> {
  const { data } = await db
    .from("live_class_settings")
    .select("value")
    .eq("key", `package_meta:${courseId}`)
    .maybeSingle();
  return parseMeta(data?.value);
}

async function writeMetaForCourse(
  db: any,
  courseId: string,
  meta: PackageMeta
) {
  const { error } = await db.from("live_class_settings").upsert(
    {
      key: `package_meta:${courseId}`,
      value: JSON.stringify(meta),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );
  if (error) throw error;
}

async function buildPackageList(db: any) {
  const [
    courses,
    metaRows,
    contentRows,
    mockTestsRes,
    enrollments,
    orders,
    orderItems,
  ] = await Promise.all([
    fetchAllRows((from, to) =>
      db
        .from("courses")
        .select(
          "id,course_code,title,slug,description,exam_family,exam_name,exam_stage,language,category,level,price_inr,discounted_price_inr,duration_months,is_published,created_at"
        )
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .range(from, to)
    ),
    fetchAllRows((from, to) =>
      db
        .from("live_class_settings")
        .select("key,value")
        .like("key", "package_meta:%")
        .order("key", { ascending: true })
        .range(from, to)
    ),
    fetchAllRows((from, to) =>
      db
        .from("cms_content")
        .select("id,course_id,media_type")
        .not("course_id", "is", null)
        .order("id", { ascending: true })
        .range(from, to)
    ),
    db
      .from("mock_tests")
      .select("id,title,exam_category,subject,status,duration_minutes,total_marks")
      .order("created_at", { ascending: false })
      .limit(400),
    fetchAllRows((from, to) =>
      db
        .from("enrollments")
        .select("user_id,course_id,payment_status")
        .eq("payment_status", "paid")
        .order("user_id", { ascending: true })
        .order("course_id", { ascending: true })
        .range(from, to)
    ),
    fetchAllRows((from, to) =>
      db
        .from("course_purchase_orders")
        .select("id,course_id,status")
        .eq("status", "paid")
        .order("id", { ascending: true })
        .range(from, to)
    ),
    fetchAllRows((from, to) =>
      db
        .from("course_purchase_order_items")
        .select("order_id,course_id")
        .order("order_id", { ascending: true })
        .order("course_id", { ascending: true })
        .range(from, to)
    ),
  ]);

  if (mockTestsRes.error) throw mockTestsRes.error;

  const metaByCourse = new Map<string, PackageMeta>();
  for (const row of metaRows) {
    const id = String(row.key || "").slice("package_meta:".length);
    if (id) metaByCourse.set(id, parseMeta(row.value));
  }

  const videoCounts = new Map<string, number>();
  const pdfCounts = new Map<string, number>();
  for (const row of contentRows) {
    const cid = String(row.course_id || "");
    if (!cid) continue;
    const type = String(row.media_type || "").toLowerCase();
    if (type === "video" || type === "youtube") {
      videoCounts.set(cid, (videoCounts.get(cid) || 0) + 1);
    } else if (type === "pdf") {
      pdfCounts.set(cid, (pdfCounts.get(cid) || 0) + 1);
    }
  }

  const enrolledSets = new Map<string, Set<string>>();
  for (const row of enrollments) {
    const cid = String(row.course_id || "");
    const uid = String(row.user_id || "");
    if (!cid || !uid) continue;
    const set = enrolledSets.get(cid) || new Set<string>();
    set.add(uid);
    enrolledSets.set(cid, set);
  }

  const paidOrderIds = new Set(orders.map((o: AnyRow) => String(o.id)));
  const buyerOrderSets = new Map<string, Set<string>>();
  for (const order of orders) {
    const cid = String(order.course_id || "");
    if (!cid) continue;
    const set = buyerOrderSets.get(cid) || new Set<string>();
    set.add(String(order.id));
    buyerOrderSets.set(cid, set);
  }
  for (const item of orderItems) {
    const oid = String(item.order_id || "");
    const cid = String(item.course_id || "");
    if (!oid || !cid || !paidOrderIds.has(oid)) continue;
    const set = buyerOrderSets.get(cid) || new Set<string>();
    set.add(oid);
    buyerOrderSets.set(cid, set);
  }

  const packages = courses.map((course: AnyRow) => {
    const meta = metaByCourse.get(course.id) || {};
    const mockTestIds = Array.isArray(meta.mock_test_ids)
      ? meta.mock_test_ids.filter(Boolean)
      : [];
    const courseName =
      String(meta.parent_course || "").trim() ||
      String(course.exam_name || "").trim() ||
      "General";

    return {
      id: course.id,
      course_code: course.course_code || "",
      title: course.title,
      slug: course.slug,
      description: course.description || "",
      course_name: courseName,
      exam_family: course.exam_family || "national",
      exam_name: course.exam_name || courseName,
      exam_stage: course.exam_stage || "foundation",
      language: course.language || "English",
      price_inr: Number(course.discounted_price_inr ?? course.price_inr ?? 0),
      duration_months: Number(course.duration_months || 12),
      is_special: Boolean(meta.is_special),
      sort_order: Number(meta.sort_order ?? 1),
      mock_test_ids: mockTestIds,
      batch_tags: Array.isArray(meta.batch_tags) ? meta.batch_tags : [],
      test_series_count: mockTestIds.length,
      video_series_count: videoCounts.get(course.id) || 0,
      pdf_count: pdfCounts.get(course.id) || 0,
      buyers_count: buyerOrderSets.get(course.id)?.size || 0,
      enrolled_count: enrolledSets.get(course.id)?.size || 0,
      is_published: Boolean(course.is_published),
      created_at: course.created_at,
    };
  });

  packages.sort(
    (a, b) =>
      a.sort_order - b.sort_order ||
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  const courseNames = Array.from(
    new Set(packages.map((p) => p.course_name).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  return {
    packages,
    courseNames,
    mockTests: mockTestsRes.data || [],
  };
}

export async function GET(request: NextRequest) {
  if (!(await canManageCourses())) return fail("Admin access required", 403);
  const db = createCmsServiceClient();
  const view = request.nextUrl.searchParams.get("view") || "";
  const packageId = request.nextUrl.searchParams.get("packageId") || "";

  try {
    if (view === "details" && uuid(packageId)) {
      const [
        courseRes,
        enrollRows,
        directOrders,
        orderItems,
        assetsRes,
        modulesRes,
        meta,
      ] = await Promise.all([
        db.from("courses").select("*").eq("id", packageId).maybeSingle(),
        fetchAllRows((from, to) =>
          db
            .from("enrollments")
            .select("user_id,course_id,amount_paid,enrolled_via,payment_status,enrolled_at,notes")
            .eq("course_id", packageId)
            .eq("payment_status", "paid")
            .order("enrolled_at", { ascending: false })
            .order("user_id", { ascending: true })
            .range(from, to)
        ),
        db
          .from("course_purchase_orders")
          .select("id,buyer_name,buyer_email,buyer_phone,amount_paise,payment_method,payment_reference,status,receipt_number,created_at,paid_at")
          .eq("course_id", packageId)
          .eq("status", "paid")
          .order("created_at", { ascending: false }),
        db
          .from("course_purchase_order_items")
          .select("order_id")
          .eq("course_id", packageId),
        db
          .from("cms_content")
          .select("id,asset_number,module_id,title,media_type,file_name,file_size,external_url,storage_path,is_published,created_at")
          .eq("course_id", packageId)
          .order("created_at", { ascending: false }),
        db
          .from("modules")
          .select("id,title,order_index")
          .eq("course_id", packageId)
          .order("order_index"),
        readMetaForCourse(db, packageId),
      ]);

      if (courseRes.error) throw courseRes.error;
      if (!courseRes.data) return fail("Package not found", 404);

      const userIds = Array.from(
        new Set(enrollRows.map((e: AnyRow) => String(e.user_id)).filter(Boolean))
      );
      const profileMap = new Map<string, AnyRow>();
      for (let i = 0; i < userIds.length; i += 200) {
        const chunk = userIds.slice(i, i + 200);
        if (!chunk.length) continue;
        const { data: profs } = await db
          .from("profiles")
          .select("id,full_name,email,phone,student_code")
          .in("id", chunk);
        for (const p of profs || []) profileMap.set(p.id, p);
      }

      const itemOrderIds = Array.from(
        new Set(
          (orderItems.data || [])
            .map((i: AnyRow) => String(i.order_id))
            .filter(Boolean)
        )
      );
      let extraOrders: AnyRow[] = [];
      if (itemOrderIds.length) {
        const { data: more } = await db
          .from("course_purchase_orders")
          .select("id,buyer_name,buyer_email,buyer_phone,amount_paise,payment_method,payment_reference,status,receipt_number,created_at,paid_at")
          .in("id", itemOrderIds)
          .eq("status", "paid");
        extraOrders = more || [];
      }

      const buyerMap = new Map<string, AnyRow>();
      for (const o of [...(directOrders.data || []), ...extraOrders]) {
        buyerMap.set(o.id, o);
      }

      const enrolledStudents = enrollRows.map((e: AnyRow) => {
        const p = profileMap.get(e.user_id) || {};
        return {
          user_id: e.user_id,
          student_code: p.student_code || "",
          full_name: p.full_name || "Student",
          email: p.email || "",
          phone: p.phone || "",
          enrolled_via: e.enrolled_via || "admin_manual",
          enrolled_at: e.enrolled_at,
        };
      });

      return NextResponse.json(
        {
          ok: true,
          course: courseRes.data,
          meta,
          buyers: Array.from(buyerMap.values()),
          enrolledStudents,
          assets: assetsRes.data || [],
          modules: modulesRes.data || [],
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    if (view === "student_directory") {
      const [profiles, authUsers] = await Promise.all([
        fetchAllRows((from, to) =>
          db
            .from("profiles")
            .select("id,full_name,email,phone,student_code")
            .eq("role", "student")
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .range(from, to)
        ),
        listAllAuthUsers(db),
      ]);

      const batchById = new Map<string, string>();
      const batchCounts = new Map<string, number>();
      for (const u of authUsers) {
        const b = normalizeStudentBatch(u?.user_metadata?.batch);
        batchById.set(u.id, b);
      }
      const students = profiles.map((p: AnyRow) => {
        const batch = batchById.get(p.id) || "";
        if (batch) batchCounts.set(batch, (batchCounts.get(batch) || 0) + 1);
        return {
          id: p.id,
          student_code: p.student_code || "",
          full_name: p.full_name || "",
          email: p.email || "",
          phone: p.phone || "",
          batch,
        };
      });
      const batches = Array.from(batchCounts.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([name, count]) => ({ name, count }));

      return NextResponse.json(
        { ok: true, students, batches },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const data = await buildPackageList(db);
    return NextResponse.json(
      { ok: true, ...data },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error: any) {
    return fail(error?.message || "Unable to load packages", 500);
  }
}

export async function POST(request: NextRequest) {
  if (!(await canManageCourses())) return fail("Admin access required", 403);
  const db = createCmsServiceClient();

  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "");
    await logAdminWork(
      `Package/Batch: ${action}`,
      String(body.title || body.packageId || "Packages")
    );

    if (action === "create_package") {
      const title = String(body.title || "").trim().slice(0, 180);
      const courseName =
        String(body.courseName || body.examName || "").trim().slice(0, 140) ||
        "General";
      const description =
        String(body.description || "").trim().slice(0, 4000) ||
        `${title} — ${courseName}`;
      const examFamily = String(body.examFamily || "national").trim() || "national";
      const examStage = String(body.examStage || "test-series").trim() || "test-series";
      const language = String(body.language || "English").trim() || "English";
      const priceInr = Math.max(0, Math.round(Number(body.priceInr || 0)));
      const durationMonths = Math.max(1, Math.min(120, Math.round(Number(body.durationMonths || 12))));
      const isSpecial = Boolean(body.isSpecial);
      const sortOrder = Math.max(1, Math.round(Number(body.sortOrder || 1)));
      const isPublished = body.isPublished !== false;
      const mockTestIds = Array.isArray(body.mockTestIds)
        ? body.mockTestIds.filter(Boolean)
        : [];
      const batchTags = Array.isArray(body.batchTags)
        ? body.batchTags.map((b: unknown) => normalizeStudentBatch(b)).filter(Boolean)
        : [];

      if (!title) return fail("Package name is required.");

      const baseSlug = slugify(title) || `package-${Date.now()}`;
      let slug = baseSlug;
      const { data: existingSlug } = await db
        .from("courses")
        .select("id")
        .eq("slug", slug)
        .maybeSingle();
      if (existingSlug?.id) {
        slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
      }

      const { data: created, error } = await db
        .from("courses")
        .insert({
          title,
          slug,
          description,
          exam_family: examFamily,
          exam_name: courseName,
          exam_stage: examStage,
          language,
          category: examStage,
          level: "beginner",
          price_inr: priceInr,
          price: priceInr,
          duration_months: durationMonths,
          is_published: isPublished,
        })
        .select("id,course_code,title,slug")
        .single();

      if (error) return fail(error.message, 500);

      await writeMetaForCourse(db, created.id, {
        is_special: isSpecial,
        sort_order: sortOrder,
        parent_course: courseName,
        mock_test_ids: mockTestIds,
        batch_tags: batchTags,
      });

      return NextResponse.json({ ok: true, package: created });
    }

    if (action === "update_package") {
      const packageId = String(body.packageId || "");
      if (!uuid(packageId)) return fail("Invalid package ID");

      const title = String(body.title || "").trim().slice(0, 180);
      const courseName =
        String(body.courseName || body.examName || "").trim().slice(0, 140) ||
        "General";
      const description =
        String(body.description || "").trim().slice(0, 4000) ||
        `${title} — ${courseName}`;
      const priceInr = Math.max(0, Math.round(Number(body.priceInr || 0)));
      const durationMonths = Math.max(1, Math.min(120, Math.round(Number(body.durationMonths || 12))));
      const isSpecial = Boolean(body.isSpecial);
      const sortOrder = Math.max(1, Math.round(Number(body.sortOrder || 1)));
      const isPublished = body.isPublished !== false;

      if (!title) return fail("Package name is required.");

      const existingMeta = await readMetaForCourse(db, packageId);

      const { error } = await db
        .from("courses")
        .update({
          title,
          description,
          exam_name: courseName,
          exam_family: String(body.examFamily || "national"),
          exam_stage: String(body.examStage || "test-series"),
          category: String(body.examStage || "test-series"),
          language: String(body.language || "English"),
          price_inr: priceInr,
          price: priceInr,
          duration_months: durationMonths,
          is_published: isPublished,
        })
        .eq("id", packageId);

      if (error) return fail(error.message, 500);

      await writeMetaForCourse(db, packageId, {
        ...existingMeta,
        is_special: isSpecial,
        sort_order: sortOrder,
        parent_course: courseName,
        ...(Array.isArray(body.mockTestIds)
          ? { mock_test_ids: body.mockTestIds.filter(Boolean) }
          : {}),
        ...(Array.isArray(body.batchTags)
          ? {
              batch_tags: body.batchTags
                .map((b: unknown) => normalizeStudentBatch(b))
                .filter(Boolean),
            }
          : {}),
      });

      return NextResponse.json({ ok: true });
    }

    if (action === "toggle_status") {
      const packageId = String(body.packageId || "");
      if (!uuid(packageId)) return fail("Invalid package ID");
      const published = Boolean(body.published);
      const { error } = await db
        .from("courses")
        .update({ is_published: published })
        .eq("id", packageId);
      if (error) return fail(error.message, 500);
      return NextResponse.json({ ok: true });
    }

    if (action === "save_test_series") {
      const packageId = String(body.packageId || "");
      if (!uuid(packageId)) return fail("Invalid package ID");
      const mockTestIds = Array.isArray(body.mockTestIds)
        ? body.mockTestIds.filter((x: unknown) => uuid(x))
        : [];
      const existingMeta = await readMetaForCourse(db, packageId);
      await writeMetaForCourse(db, packageId, {
        ...existingMeta,
        mock_test_ids: mockTestIds,
      });
      return NextResponse.json({ ok: true, count: mockTestIds.length });
    }

    if (action === "attach_asset") {
      const packageId = String(body.packageId || "");
      if (!uuid(packageId)) return fail("Invalid package ID");
      const title = String(body.title || "").trim().slice(0, 180);
      const mediaType = String(body.mediaType || "pdf").toLowerCase();
      const allowed = new Set(["pdf", "video", "youtube", "audio", "word", "excel", "image", "file"]);
      if (!title || !allowed.has(mediaType)) {
        return fail("Valid title and media type are required.");
      }

      const storagePath = String(body.storagePath || "");
      const externalUrl = String(body.externalUrl || "");
      if (!storagePath && !externalUrl) {
        return fail("Upload a file or enter an HTTPS link.");
      }
      if (externalUrl && !/^https:\/\//i.test(externalUrl)) {
        return fail("External links must use https://");
      }
      if (storagePath && !/^[\w/-]+\/[\w.\-]+$/.test(storagePath)) {
        return fail("Invalid storage path.");
      }

      const { data: course } = await db
        .from("courses")
        .select("slug")
        .eq("id", packageId)
        .maybeSingle();
      if (!course) return fail("Package not found", 404);

      let moduleId = String(body.moduleId || "");
      if (!uuid(moduleId)) {
        const { data: firstModule } = await db
          .from("modules")
          .select("id")
          .eq("course_id", packageId)
          .order("order_index")
          .limit(1)
          .maybeSingle();
        if (firstModule?.id) {
          moduleId = firstModule.id;
        } else {
          const { data: createdModule, error: modErr } = await db
            .from("modules")
            .insert({
              course_id: packageId,
              title: "Package Materials",
              order_index: 0,
            })
            .select("id")
            .single();
          if (modErr) return fail(modErr.message, 500);
          moduleId = createdModule.id;
        }
      }

      const { data: asset, error } = await db
        .from("cms_content")
        .insert({
          section_path: `/courses/${course.slug}`,
          course_id: packageId,
          module_id: moduleId,
          title,
          media_type: mediaType,
          file_name: body.fileName || null,
          file_size: Number(body.fileSize) || null,
          mime_type: body.mimeType || null,
          storage_path: storagePath || null,
          external_url: externalUrl || null,
          access_level: "premium",
          access_key: "general_premium",
          is_published: true,
        })
        .select("id,asset_number,title,media_type")
        .single();

      if (error) return fail(error.message, 500);
      return NextResponse.json({ ok: true, asset });
    }

    if (action === "delete_asset") {
      const assetId = String(body.assetId || "");
      if (!uuid(assetId)) return fail("Invalid asset ID");
      const { error } = await db.from("cms_content").delete().eq("id", assetId);
      if (error) return fail(error.message, 500);
      return NextResponse.json({ ok: true });
    }

    if (action === "enroll_students") {
      const packageId = String(body.packageId || "");
      if (!uuid(packageId)) return fail("Invalid package ID");

      let targetIds: string[] = Array.isArray(body.studentIds)
        ? body.studentIds.filter((x: unknown) => uuid(x))
        : [];
      const batchName = normalizeStudentBatch(body.batchName);

      if (batchName) {
        const authUsers = await listAllAuthUsers(db);
        const batchUserIds = authUsers
          .filter((u: AnyRow) => normalizeStudentBatch(u?.user_metadata?.batch) === batchName)
          .map((u: AnyRow) => String(u.id));
        targetIds = Array.from(new Set([...targetIds, ...batchUserIds]));
      }

      if (!targetIds.length) {
        return fail("Select at least one student or batch to enroll.");
      }

      const note = batchName
        ? `Enrolled by admin via Package/Batch (${batchName})`
        : "Enrolled by admin via Package/Batch";

      let enrolled = 0;
      for (let i = 0; i < targetIds.length; i += 200) {
        const chunk = targetIds.slice(i, i + 200);
        const rows = chunk.map((userId) => ({
          user_id: userId,
          course_id: packageId,
          amount_paid: 0,
          enrolled_via: "manual_admin",
          payment_status: "paid",
          notes: note,
        }));
        const { error } = await db
          .from("enrollments")
          .upsert(rows, { onConflict: "user_id,course_id" });
        if (error) return fail(error.message, 500);
        enrolled += chunk.length;
      }

      // Best-effort sync for mapped live classes
      if (targetIds.length <= 25) {
        await Promise.all(
          targetIds.map(async (uid) => {
            try {
              await db.rpc("sync_live_class_assignments", {
                p_class_id: null,
                p_student_id: uid,
              });
            } catch {
              // ignore best-effort sync errors
            }
          })
        );
      } else {
        try {
          await db.rpc("sync_live_class_assignments", {
            p_class_id: null,
            p_student_id: null,
          });
        } catch {
          // ignore best-effort sync errors
        }
      }

      return NextResponse.json({ ok: true, enrolled });
    }

    if (action === "unenroll_student") {
      const packageId = String(body.packageId || "");
      const studentId = String(body.studentId || "");
      if (!uuid(packageId) || !uuid(studentId)) {
        return fail("Invalid package or student ID");
      }
      const { error } = await db
        .from("enrollments")
        .delete()
        .eq("user_id", studentId)
        .eq("course_id", packageId);
      if (error) return fail(error.message, 500);
      try {
        await db.rpc("reconcile_live_class_assignments_for_student", {
          p_student_id: studentId,
        });
      } catch {
        // ignore best-effort reconcile errors
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "bulk_import_packages") {
      const records = Array.isArray(body.records) ? body.records : [];
      if (!records.length) return fail("No package rows provided.");
      let created = 0;
      let skipped = 0;

      const existingRows = await fetchAllRows((from, to) =>
        db
          .from("courses")
          .select("id,title")
          .order("id", { ascending: true })
          .range(from, to)
      );
      const existingTitles = new Set(
        existingRows.map((r: AnyRow) => String(r.title || "").trim().toLowerCase())
      );

      for (const row of records.slice(0, 200)) {
        const title = String(row.title || row.package || "").trim().slice(0, 180);
        const courseName =
          String(row.courseName || row.course || "").trim().slice(0, 140) ||
          "General";
        if (!title || existingTitles.has(title.toLowerCase())) {
          skipped += 1;
          continue;
        }
        existingTitles.add(title.toLowerCase());
        const priceInr = Math.max(0, Math.round(Number(row.priceInr ?? row.price ?? 0)));
        const isSpecial = ["yes", "true", "1"].includes(
          String(row.isSpecial ?? row.is_special ?? "").trim().toLowerCase()
        );
        const sortOrder = Math.max(1, Math.round(Number(row.sortOrder ?? row.sort ?? 1)));
        const isPublished =
          String(row.status || "published").trim().toLowerCase() !== "draft";
        const slug = `${slugify(title) || "pkg"}-${Date.now().toString(36).slice(-4)}-${created}`;

        const { data: inserted, error } = await db
          .from("courses")
          .insert({
            title,
            slug,
            description: String(row.description || `${title} (${courseName})`).slice(0, 4000),
            exam_family: "national",
            exam_name: courseName,
            exam_stage: "test-series",
            category: "test-series",
            language: "English",
            level: "beginner",
            price_inr: priceInr,
            price: priceInr,
            duration_months: 12,
            is_published: isPublished,
          })
          .select("id")
          .single();

        if (error || !inserted) {
          skipped += 1;
          continue;
        }
        await writeMetaForCourse(db, inserted.id, {
          is_special: isSpecial,
          sort_order: sortOrder,
          parent_course: courseName,
          mock_test_ids: [],
          batch_tags: [],
        });
        created += 1;
      }

      return NextResponse.json({ ok: true, created, skipped });
    }

    if (action === "delete_package") {
      const packageId = String(body.packageId || "");
      if (!uuid(packageId)) return fail("Invalid package ID");

      const [{ count: orderCount }, { count: itemCount }] = await Promise.all([
        db
          .from("course_purchase_orders")
          .select("id", { count: "exact", head: true })
          .eq("course_id", packageId),
        db
          .from("course_purchase_order_items")
          .select("id", { count: "exact", head: true })
          .eq("course_id", packageId),
      ]);

      if ((orderCount || 0) > 0 || (itemCount || 0) > 0) {
        return fail(
          "This package has payment orders attached. Unpublish it instead of deleting to preserve ERP audit history.",
          409
        );
      }

      await db
        .from("live_class_settings")
        .delete()
        .eq("key", `package_meta:${packageId}`);
      const { error } = await db.from("courses").delete().eq("id", packageId);
      if (error) return fail(error.message, 500);
      return NextResponse.json({ ok: true });
    }

    return fail("Unknown package action.");
  } catch (error: any) {
    return fail(error?.message || "Package operation failed", 500);
  }
}
