import { cookies } from "next/headers";
import { createCmsServiceClient } from "@/lib/supabase/cms-server";
import {
  OWNER_COOKIE,
  hashOwnerPassword,
  checkScryptPassword,
  ownerConfigured,
  checkOwnerPassword,
  issueOwnerToken,
  validOwnerToken,
} from "@/lib/super-admin-crypto";

export {
  OWNER_COOKIE,
  hashOwnerPassword,
  checkScryptPassword,
  ownerConfigured,
  checkOwnerPassword,
  issueOwnerToken,
  validOwnerToken,
};

const VAULT_SECTION = "super-admin-vault";

export async function getSuperAdminVault() {
  try {
    const db = createCmsServiceClient();
    const { data } = await db
      .from("cms_content")
      .select("id,title,description,updated_at")
      .eq("section_path", VAULT_SECTION)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!data?.title || !data?.description) return null;
    return {
      id: data.id as string,
      username: String(data.title).trim(),
      passwordHash: String(data.description).trim(),
      updatedAt: String(data.updated_at || ""),
    };
  } catch {
    return null;
  }
}

export async function saveSuperAdminVault(input: { username: string; password: string }) {
  const username = input.username.trim();
  if (username.length < 3 || username.length > 64) {
    throw new Error("Super Admin username must be 3–64 characters.");
  }
  if (input.password.length < 8) {
    throw new Error("Super Admin password must be at least 8 characters.");
  }
  const passwordHash = hashOwnerPassword(input.password);
  const db = createCmsServiceClient();
  const existing = await getSuperAdminVault();

  if (existing?.id) {
    const { error } = await db
      .from("cms_content")
      .update({
        title: username,
        description: passwordHash,
        is_published: false,
        access_level: "premium",
        media_type: "file",
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await db.from("cms_content").insert({
      section_path: VAULT_SECTION,
      title: username,
      description: passwordHash,
      media_type: "file",
      is_published: false,
      access_level: "premium",
      access_key: "general_premium",
    });
    if (error) throw new Error(error.message);
  }

  return { username };
}

export async function verifyOwnerCredentials(usernameInput: string, passwordInput: string) {
  if (!passwordInput) return false;
  const username = usernameInput.trim().toLowerCase();
  const vault = await getSuperAdminVault();

  if (vault) {
    if (!username || username !== vault.username.toLowerCase()) {
      return false;
    }
    return checkScryptPassword(passwordInput, vault.passwordHash);
  }

  const envUser = String(process.env.AVIT_OWNER_USERNAME || "").trim().toLowerCase();
  if (envUser && username !== envUser) return false;
  return checkOwnerPassword(passwordInput);
}

export async function hasOwnerSession() {
  const jar = await cookies();
  return validOwnerToken(jar.get(OWNER_COOKIE)?.value);
}
