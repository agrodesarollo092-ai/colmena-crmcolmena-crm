"use client";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { moveCreator } from "@/app/actions/crm";

type Stage = { key: string; label: string; color: string };
export type KCard = {
  id: string;
  name: string;
  city: string;
  whatsapp: string;
  productName: string | null;
  dueDate: string | null;
  stage: string;
  late: boolean;
  soon: boolean;
  scripts: number;
  contractSigned: boolean;
};

function initials(n: string) {
  return n.split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase() ?? "").join("");
}
const palette = ["#f59e0b", "#10b981", "#3b82f6", "#ec4899", "#8b5cf6", "#ef4444", "#14b8a6"];
function colorFor(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return palette[h % palette.length];
}

export default function Kanban({ stages, cards }: { stages: Stage[]; cards: KCard[] }) {
  const [optimistic, setOptimistic] = useOptimistic(cards, (state: KCard[], m: { id: string; stage: string }) =>
    state.map((c) => (c.id === m.id ? { ...c, stage: m.stage } : c))
  );
  const [over, setOver] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [, start] = useTransition();

  const move = (id: string, stage: string) => {
    start(async () => {
      setOptimistic({ id, stage });
      await moveCreator(id, stage);
    });
  };

  return (
    <div className="kanban">
      {stages.map((s) => {
        const list = optimistic.filter((c) => c.stage === s.key);
        return (
          <div
            key={s.key}
            className={"col" + (over === s.key ? " over" : "")}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(s.key);
            }}
            onDragLeave={() => setOver((o) => (o === s.key ? null : o))}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData("text/plain");
              setOver(null);
              setDragId(null);
              if (id) move(id, s.key);
            }}
          >
            <div className="col-h">
              <span className="row" style={{ gap: 6 }}>
                <span style={{ width: 9, height: 9, borderRadius: 99, background: s.color, display: "inline-block" }} />
                {s.label}
              </span>
              <span className="n">{list.length}</span>
            </div>
            {list.map((c) => (
              <div
                key={c.id}
                className={"kcard" + (c.late ? " late" : c.soon ? " soon" : "") + (dragId === c.id ? " dragging" : "")}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", c.id);
                  setDragId(c.id);
                }}
                onDragEnd={() => setDragId(null)}
              >
                <Link href={`/crm/${c.id}`} className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                  <span className="avatar" style={{ background: colorFor(c.name) }}>{initials(c.name)}</span>
                  <span style={{ minWidth: 0 }}>
                    <div className="bold" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</div>
                    <div className="tiny muted">{[c.city, c.productName].filter(Boolean).join(" · ") || "Sin producto asignado"}</div>
                  </span>
                </Link>
                <div className="row" style={{ gap: 5 }}>
                  {c.late && <span className="badge red">Atrasada</span>}
                  {!c.late && c.soon && <span className="badge amber">Entrega pronto</span>}
                  {c.dueDate && <span className="badge">Entrega {c.dueDate.slice(5).split("-").reverse().join("/")}</span>}
                  {c.scripts > 0 && <span className="badge blue">{c.scripts} guion{c.scripts > 1 ? "es" : ""}</span>}
                  {c.contractSigned && <span className="badge green">Contrato</span>}
                </div>
                <select
                  aria-label="Mover a etapa"
                  value={c.stage}
                  onChange={(e) => move(c.id, e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                >
                  {stages.map((x) => (
                    <option key={x.key} value={x.key}>
                      Mover a: {x.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            {!list.length && <div className="tiny muted" style={{ textAlign: "center", padding: "18px 4px" }}>Arrastra aquí</div>}
          </div>
        );
      })}
    </div>
  );
}
