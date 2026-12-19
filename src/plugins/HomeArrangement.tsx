import { useRef, type ReactNode } from "react";
import { useHost } from "./HostContext";
import type { InstalledPlugin } from "./client";

import { movedBefore } from "./pluginOrder";
export { movedBefore };
export function ReorderList({ ids, label, name, render, change }: {
  ids: string[]; label: string; name: (id: string) => string; render?: (id: string) => ReactNode; change: (ids: string[]) => void;
}) {
  const dragged = useRef<string | null>(null);
  const move = (id: string, step: number) => {
    const n = ids.indexOf(id), target = n + step;
    if (target < 0 || target >= ids.length) return;
    const result = [...ids]; [result[n], result[target]] = [result[target], result[n]]; change(result);
  };
  return <div role="list" aria-label={label} className="hpp-reorder-list">{ids.map((id, i) => <div role="listitem" key={id} aria-label={name(id)}
    onDragOver={e => { if (dragged.current) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; } }}
    onDrop={e => { e.preventDefault(); if (dragged.current) change(movedBefore(ids, dragged.current, id)); dragged.current = null; }}>
    <span draggable className="hpp-drag-handle" aria-label={`Kéo ${name(id)}`} title="Kéo để sắp xếp hoặc dùng nút Lên/Xuống"
      onDragStart={e => { dragged.current = id; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); }} onDragEnd={() => { dragged.current = null; }}>⠿</span>
    <div className="hpp-reorder-label">{render ? render(id) : name(id)}</div>
    <button aria-label={`Chuyển lên ${name(id)}`} disabled={i === 0} onClick={() => move(id, -1)}>Lên</button><button aria-label={`Chuyển xuống ${name(id)}`} disabled={i === ids.length - 1} onClick={() => move(id, 1)}>Xuống</button>
  </div>)}</div>;
}
export default function HomeArrangement({ sources }: { sources: InstalledPlugin[] }) {
  const { prefs, setPrefs } = useHost();
  return <section className="hpp-arrange"><h3>Thứ tự nguồn & mục</h3><ReorderList label="Thứ tự nguồn trang chủ" ids={sources.map(p => p.meta.id)} name={id => sources.find(p => p.meta.id === id)!.meta.name}
    render={id => <label className="hpp-check"><input type="checkbox" checked={!prefs.hiddenHomeIds.includes(id)} onChange={e => setPrefs({ hiddenHomeIds: e.target.checked ? prefs.hiddenHomeIds.filter(v => v !== id) : [...prefs.hiddenHomeIds, id] })}/>{sources.find(p => p.meta.id === id)!.meta.name}</label>}
    change={ids => setPrefs({ order: [...ids, ...prefs.order.filter(id => !ids.includes(id))], ...(prefs.homeMode === "multiple" ? { homeIds: ids.filter(id => prefs.homeIds.includes(id)) } : {}) })}/>
    <p className="hpp-muted">Kéo tay nắm hoặc dùng nút để sắp xếp. Thứ tự này cũng áp dụng cho Danh mục; tắt nguồn trang chủ không tắt plugin.</p>
  </section>;
}
