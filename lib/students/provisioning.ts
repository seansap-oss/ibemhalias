import { createCmsServiceClient } from "@/lib/supabase/cms-server";

export type ServiceSupabaseClient = ReturnType<typeof createCmsServiceClient>;

export interface ProvisionStudentParams {
  email: string;
  fullName: string;
  phone?: string | null;
  password: string;
  batch?: string | null;
  tier?: string;
  whatsappOptIn?: boolean;
  testingAccount?: boolean;
}

export function normalizeStudentBatch(value?: unknown): string {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

/**
 * Fetches all Supabase Auth users across pages so directories beyond 1,000 students stay complete.
 */
export async function listAllAuthUsers(client: ServiceSupabaseClient) {
  const users: any[] = [];
  const perPage = 1000;
  let page = 1;

  while (true) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const chunk = data?.users || [];
    users.push(...chunk);
    if (chunk.length < perPage) break;
    page += 1;
  }

  return users;
}

/**
 * Fetches all rows from a PostgREST query using 1,000-row range pages.
 */
export async function fetchAllRows<T = Record<string, any>>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>
): Promise<T[]> {
  const rows: T[] = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw error;
    const chunk = data || [];
    rows.push(...chunk);
    if (chunk.length < pageSize) break;
    from += pageSize;
  }

  return rows;
}

/**
 * Shared server-side student provisioning & password update helper.
 * Ensures trimmed password persistence in Supabase Auth and consistent
 * profiles rows across Admin Student Management, ERP, and Test Student tools.
 */
export async function upsertStudentAccount(
  client: ServiceSupabaseClient,
  params: ProvisionStudentParams
) {
  const email = String(params.email || "").trim().toLowerCase();
  const fullName = String(params.fullName || "").trim();
  const password = String(params.password || "").trim();
  const batch = normalizeStudentBatch(params.batch);

  if (!email || !email.includes("@")) {
    throw Object.assign(new Error("A valid student email is required."), { status: 400 });
  }
  if (!fullName) {
    throw Object.assign(new Error("Student name is required."), { status: 400 });
  }
  if (!password || password.length < 6) {
    throw Object.assign(new Error("A student password of at least 6 characters is required."), {
      status: 400,
    });
  }

  const { data: created, error: authError } = await client.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
      role: "student",
      ...(batch ? { batch } : {}),
      ...(params.testingAccount ? { testing_account: true } : {}),
    },
  });

  if (authError) throw authError;
  if (!created.user) throw new Error("Student account was not created.");

  const { error: profileError } = await client.from("profiles").upsert(
    {
      id: created.user.id,
      email,
      full_name: fullName,
      phone: params.phone || null,
      role: "student",
      tier: params.tier || "free",
      whatsapp_opt_in: params.whatsappOptIn !== false,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" }
  );

  if (profileError) {
    await client.auth.admin.deleteUser(created.user.id).catch(() => undefined);
    throw profileError;
  }

  return created.user;
}
