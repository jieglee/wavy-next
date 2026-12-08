// Upload gambar ke Cloudinary dengan signed upload (PLAN-v3 §5): backend menandatangani parameter
// (POST /backstage/uploads/sign untuk backstage, POST /me/avatar/sign untuk foto profil pelanggan),
// browser mengirim file langsung ke Cloudinary. API secret tidak pernah ke klien.
import { ApiError, apiPost } from "@/lib/api";
import { bsPost } from "@/lib/backstage-session";

export type UploadKind = "banner" | "poster" | "gallery" | "artist" | "organizer";
type Signature = {
  cloud_name: string;
  api_key: string;
  timestamp: number;
  folder: string;
  allowed_formats: string;
  signature: string;
  upload_url: string;
};

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ACCEPT_IMAGES = "image/jpeg,image/png,image/webp";

export class UploadError extends Error {
  constructor(public reason: "too_large" | "type" | "failed", message: string = reason) {
    super(message);
  }
}

type Uploaded = { url: string; width: number; height: number };

/** Upload satu file; hasil URL https Cloudinary. Lempar ApiError (mis. UPLOAD_NOT_CONFIGURED) atau UploadError. */
export function uploadImage(file: File, kind: UploadKind): Promise<Uploaded> {
  return upload(file, () => bsPost<Signature>("/backstage/uploads/sign", { kind }), MAX_UPLOAD_BYTES);
}

export const MAX_AVATAR_BYTES = 1024 * 1024;

/** Cek foto profil sebelum disimpan sebagai draft (format JPG/PNG/WebP, maks 1 MB). Lempar UploadError. */
export function checkAvatarFile(file: Blob) {
  if (!ACCEPT_IMAGES.split(",").includes(file.type)) throw new UploadError("type");
  if (file.size > MAX_AVATAR_BYTES) throw new UploadError("too_large");
}

/** Foto profil pelanggan (sesi customer). Batas 1 MB. */
export function uploadAvatar(file: File): Promise<Uploaded> {
  return upload(file, () => apiPost<Signature>("/me/avatar/sign"), MAX_AVATAR_BYTES);
}

async function upload(file: File, getSignature: () => Promise<Signature>, maxBytes: number): Promise<Uploaded> {
  if (!ACCEPT_IMAGES.split(",").includes(file.type)) throw new UploadError("type");
  if (file.size > maxBytes) throw new UploadError("too_large");
  const sig = await getSignature();
  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sig.api_key);
  form.append("timestamp", String(sig.timestamp));
  form.append("signature", sig.signature);
  form.append("folder", sig.folder);
  form.append("allowed_formats", sig.allowed_formats);
  let res: Response;
  try {
    res = await fetch(sig.upload_url, { method: "POST", body: form });
  } catch (cause) {
    throw new ApiError(0, cause instanceof Error ? cause.message : "Network error", "NETWORK_ERROR");
  }
  const body = (await res.json().catch(() => ({}))) as { secure_url?: string; width?: number; height?: number; error?: { message?: string } };
  if (!res.ok || !body.secure_url) throw new UploadError("failed", body.error?.message ?? `HTTP ${res.status}`);
  return { url: body.secure_url, width: body.width ?? 0, height: body.height ?? 0 };
}
