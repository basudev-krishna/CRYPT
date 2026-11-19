"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import clsx from "clsx";
import { apiPost } from "@/lib/api-client";
import { Button, Notice, Textarea } from "@/components/ui/primitives";

/**
 * Editing on the admin network graph. Pick (or drag) a member, then choose a
 * target: Left / Right under any card places them there (with their whole
 * team; a taken spot's member moves down under them), "Make referrer" sets
 * who referred them. Every change needs a reason and goes through the same
 * audited, loop-checked endpoints as the member page forms.
 */
type Member = { userId: string; memberCode: string };
type Action =
  | { kind: "place"; parent: Member; side: "left" | "right" }
  | { kind: "sponsor"; sponsor: Member };

interface Editor {
  picked: Member | null;
  pick: (m: Member | null) => void;
  choose: (a: Action) => void;
}

const Ctx = createContext<Editor | null>(null);

export function NetworkEditor({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Member | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const reset = () => {
    setPicked(null);
    setAction(null);
    setReason("");
  };

  async function confirm() {
    if (!picked || !action) return;
    setBusy(true);
    setMsg(null);
    const r =
      action.kind === "place"
        ? await apiPost(`/api/admin/users/${picked.userId}/placement`, {
            parentMemberCode: action.parent.memberCode,
            side: action.side,
            reason,
          })
        : await apiPost(`/api/admin/users/${picked.userId}/sponsor`, {
            sponsorMemberCode: action.sponsor.memberCode,
            reason,
          });
    setBusy(false);
    if (r.ok) {
      setMsg({
        ok: true,
        text:
          action.kind === "place"
            ? `${picked.memberCode} moved to the ${action.side} of ${action.parent.memberCode}.`
            : `${action.sponsor.memberCode} is now ${picked.memberCode}'s referrer.`,
      });
      reset();
      router.refresh();
    } else {
      setMsg({ ok: false, text: r.error ?? "Failed" });
    }
  }

  const describe = (a: Action) =>
    a.kind === "place"
      ? `Place ${picked?.memberCode} (with their team) on the ${a.side} of ${a.parent.memberCode}`
      : `Make ${a.sponsor.memberCode} the referrer of ${picked?.memberCode}`;

  return (
    <Ctx.Provider
      value={{
        picked,
        pick: (m) => {
          setPicked(m);
          setAction(null);
          setMsg(null);
        },
        choose: setAction,
      }}
    >
      <div className="mb-3 space-y-2">
        {picked ? (
          <div className="sticky top-2 z-20 rounded-xl border border-accent/40 bg-surface-2 p-3 shadow-lg">
            {action ? (
              <div className="space-y-2">
                <p className="text-sm font-medium">{describe(action)}</p>
                {action.kind === "place" ? (
                  <p className="text-xs text-fg-muted">
                    If that spot is taken, the member there moves down (with
                    their team) under {picked.memberCode}.
                  </p>
                ) : null}
                <label htmlFor="net-reason" className="sr-only">
                  Reason
                </label>
                <Textarea
                  id="net-reason"
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason (at least 10 characters, kept in the audit log)"
                />
                <div className="flex gap-2">
                  <Button
                    className="h-8 px-3 text-xs"
                    disabled={busy || reason.trim().length < 10}
                    onClick={confirm}
                  >
                    {busy ? "…" : "Confirm"}
                  </Button>
                  <Button
                    className="h-8 px-3 text-xs"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => setAction(null)}
                  >
                    Choose another spot
                  </Button>
                  <Button
                    className="h-8 px-3 text-xs"
                    variant="ghost"
                    disabled={busy}
                    onClick={reset}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm">
                  Moving{" "}
                  <span className="font-mono font-semibold">
                    {picked.memberCode}
                  </span>
                  : click <b>Left</b> or <b>Right</b> on any member (or drop on
                  it), or <b>Make referrer</b>.
                </p>
                <Button
                  className="h-8 px-3 text-xs"
                  variant="ghost"
                  onClick={reset}
                >
                  Cancel
                </Button>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-fg-muted">
            To edit: click <b>Move</b> on a member (or drag their card), then
            click Left / Right on the member they should go under, or Make
            referrer.
          </p>
        )}
        {msg ? (
          <Notice tone={msg.ok ? "success" : "danger"}>{msg.text}</Notice>
        ) : null}
      </div>
      {children}
    </Ctx.Provider>
  );
}

/** Wraps a member card: draggable, with Move / target buttons when editing is on. */
export function EditableCard({
  member,
  isAdmin,
  children,
}: {
  member: Member;
  isAdmin: boolean;
  children: ReactNode;
}) {
  const ed = useContext(Ctx);
  const [over, setOver] = useState(false);
  if (!ed) return <>{children}</>;
  const self = ed.picked?.userId === member.userId;
  const target = ed.picked && !self;
  const place = (side: "left" | "right") =>
    ed.choose({ kind: "place", parent: member, side });
  return (
    <div
      draggable={!isAdmin}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", member.memberCode);
        ed.pick(member);
      }}
      onDragOver={(e) => {
        if (target) {
          e.preventDefault();
          setOver(true);
        }
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!target) return;
        // Drop on the left or right half of the card to choose the side.
        const box = e.currentTarget.getBoundingClientRect();
        place(e.clientX < box.left + box.width / 2 ? "left" : "right");
      }}
      className={clsx(
        "rounded-xl",
        self && "ring-2 ring-accent",
        over && "ring-2 ring-gain",
      )}
    >
      {children}
      <div className="mt-1 flex justify-center gap-1 text-[11px]">
        {target ? (
          <>
            <button
              type="button"
              className="rounded-full border border-line px-2 py-0.5 hover:border-accent hover:text-accent"
              onClick={(e) => {
                e.preventDefault();
                place("left");
              }}
            >
              ← Left
            </button>
            <button
              type="button"
              className="rounded-full border border-line px-2 py-0.5 hover:border-accent hover:text-accent"
              onClick={(e) => {
                e.preventDefault();
                place("right");
              }}
            >
              Right →
            </button>
            <button
              type="button"
              className="rounded-full border border-line px-2 py-0.5 hover:border-accent hover:text-accent"
              onClick={(e) => {
                e.preventDefault();
                ed.choose({ kind: "sponsor", sponsor: member });
              }}
            >
              Make referrer
            </button>
          </>
        ) : !ed.picked && !isAdmin ? (
          <button
            type="button"
            className="rounded-full border border-line px-2 py-0.5 text-fg-muted hover:border-accent hover:text-accent"
            onClick={(e) => {
              e.preventDefault();
              ed.pick(member);
            }}
          >
            Move
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** An empty side under a member: click (or drop) to place the picked member there. */
export function FreeSpot({
  parent,
  side,
}: {
  parent: Member;
  side: "left" | "right";
}) {
  const ed = useContext(Ctx);
  const active = Boolean(ed?.picked && ed.picked.userId !== parent.userId);
  const choose = () => ed?.choose({ kind: "place", parent, side });
  return (
    <button
      type="button"
      disabled={!active}
      onClick={choose}
      onDragOver={(e) => active && e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (active) choose();
      }}
      className={clsx(
        "org-card w-28 rounded-xl border border-dashed px-3 py-2 text-center text-[11px]",
        active
          ? "border-accent text-accent hover:bg-accent/10"
          : "border-line text-fg-subtle",
      )}
    >
      {active ? `Place ${side} here` : `${side} free`}
    </button>
  );
}
