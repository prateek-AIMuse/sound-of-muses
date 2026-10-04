"use server";

import { revalidatePath } from "next/cache";
import { getCurrentProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

async function requireAdmin() {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") throw new Error("Only admins can do this.");
  return profile;
}

export async function reviewTeacher(form: FormData) {
  const admin = await requireAdmin();
  const userId = String(form.get("user_id") ?? "");
  const decision = form.get("decision") === "approve" ? "approved" : "rejected";
  const note = String(form.get("note") ?? "").trim() || null;
  const db = createAdminClient();
  await db.from("profiles").update({ teacher_status: decision }).eq("id", userId).eq("role", "teacher");
  await db.from("teacher_applications")
    .update({ reviewed_by: admin.id, reviewed_at: new Date().toISOString(), review_note: note })
    .eq("user_id", userId);
  revalidatePath("/admin");
}

export async function setStudentRegion(form: FormData) {
  await requireAdmin();
  const userId = String(form.get("user_id") ?? "");
  const region = form.get("region") === "IN" ? "IN" : "INTL";
  await createAdminClient().from("profiles").update({ region, region_source: "admin" }).eq("id", userId).eq("role", "student");
  revalidatePath("/admin");
}
