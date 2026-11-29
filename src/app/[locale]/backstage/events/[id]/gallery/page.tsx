"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { ArrowDown, ArrowUp, ImagePlus, Link2, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { bsDelete, bsPost, bsPut } from "@/lib/backstage-session";
import { ACCEPT_IMAGES, uploadImage } from "@/lib/upload";
import type { GalleryImage } from "@/lib/backoffice";
import { useAdminError } from "@/hooks/use-admin-error";
import { EmptyState } from "@/components/states/async-states";
import { btn, inputCls } from "@/components/admin/admin-ui";
import { useUploadError } from "@/components/backstage/image-field";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";

const MAX = 20;

/** Galeri event: banyak gambar, tambah (unggah / URL), hapus, urutkan naik/turun (aman di 360px & keyboard). */
export default function EventGalleryPage() {
  const t = useTranslations("Backstage.content");
  const backstageError = useAdminError();
  const uploadError = useUploadError();
  const { event, reload } = useWorkspaceEvent();
  const fileRef = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<GalleryImage[]>(event.gallery);
  const [busy, setBusy] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const left = MAX - images.length;

  async function add(urls: string[]) {
    for (const u of urls) {
      const img = await bsPost<GalleryImage>(`/backstage/events/${event.id}/images`, { url: u });
      setImages((list) => [...list, img]);
    }
  }

  async function onFiles(files: FileList | null) {
    const list = Array.from(files ?? []).slice(0, left);
    if (!list.length) return;
    setBusy("upload");
    setError(null);
    let done = 0;
    try {
      for (const file of list) {
        const res = await uploadImage(file, "gallery");
        await add([res.url]);
        done++;
      }
      toast.success(t("galleryAdded", { n: done }));
    } catch (err) {
      setError(uploadError(err));
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
      reload();
    }
  }

  async function onUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!/^https?:\/\/\S+$/i.test(url.trim())) return setError(t("galleryUrlInvalid"));
    setBusy("url");
    setError(null);
    try {
      await add([url.trim()]);
      setUrl("");
      toast.success(t("galleryAdded", { n: 1 }));
      reload();
    } catch (err) {
      setError(backstageError(err));
    } finally {
      setBusy(null);
    }
  }

  async function move(index: number, dir: -1 | 1) {
    const next = [...images];
    const [item] = next.splice(index, 1);
    next.splice(index + dir, 0, item);
    setImages(next);
    setBusy(`move-${item.id}`);
    try {
      setImages(await bsPut<GalleryImage[]>(`/backstage/events/${event.id}/images/order`, { ids: next.map((i) => i.id) }));
      reload();
    } catch (err) {
      setImages(images);
      toast.error(backstageError(err));
    } finally {
      setBusy(null);
    }
  }

  async function remove(img: GalleryImage) {
    if (!window.confirm(t("galleryConfirmDelete"))) return;
    setBusy(`del-${img.id}`);
    try {
      await bsDelete(`/backstage/event-images/${img.id}`);
      setImages((list) => list.filter((i) => i.id !== img.id));
      toast.success(t("galleryDeleted"));
      reload();
    } catch (err) {
      toast.error(backstageError(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("galleryTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("galleryHint", { max: MAX })}</p>
        </div>
        <p className="font-mono text-xs text-muted-foreground">{t("galleryCount", { n: images.length, max: MAX })}</p>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center">
        <input ref={fileRef} id="gallery-files" type="file" accept={ACCEPT_IMAGES} multiple className="sr-only" onChange={(e) => onFiles(e.target.files)} />
        <label
          htmlFor="gallery-files"
          className={cn(btn.primary, "cursor-pointer", (busy !== null || left <= 0) && "pointer-events-none opacity-50")}
          aria-disabled={busy !== null || left <= 0}
        >
          <ImagePlus className="h-4 w-4" />
          {busy === "upload" ? t("uploading") : t("galleryUpload")}
        </label>
        <span className="text-xs text-muted-foreground">{t("or")}</span>
        <form onSubmit={onUrl} className="flex min-w-0 flex-1 gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">{t("galleryUrl")}</span>
            <input type="url" inputMode="url" className={inputCls} placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
          </label>
          <button type="submit" disabled={busy !== null || left <= 0 || !url.trim()} className={btn.outline}>
            <Link2 className="h-4 w-4" />
            {t("add")}
          </button>
        </form>
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {images.length === 0 ? (
        <EmptyState title={t("galleryEmpty")} description={t("galleryEmptyText")} />
      ) : (
        <ol className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {images.map((img, i) => (
            <li key={img.id} className="overflow-hidden rounded-xl border border-border bg-background">
              <div className="relative aspect-4/3 bg-stage">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={t("galleryAlt", { n: i + 1 })} className="h-full w-full object-cover" loading="lazy" />
                <span className="absolute left-2 top-2 rounded-md bg-foreground/70 px-1.5 py-0.5 font-mono text-[11px] text-background">{i + 1}</span>
              </div>
              <div className="flex items-center justify-between gap-1 p-1.5">
                <div className="flex gap-0.5">
                  <button
                    type="button"
                    className={btn.ghost}
                    disabled={i === 0 || busy !== null}
                    onClick={() => move(i, -1)}
                    aria-label={t("moveUp", { n: i + 1 })}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className={btn.ghost}
                    disabled={i === images.length - 1 || busy !== null}
                    onClick={() => move(i, 1)}
                    aria-label={t("moveDown", { n: i + 1 })}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
                <button
                  type="button"
                  className={cn(btn.ghost, "hover:text-destructive")}
                  disabled={busy !== null}
                  onClick={() => remove(img)}
                  aria-label={t("galleryDelete", { n: i + 1 })}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
