import { useEffect, useRef, useState } from "react";
import { IChevR, IClose, ILink } from "../icons";
import { pluginCommand, pluginError } from "./client";
import { useHost } from "./HostContext";
import { registerBackHandler } from "../back";

type Mode = "system" | "custom" | "off";
type Config = { mode: Mode; url: string };
type Probe = { ok: boolean; ms: number; status?: number; error?: string };
const labels: Record<Mode, string> = { system: "Theo hệ thống", custom: "Tùy chỉnh", off: "Trực tiếp" };

export default function ProxySettings() {
  const [saved, setSaved] = useState<Config | null>(null), [open, setOpen] = useState(false);
  useEffect(() => { let live = true; void pluginCommand<Config>("proxy.get").then(v => { if(live)setSaved(v); }).catch(()=>{}); return()=>{live=false;}; }, []);
  return <><button className="hg-proxy-setting" onClick={()=>setOpen(true)} aria-haspopup="dialog"><span className="hg-proxy-icon"><ILink size={17}/></span><span><b>Proxy mạng</b><small>{saved ? labels[saved.mode] : "Cấu hình proxy cho ứng dụng"}</small></span><IChevR size={16}/></button>
    {open&&<ProxyDialog onClose={()=>setOpen(false)} onSaved={v=>{setSaved(v);setOpen(false);}}/>}</>;
}

function ProxyDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (v: Config) => void }) {
  const { sources } = useHost(), ref = useRef<HTMLDialogElement>(null), pending = useRef(false);
  const [mode, setMode] = useState<Mode>("system"), [url, setUrl] = useState("");
  const [ready, setReady] = useState(false), [busy, setBusy] = useState(""), [error, setError] = useState("");
  const [probe, setProbe] = useState<Probe | null>(null), [visible, setVisible] = useState(false);
  const targets = sources.filter(p=>p.endpoint?.url);
  const [target, setTarget] = useState(targets[0]?.endpoint?.url || "");
  const close = () => { if(!pending.current)onClose(); };
  const load = async () => { try { const v = await pluginCommand<Config>("proxy.get");setMode(v.mode);setUrl(v.url);setReady(true);setError(""); } catch(e){setError(pluginError(e));} };
  useEffect(() => { ref.current!.showModal(); void load(); const un = registerBackHandler(()=>{close();return true;}); return()=>{un();}; }, []);
  const run = async (action: "test" | "save") => {
    if(pending.current)return;pending.current=true;setBusy(action);setError("");setProbe(null);
    try {
      if(action==="test") setProbe(await pluginCommand<Probe>("proxy.test",{mode,url:mode==="custom"?url:"",target}));
      else { const v=await pluginCommand<Config>("proxy.set",{mode,url:mode==="custom"?url:""});onSaved(v); }
    } catch(e){setError(pluginError(e));} finally {pending.current=false;setBusy("");}
  };
  const disabled = !ready || !!busy;
  return <dialog className="hg-proxy-dialog" ref={ref} aria-labelledby="proxy-title" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget)close();}}>
    <header><h2 id="proxy-title"><ILink size={20}/>Proxy mạng</h2><button aria-label="Đóng cài đặt proxy" disabled={!!busy} onClick={close}><IClose size={20}/></button></header>
    <p>Chỉ áp dụng cho yêu cầu plugin, hình ảnh và video của JGhub X. Kiểm tra xong bấm Lưu để áp dụng.</p>
    <div className="hg-proxy-modes" aria-label="Chế độ proxy">{(["system","custom","off"] as const).map(m=><button key={m} disabled={disabled} aria-pressed={mode===m} onClick={()=>{setMode(m);setProbe(null);setError("");}}>{labels[m]}</button>)}</div>
    {mode==="custom" ? <><label>Địa chỉ proxy<input aria-label="Địa chỉ proxy" type={visible?"text":"password"} autoComplete="off" spellCheck={false} placeholder="http://127.0.0.1:7890" value={url} disabled={disabled} onChange={e=>{setUrl(e.target.value);setProbe(null);}}/></label><button className="hg-proxy-reveal" onClick={()=>setVisible(v=>!v)}>{visible?"Ẩn":"Hiện"}</button><p>Hỗ trợ HTTP, HTTPS, SOCKS. Trên điện thoại, 127.0.0.1 là chính máy đó; dùng proxy máy tính hãy nhập IP LAN.</p></> : <p>{mode==="system"?"Dùng proxy hệ thống và biến môi trường. VPN/TUN do hệ điều hành quản lý.":"Không dùng proxy ứng dụng; VPN/TUN hệ thống vẫn hoạt động bình thường."} Địa chỉ tùy chỉnh đã lưu vẫn được giữ lại.</p>}
    <label>URL kiểm tra<input aria-label="URL kiểm tra" list="proxy-test-targets" type="url" placeholder="https://example.com" value={target} disabled={disabled} onChange={e=>{setTarget(e.target.value);setProbe(null);}}/></label>
    <datalist id="proxy-test-targets">{targets.map(p=><option key={p.meta.id} value={p.endpoint!.url}>{p.meta.name}</option>)}</datalist>
    <p>Chỉ kiểm tra kết nối HTTP tới URL đã nhập, không thay đổi proxy đã lưu.</p>
    {error&&<p role="alert" className="hg-proxy-error">{error}{!ready&&<button onClick={()=>void load()}>Tải lại</button>}</p>}
    <p role="status">{busy==="test"?"Đang kiểm tra…":probe?`${probe.ok?"Kết nối tốt":probe.error||"Kết nối thất bại"} · ${probe.ms} ms`:"Sau khi lưu, các yêu cầu mới sẽ dùng chế độ đã chọn."}</p>
    <footer><button disabled={disabled||!target.trim()} onClick={()=>void run("test")}>Kiểm tra</button><button className="hg-watch-action" disabled={disabled} onClick={()=>void run("save")}>{busy==="save"?"Đang lưu…":"Lưu proxy"}</button></footer>
  </dialog>;
}
