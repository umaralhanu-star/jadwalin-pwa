import React from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAdminUserId, verifyOpsUnlockCookie } from "@/lib/ops/auth";
import { OpsConsole } from "@/components/ops/OpsConsole";

export const dynamic = "force-dynamic";

export default async function OpsJadwalinPage() {
  // Defense-in-depth Server Component verification (in addition to src/middleware.ts)
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user || !isAdminUserId(user.id)) {
      notFound();
    }

    const initialUnlocked = await verifyOpsUnlockCookie(user.id);

    return (
      <OpsConsole
        operatorId={user.id}
        operatorEmail={user.email || "operator@jadwalin"}
        initialUnlocked={initialUnlocked}
      />
    );
  } catch {
    notFound();
  }
}
