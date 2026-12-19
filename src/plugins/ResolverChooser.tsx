import { useState } from "react";
import { pluginCommand, pluginError, type ResolverRoute } from "./client";

/** Only the host-derived hostname is shown and saved; playback page URLs stay in the host. */
export default function ResolverChooser({ route, busy, select }: {
  route: ResolverRoute; busy: boolean; select: (id: string, host: string) => Promise<ResolverRoute | undefined>;
}) {
  const [remember, setRemember] = useState(false), [saving, setSaving] = useState(false), [message, setMessage] = useState("");
  if (route.forced) return null;
  const choose = async (id: string) => {
    setSaving(true); setMessage("");
    try {
      const result = await select(id, route.host);
      if (remember && result?.host === route.host && result.selectedId === id && !result.forced) {
        await pluginCommand("resolver.preferences.set", { host: result.host, pluginId: id });
        setMessage("Đã lưu trình phân giải cho trang này");
      }
    } catch (error) { setMessage(`Không thể lưu tùy chọn phân giải: ${pluginError(error)}`); }
    finally { setSaving(false); }
  };
  return <section className="hpp-resolver-choice" aria-label="Chọn trình phân giải"><h3>Phân giải · {route.host}</h3>
    {route.resolvers.length ? <><label className="hpp-check"><input type="checkbox" checked={remember} disabled={busy || saving} onChange={e => setRemember(e.target.checked)}/>Ghi nhớ cho trang này</label>
      <div className="hpp-source-tabs">{route.resolvers.map(resolver => <button key={resolver.id} disabled={busy || saving} className={resolver.id === route.selectedId ? "selected" : ""} onClick={() => void choose(resolver.id)}>Dùng trình phân giải · {resolver.name}</button>)}</div></>
      : <p className="hpp-muted">Nguồn này cần cài thêm trình phân giải tại Trung tâm plugin.</p>}
    {message && <p role="status">{message}</p>}
  </section>;
}
