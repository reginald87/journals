"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePublisherAdmin, writeAudit } from "./admin";
import { imageFiles, replaceImageFile, saveImageFile } from "./media";
import { getMediaUsage } from "./media-usage";
import { deleteStorageFile, listStorageFiles } from "./storage";

function message(error: unknown) {
  return error instanceof Error ? error.message : "Media operation failed.";
}

export async function uploadMedia(formData: FormData) {
  const user = await requirePublisherAdmin();
  const [file] = imageFiles(formData, "file");

  if (!file) {
    redirect("/admin/media?error=Choose%20an%20image%20to%20upload.");
  }

  let key: string;
  try {
    key = await saveImageFile(file, "media/library", randomUUID(), "asset");
  } catch (error) {
    redirect(`/admin/media?error=${encodeURIComponent(message(error))}`);
  }

  await writeAudit({
    actorId: user.id,
    action: "media.uploaded",
    entityType: "MediaAsset",
    entityId: key,
    summary: `Media uploaded: ${file.name}`,
  });

  revalidatePath("/admin/media");
  redirect("/admin/media?saved=Media%20uploaded.");
}

export async function replaceMedia(formData: FormData) {
  const user = await requirePublisherAdmin();
  const key = String(formData.get("key") ?? "");
  const [file] = imageFiles(formData, "file");

  if (!key || !file) {
    redirect("/admin/media?error=Choose%20a%20replacement%20image.");
  }

  try {
    await replaceImageFile(key, file);
  } catch (error) {
    redirect(`/admin/media?error=${encodeURIComponent(message(error))}`);
  }

  await writeAudit({
    actorId: user.id,
    action: "media.replaced",
    entityType: "MediaAsset",
    entityId: key,
    summary: `Media replaced: ${key}`,
  });

  revalidatePath("/admin/media");
  revalidatePath("/");
  redirect("/admin/media?saved=Media%20replaced.");
}

export async function deleteMedia(formData: FormData) {
  const user = await requirePublisherAdmin();
  const key = String(formData.get("key") ?? "");

  if (!key.startsWith("media/")) {
    redirect("/admin/media?error=That%20file%20cannot%20be%20deleted.");
  }

  const files = await listStorageFiles("media");
  if (!files.some((file) => file.key === key)) {
    redirect("/admin/media?error=Media%20file%20not%20found.");
  }

  const usage = await getMediaUsage();
  const inUse = usage.get(key) ?? [];
  if (inUse.length) {
    redirect(
      `/admin/media?error=${encodeURIComponent(
        `This image is still used by ${inUse.length} item(s). Remove those references first.`,
      )}`,
    );
  }

  try {
    await deleteStorageFile(key);
  } catch (error) {
    redirect(`/admin/media?error=${encodeURIComponent(message(error))}`);
  }

  await writeAudit({
    actorId: user.id,
    action: "media.deleted",
    entityType: "MediaAsset",
    entityId: key,
    summary: `Media deleted: ${key}`,
  });

  revalidatePath("/admin/media");
  redirect("/admin/media?saved=Media%20deleted.");
}
