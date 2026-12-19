import { invoke } from "@tauri-apps/api/core";
import { useEffect, useRef, useState } from "react";
import { pluginCommand, pluginError, type InstalledPlugin } from "./client";
import type { PluginFailure } from "./protocol";
import { usePluginRequests } from "./usePluginRequests";
import { useHost } from "./HostContext";
import { platform } from "../environment";
import { compareVersions } from "../appUpdates";

interface ImportItem {
  key: string; id: string; name: string; description: string; version: string; source: string;
  installedVersion?: string; error?: PluginFailure;
}
interface Preview { token: string; name: string; description: string; items: ImportItem[]; updatesOnly: boolean; subscriptions: { location: string; name: string; description: string }[] }
interface Outcome { key: string; id: string; plugin?: InstalledPlugin; error?: PluginFailure }
interface UpdateStatus { id: string; status: "current" | "available" | "failed" | "noSource"; error?: PluginFailure }
const newer = (next: string, current?: string) => {
  if (!current) return true;
  try { return compareVersions(next, current) > 0; }
  catch {
    const a = next.split(".").map(Number), b = current.split(".").map(Number);
    for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
    return false;
  }
};

export default function PluginDistribution({ plugins, reload }: { plugins: InstalledPlugin[]; reload: () => Promise<void> }) {
  const request = usePluginRequests();
  const host = useHost();
  const [location, setLocation] = useState(""), [code, setCode] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null), [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [downgrade, setDowngrade] = useState(false), [installOnly, setInstallOnly] = useState(false);
  const [report, setReport] = useState<Outcome[]>([]), [updates, setUpdates] = useState<UpdateStatus[]>([]);
  const [directoryFiles, setDirectoryFiles] = useState<{ name: string; location: string }[]>([]);
  const token = useRef<string | null>(null);
  useEffect(() => () => { if (token.current) void pluginCommand("distribution.discard", { token: token.current }).catch(() => {}); }, []);
  const replacePreview = (next: Preview | null, changedOnly = false) => {
    if (token.current && token.current !== next?.token) void pluginCommand("distribution.discard", { token: token.current }).catch(() => {});
    token.current = next?.token || null; setPreview(next); setSelected(next?.items.filter(i => !i.error && (!changedOnly || newer(i.version, i.installedVersion))).map(i => i.key) || []);
  };
  const run = async (work: () => Promise<void>) => {
    setBusy(true); setError("");
    try { await work(); } catch (e) { setError(pluginError(e)); }
    finally { setBusy(false); }
  };
  const readLocations = async (locations: string[]) => {
    if (!locations.length) return;
    setReport([]); setUpdates([]);
    replacePreview(await request<Preview>("distribution.preview", { locations }));
  };
  const apply = () => run(async () => {
    if (!preview) return;
    const result = await request<{ items: Outcome[] }>("distribution.apply", { token: preview.token, selected, allowDowngrade: downgrade, installOnly });
    token.current = null; setPreview(null); setReport(result.items); setUpdates([]); await reload();
  });
  return <div className="plugin-distribution-grid">
    <section className="hpp-subscriptions" aria-label="Đăng ký plugin"><div className="hpp-section-title"><h2>Đăng ký plugin</h2><span>{host.updates.subscriptions.length} danh sách</span></div>
      {host.updates.subscriptions.length ? host.updates.subscriptions.map(subscription => <div className="hpp-subscription" key={subscription.id}><div><strong>{subscription.name}</strong><small>{subscription.location}</small>{subscription.description && <p>{subscription.description}</p>}</div>
        <button disabled={busy} onClick={() => void run(async () => { setUpdates([]); setReport([]); replacePreview(await request<Preview>("subscriptions.refresh", { id: subscription.id }), true); })}>Làm mới · {subscription.name}</button>
        <button disabled={busy} onClick={() => void run(async () => { await request("subscriptions.remove", { id: subscription.id }); await host.refreshUpdates(); })}>Hủy đăng ký · {subscription.name}</button></div>) : <p className="hpp-muted">Sau khi đọc danh sách plugin từ xa, bạn có thể lưu thành nguồn đăng ký để cập nhật nhanh.</p>}
    </section>
    {host.updates.items.length>0&&<section className="hpp-update-queue" aria-label="Hàng đợi cập nhật"><h2>Cập nhật plugin</h2>{host.updates.items.map(item => <div className="hpp-subscription" key={item.id}><div><strong>{item.name} · v{item.version}</strong><small>{item.error?.message || ({available:"Có bản mới",deferred:"Chờ phát xong sẽ cài",installed:"Đã cập nhật",current:"Đã là bản mới nhất",failed:"Cập nhật lỗi, hãy kiểm tra lại hoặc khôi phục"})[item.status]}</small></div>
      {["available","deferred"].includes(item.status)&&<button disabled={busy} onClick={() => void run(async () => { await request("updates.install", { ids: [item.id] }); await host.refreshUpdates(); await reload(); })}>Cài cập nhật · {item.name}</button>}
      <button disabled={busy} onClick={() => void run(async () => { await request("updates.dismiss", { id: item.id }); await host.refreshUpdates(); })}>Bỏ qua · {item.name}</button>
    </div>)}</section>}
    <section className="hpp-import"><div><h2>Nhập plugin hoặc danh sách từ URL</h2></div>
      <form className="hpp-distribution-location" onSubmit={e => { e.preventDefault(); void run(() => readLocations([location.trim()])); }}>
        <input aria-label="Địa chỉ plugin hoặc danh sách" placeholder="URL HTTPS hoặc đường dẫn manifest.json" value={location} onChange={e => setLocation(e.target.value)} />
        <button disabled={busy || !location.trim()}>Đọc danh sách / plugin</button>
      </form>
      <div className="hpp-distribution-buttons"><label className="hpp-check"><input type="checkbox" checked={downgrade} disabled={busy} onChange={e => setDowngrade(e.target.checked)} />Cho phép cài phiên bản thấp hơn</label>
        <label className="hpp-check"><input type="checkbox" checked={installOnly} disabled={busy} onChange={e => setInstallOnly(e.target.checked)} />Chỉ cài đặt, chưa bật</label></div>
      {busy && <button onClick={() => request.cancelAll()}>Hủy thao tác</button>}
    </section>
    <section className="plugin-local-import"><h2>Tệp cục bộ & gỡ lỗi</h2>      <div className="hpp-distribution-buttons">
        <button className="primary" disabled={busy} onClick={() => void run(async () => readLocations(await invoke<string[]>("pick_plugin_files")))}>Chọn tệp plugin</button>
        {platform === "android" && <button disabled={busy} onClick={() => void run(async () => setDirectoryFiles(await invoke<{ name: string; location: string }[]>("pick_plugin_directory")))}>Chọn thư mục danh sách</button>}
        <button disabled={busy || !plugins.length} onClick={() => void run(async () => {
          setReport([]); const result = await request<{ preview: Preview; statuses: UpdateStatus[] }>("updates.check", { ids: plugins.map(p => p.meta.id) });
          replacePreview(result.preview.items.length ? result.preview : null); if (!result.preview.items.length) void pluginCommand("distribution.discard", { token: result.preview.token });
          setUpdates(result.statuses);
        })}>Kiểm tra cập nhật</button>
      </div>
      {directoryFiles.length > 0 && <div className="hpp-distribution-buttons" aria-label="Danh sách plugin trong thư mục">{directoryFiles.map(file => <button key={file.location} disabled={busy} onClick={() => void run(async () => { await readLocations([file.location]); setDirectoryFiles([]); })}>{file.name}</button>)}<button disabled={busy} onClick={() => setDirectoryFiles([])}>Đóng thư mục</button></div>}
      <details><summary>Dán mã để nhập</summary><textarea aria-label="Mã plugin" placeholder="export const meta = …" spellCheck={false} value={code} onChange={e => setCode(e.target.value)} />
        <button disabled={busy || !code.trim()} onClick={() => void run(async () => {
          const plugin = await request<InstalledPlugin>("import", { code, allowDowngrade: downgrade, installOnly });
          replacePreview(null); setReport([{ key: plugin.meta.id, id: plugin.meta.id, plugin }]); await reload();
        })}>Nhập mã</button>
      </details>
</section>
    {error && <div className="hpp-error" role="alert">{error}</div>}
    {preview && <section className="hpp-distribution-preview" aria-label="Xem trước khi nhập"><div className="hpp-section-title"><h2>{preview.name}</h2><span>{preview.items.length} mục</span></div><p className="hpp-muted">{preview.description}</p>
      {preview.subscriptions?.map(subscription => <button key={subscription.location} disabled={busy || host.updates.subscriptions.some(s => s.location === subscription.location)} onClick={() => void run(async () => { await request("subscriptions.save", { token: preview.token, location: subscription.location }); await host.refreshUpdates(); })}>{host.updates.subscriptions.some(s => s.location === subscription.location) ? "Đã lưu đăng ký" : `Lưu đăng ký · ${subscription.name}`}</button>)}
      <label className="hpp-check"><input type="checkbox" disabled={busy} checked={preview.items.some(i => !i.error) && preview.items.filter(i => !i.error).every(i => selected.includes(i.key))} onChange={e => setSelected(e.target.checked ? preview.items.filter(i => !i.error).map(i => i.key) : [])} />Chọn tất cả mục hợp lệ</label>
      <div className="hpp-distribution-items">{preview.items.map(item => <label key={item.key} className="hpp-distribution-item">
        <input type="checkbox" aria-label={`Chọn ${item.name}`} checked={selected.includes(item.key)} disabled={busy || !!item.error} onChange={e => setSelected(old => e.target.checked ? [...old, item.key] : old.filter(k => k !== item.key))} />
        <span><strong>{item.name}</strong><small>{item.id} {item.version && `· v${item.version}`}{item.installedVersion && ` · Đã cài v${item.installedVersion}`}</small>{item.description && <small>{item.description}</small>}<small>{item.source}</small>{item.error && <small className="hpp-danger">{item.error.message}</small>}</span>
      </label>)}</div>
      <div className="hpp-distribution-buttons"><button className="primary" disabled={busy || !selected.length} onClick={() => void apply()}>{preview.updatesOnly ? "Cài bản cập nhật đã chọn" : "Nhập plugin đã chọn"}（{selected.length}）</button><button disabled={busy} onClick={() => replacePreview(null)}>Đóng xem trước</button></div>
    </section>}
    {!!report.length && <section className="hpp-distribution-results" aria-label="Kết quả nhập"><h3>Kết quả nhập</h3>{report.map(item => <p key={item.key} className={item.error || item.plugin?.error ? "hpp-danger" : "hpp-muted"}>
      {item.plugin?.meta.name || item.id || "Tệp"} · {item.error ? item.error.message : item.plugin?.error ? `Đã cài, lỗi khởi tạo: ${item.plugin.error.message}` : item.plugin?.enabled ? "Đã cài và bật" : "Đã cài, chưa bật"}
    </p>)}</section>}
    {!!updates.length && <section className="hpp-distribution-results" aria-label="Kết quả kiểm tra"><h3>Kiểm tra cập nhật</h3>{updates.map((item, i) => <p className={item.status === "failed" ? "hpp-danger" : "hpp-muted"} key={item.id + i}>
      {plugins.find(p => p.meta.id === item.id)?.meta.name || item.id} · {item.error?.message || (item.status === "available" ? "Có bản mới, có thể cài ở phía trên" : item.status === "noSource" ? "Không có địa chỉ cập nhật" : "Đã là phiên bản mới nhất")}
    </p>)}</section>}
  </div>;
}
