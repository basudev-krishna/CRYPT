import Link from "next/link";
import type { NetworkNode } from "@/server/referrals/network";
import { Badge } from "@/components/ui/primitives";
import { Money } from "@/components/ui/money";
import { EditableCard, FreeSpot } from "./network-editor";

const FIXED = 18;

function Card({ node }: { node: NetworkNode }) {
  return (
    <EditableCard
      member={{ userId: node.userId, memberCode: node.memberCode }}
      isAdmin={node.isAdmin}
    >
      <div className="org-card w-48 rounded-xl border border-line bg-surface-2 px-3 py-2 text-left shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <Link
            href={`/admin/users/${node.userId}`}
            className="font-mono text-xs font-semibold text-accent hover:underline"
          >
            {node.memberCode}
          </Link>
          {node.isAdmin ? (
            <Badge tone="info">Admin</Badge>
          ) : node.side ? (
            <span className="text-[10px] uppercase tracking-wide text-fg-subtle">
              {node.side}
            </span>
          ) : (
            <Badge tone="warn">Unplaced</Badge>
          )}
        </div>
        <p
          className="truncate text-sm font-medium"
          title={node.name ?? node.username ?? undefined}
        >
          {node.name ?? node.username ?? "—"}
        </p>
        {node.username && node.name ? (
          <p className="truncate text-[11px] text-fg-subtle">
            @{node.username}
          </p>
        ) : null}
        {node.sponsorCode ? (
          <p className="truncate text-[11px] text-fg-subtle">
            Referred by <span className="font-mono">{node.sponsorCode}</span>
          </p>
        ) : null}
        <div className="mt-1 flex items-center justify-between text-[11px] text-fg-muted">
          <span>Total</span>
          <Money
            value={node.totalFixed}
            decimals={FIXED}
            className="font-medium text-fg"
          />
        </div>
        {node.leftCount + node.rightCount > 0 ? (
          <div className="flex items-center justify-between text-[11px] text-fg-muted">
            <span>
              L {node.leftCount} · R {node.rightCount}
            </span>
            <span title="Sum of the whole team's totals below this member">
              Team <Money value={node.teamTotalFixed} decimals={FIXED} />
            </span>
          </div>
        ) : null}
      </div>
    </EditableCard>
  );
}

/**
 * Top-down tree of one member and their team: left side first, then right.
 * Branches below `openDepth` start collapsed; native <details>, so it works
 * without client JavaScript.
 */
function Branch({
  node,
  depth,
  openDepth,
}: {
  node: NetworkNode;
  depth: number;
  openDepth: number;
}) {
  const hasKids = node.left.length + node.right.length > 0;
  if (!hasKids) {
    return (
      <li>
        <Card node={node} />
      </li>
    );
  }
  // Below a member (not an administrator, who holds any number per side), an empty side is shown as a free spot.
  const empty = (side: "left" | "right") =>
    node.isAdmin ? null : (
      <li key={`${side}-empty`}>
        <FreeSpot
          parent={{ userId: node.userId, memberCode: node.memberCode }}
          side={side}
        />
      </li>
    );
  return (
    <li>
      <details open={depth < openDepth}>
        <summary className="list-none">
          <Card node={node} />
          <span className="org-toggle mt-1 block text-center text-[11px] text-fg-subtle" />
        </summary>
        <ul>
          {node.left.length
            ? node.left.map((k) => (
                <Branch
                  key={k.userId}
                  node={k}
                  depth={depth + 1}
                  openDepth={openDepth}
                />
              ))
            : empty("left")}
          {node.right.length
            ? node.right.map((k) => (
                <Branch
                  key={k.userId}
                  node={k}
                  depth={depth + 1}
                  openDepth={openDepth}
                />
              ))
            : empty("right")}
        </ul>
      </details>
    </li>
  );
}

export function NetworkTree({
  roots,
  openDepth = 3,
}: {
  roots: NetworkNode[];
  openDepth?: number;
}) {
  return (
    <div className="org overflow-x-auto pb-4">
      <ul>
        {roots.map((r) => (
          <Branch key={r.userId} node={r} depth={0} openDepth={openDepth} />
        ))}
      </ul>
    </div>
  );
}
