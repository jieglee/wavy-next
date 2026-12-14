"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { ArrowDown, ArrowUp, ImagePlus, Link2, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { bsPut } from "@/lib/backstage-session";
import { ACCEPT_IMAGES, uploadImage } from "@/lib/upload";
import { useAdminError } from "@/hooks/use-admin-error";
import { EmptyState } from "@/components/states/async-states";
import { btn, inputCls, labelCls } from "@/components/admin/admin-ui";
import { useUploadError } from "@/components/backstage/image-field";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";

const MAX = 6;

/**
 * Denah kursi event: gambar denah & daftar harga yang tampil di menu "Denah Kursi" (app) dan halaman konser (web).
 * Unggah / URL, urutkan, hapus, lalu Simpan (PUT sekali). Tanpa gambar = denah tidak ditampilkan.
 */
export default function EventSeatmapPage() {
  const t = useTranslations("Backstage.content");
  const backstageError = useAdminError();
  const uploadError = useUploadError();
  const { event, reload } = useWorkspaceEvent();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(event.seatmap?.name ?? "");
  const [images, setImages] = useState<string[]>(event.seatmap?.images ?? []);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState<"upload" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const left = MAX - images.length;
  const saved = JSON.stringify({ name: event.seatmap?.name ?? "", images: event.seatmap?.images ?? [] });
  const dirty = JSON.stringify({ name: name.trim(), images }) !== saved;

  async function onFiles(files: FileList | null) {
    const list = Array.from(files ?? []).slice(0, left);
    if (!list.length) return;
    setBusy("upload");
    setError(null);
    try {
      for (const file of list) {
        const res = await uploadImage(file, "gallery");
        setImages((cur) => [...cur, res.url]);
      }
    } catch (err) {
      setError(uploadError(err));
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function onUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!/^https?:\/\/\S+$/i.test(url.trim())) return setError(t("galleryUrlInvalid"));
    setError(null);
    setImages((cur) => [...cur, url.trim()]);
    setUrl("");
  }

  function move(index: number, dir: -1 | 1) {
    const next = [...images];
    const [item] = next.splice(index, 1);
    next.splice(index + dir, 0, item);
    setImages(next);
  }

  async function save() {
    setBusy("save");
    setError(null);
    try {
      await bsPut(`/backstage/events/${event.id}/seatmap`, { name: name.trim(), images });
      toast.success(t("seatmapSaved"));
      reload();
    } catch (err) {
      setError(backstageError(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("seatmapTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("seatmapHint", { max: MAX })}</p>
        </div>
        <button type="button" className={btn.primary} disabled={!dirty || busy !== null} onClick={save}>
          {busy === "save" ? t("seatmapSaving") : t("seatmapSave")}
        </button>
      </div>

      <label className="block max-w-xl">
        <span className={labelCls}>{t("seatmapName")}</span>
        <input className={inputCls} value={name} maxLength={200} placeholder={t("seatmapNamePlaceholder")} onChange={(e) => setName(e.target.value)} />
      </label>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center">
        <input ref={fileRef} id="seatmap-files" type="file" accept={ACCEPT_IMAGES} multiple className="sr-only" onChange={(e) => onFiles(e.target.files)} />
        <label
          htmlFor="seatmap-files"
          className={cn(btn.outline, "cursor-pointer", (busy !== null || left <= 0) && "pointer-events-none opacity-50")}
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
        <EmptyState title={t("seatmapEmpty")} description={t("seatmapEmptyText")} />
      ) : (
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {images.map((src, i) => (
            <li key={`${src}-${i}`} className="overflow-hidden rounded-xl border border-border bg-background">
              <div className="relative flex aspect-4/3 items-center justify-center bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={t("seatmapAlt", { n: i + 1 })} className="h-full w-full object-contain" loading="lazy" />
                <span className="absolute left-2 top-2 rounded-md bg-foreground/70 px-1.5 py-0.5 font-mono text-[11px] text-background">{i + 1}</span>
              </div>
              <div className="flex items-center justify-between gap-1 p-1.5">
                <div className="flex gap-0.5">
                  <button type="button" className={btn.ghost} disabled={i === 0 || busy !== null} onClick={() => move(i, -1)} aria-label={t("moveUp", { n: i + 1 })}>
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
                  onClick={() => setImages((cur) => cur.filter((_, k) => k !== i))}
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
