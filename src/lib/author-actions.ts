"use server";

import { revalidatePath } from "next/cache";
import { requireAccount } from "./auth";
import { db } from "./db";

export async function markNotificationsRead() {
  const user = await requireAccount();
  await db.notification.updateMany({
    where: { userId: user.id, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/author");
}
