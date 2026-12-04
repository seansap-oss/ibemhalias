import { createCmsServiceClient } from "@/lib/supabase/cms-server";

export type ServiceSupabaseClient = ReturnType<typeof createCmsServiceClient>;

export interface ProvisionStudentParams {
  email: string;
  fullName: string;
  phone?: string | null;
  password: string;
  tier?: string;
  whatsappOptIn?: boolean;
  testingAccount?: boolean;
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
