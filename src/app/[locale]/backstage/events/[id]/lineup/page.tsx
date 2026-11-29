"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { ArrowDown, ArrowUp, Crown, Plus, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { bsGet, bsPut } from "@/lib/backstage-session";
import type { StudioArtist } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession } from "@/hooks/use-backstage-session";
import { useAdminError } from "@/hooks/use-admin-error";
import { AsyncContent, EmptyState } from "@/components/states/async-states";
import { btn, labelCls } from "@/components/admin/admin-ui";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";

/** Line up: headliner (events.artist_id) + artis lain milik EO yang sama, urutan bisa diatur (keputusan §11 B). */
export default function EventLineupPage() {
  const t = useTranslations("Backstage.content");
  const backstageError = useAdminError();
  const { ready, isAdmin } = useBackstageSession();
  const { event, reload } = useWorkspaceEvent();
  const path = isAdmin ? `/backstage/artists?organizer_id=${event.organizer_id}` : "/backstage/artists";
  const artists = useApiResource(ready ? path : null, () => bsGet<StudioArtist[]>(path));
  const [ids, setIds] = useState<number[]>(() => event.lineup.map((a) => a.id).filter((id) => id !== event.artist_id));
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(ids) !== JSON.stringify(event.lineup.map((a) => a.id).filter((id) => id !== event.artist_id));

  const move = (i: number, dir: -1 | 1) =>
    setIds((list) => {
      const next = [...list];
      [next[i], next[i + dir]] = [next[i + dir], next[i]];
      return next;
    });

  async function save() {
    setSaving(true);
    try {
      await bsPut(`/backstage/events/${event.id}/lineup`, { artist_ids: ids });
      toast.success(t("lineupSaved"));
      reload();
    } catch (err) {
      toast.error(backstageError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("lineupTitle")}</h2>
        <p className="text-sm text-muted-foreground">{t("lineupHint")}</p>
      </div>
      <AsyncContent
        resource={artists}
        empty={
          <EmptyState
            title={t("lineupNoArtists")}
            action={
              <Link href="/backstage/artists" className={btn.primary}>
                {t("lineupAddArtist")}
              </Link>
            }
          />
        }
      >
        {(list) => {
          const byId = new Map(list.map((a) => [a.id, a]));
          const headliner = byId.get(event.artist_id);
          const available = list.filter((a) => a.id !== event.artist_id && !ids.includes(a.id));
          return (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-border bg-background p-4">
                <p className={labelCls}>{t("lineupOrder")}</p>
                <ol className="space-y-2">
                  <li className="flex items-center gap-3 rounded-lg bg-surface px-3 py-2">
                    <Crown className="h-4 w-4 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1 truncate font-semibold text-foreground">{headliner?.name ?? event.artist_name}</span>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{t("headliner")}</span>
                  </li>
                  {ids.map((id, i) => (
                    <li key={id} className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5">
                      <span className="w-5 font-mono text-xs text-muted-foreground">{i + 2}</span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{byId.get(id)?.name ?? `#${id}`}</span>
                      <button type="button" className={btn.ghost} disabled={i === 0} onClick={() => move(i, -1)} aria-label={t("moveUp", { n: i + 2 })}>
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        className={btn.ghost}
                        disabled={i === ids.length - 1}
                        onClick={() => move(i, 1)}
                        aria-label={t("moveDown", { n: i + 2 })}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        className={cn(btn.ghost, "hover:text-destructive")}
                        onClick={() => setIds((l) => l.filter((x) => x !== id))}
                        aria-label={t("lineupRemove", { name: byId.get(id)?.name ?? "" })}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ol>
                <div className="flex items-center justify-end gap-3 pt-2">
                  {dirty && <span className="font-mono text-[11px] uppercase tracking-widest text-warning">{t("unsaved")}</span>}
                  <button type="button" className={btn.primary} disabled={!dirty || saving} onClick={save}>
                    {saving ? t("saving") : t("save")}
                  </button>
                </div>
              </div>
              <div className="space-y-2 rounded-xl border border-border bg-background p-4">
                <p className={labelCls}>{t("lineupAvailable")}</p>
                {available.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t("lineupAllAdded")}</p>
                ) : (
                  <ul className="space-y-1">
                    {available.map((a) => (
                      <li key={a.id}>
                        <button
                          type="button"
                          onClick={() => setIds((l) => [...l, a.id])}
                          disabled={ids.length >= 30}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface"
                        >
                          <Plus className="h-4 w-4 text-primary" />
                          <span className="min-w-0 flex-1 truncate text-foreground">{a.name}</span>
                          {a.genre && <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{a.genre}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        }}
      </AsyncContent>
    </section>
  );
}
