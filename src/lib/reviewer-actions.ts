"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireReviewer, hashPassword, verifyPassword } from "./auth";
import { db } from "./db";

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function updateReviewerProfile(formData: FormData) {
  const user = await requireReviewer();
  const name = text(formData, "name");
  const affiliation = text(formData, "affiliation");
  const orcid = text(formData, "orcid");

  if (name.length < 2) {
    redirect("/reviewer/profile?error=Enter+your+full+name");
  }

  await db.user.update({
    where: { id: user.id },
    data: { name, affiliation, orcid: orcid || null },
  });

  revalidatePath("/reviewer");
  revalidatePath("/reviewer/profile");
  redirect("/reviewer/profile?saved=Profile+updated");
}

export async function changeReviewerPassword(formData: FormData) {
  const user = await requireReviewer();
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (user.passwordHash) {
    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) {
      redirect("/reviewer/profile?error=Current+password+is+not+correct");
    }
  }

  if (password.length < 8) {
    redirect("/reviewer/profile?error=Choose+a+password+of+at+least+8+characters");
  }
  if (password !== confirmPassword) {
    redirect("/reviewer/profile?error=The+passwords+do+not+match");
  }

  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(password) },
  });

  revalidatePath("/reviewer/profile");
  redirect("/reviewer/profile?saved=Password+updated");
}
