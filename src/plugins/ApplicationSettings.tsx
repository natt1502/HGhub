import ProxySettings from "./ProxySettings";
import { playbackSources, SourcePicker } from "./ImmersiveHome";
import { IBack, IChevR, IGrid, ISettings, IMoon, ISun, IVolMute, IPlayF, IRefresh, ILockF, IHeart, IInfo, IPhone } from "../icons";
import type { ReactNode } from "react";
import { Toggle } from "../components/ui";
import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { checkAppUpdate, type AppRelease } from "../appUpdates";
import { useStore, type Tab } from "../store";
import { APP_VERSION, isMobile } from "../environment";
import { useHost } from "./HostContext";
import { BrowseFrame, Notice } from "./BrowsePages";
import { pluginError } from "./client";
import { usePluginRequests } from "./usePluginRequests";
import type { UpdatePolicy } from "./updateClient";
export default function ApplicationSettings({ onBack }: { onBack: () => void }) {
  const app = useStore(), host = useHost(), [error, setError] = useState("");
  const [picker, setPicker] = useState(false);
  const available = playbackSources(host.sources), selected = available.filter(p => host.prefs.homeIds.includes(p.meta.id));
  const request = usePluginRequests(), [resolverPrefs, setResolverPrefs] = useState<Record<string, string>>({}), [clearing, setClearing] = useState(false);
  useEffect(() => { let live = true; void request<Record<string, string>>("resolver.preferences.get").then(p => { if (live) setResolverPrefs(p); }).catch(e => { if (live) setError(pluginError(e)); }); return () => { live = false; }; }, [request]);
  const clearResolver = async (site?: string) => {
    setClearing(true); setError("");
    try {
      await request(site ? "resolver.preferences.set" : "resolver.preferences.clear", site ? { host: site, pluginId: null } : {});
      setResolverPrefs(await request<Record<string, string>>("resolver.preferences.get"));
    } catch (error) { setError(pluginError(error)); } finally { setClearing(false); }
  };
  const updatePolicy = async (changes: Partial<UpdatePolicy>) => {
    setClearing(true); setError("");
    try { await request("updates.policy.set", { ...host.updates.policy, ...changes }); await host.refreshUpdates(); }
    catch (e) { setError(pluginError(e)); } finally { setClearing(false); }
  };
  return <div className={"absolute inset-0 bg-bg flex flex-col legacy-settings refined-page"+(isMobile?" refined-mobile":"")}>
    <div className="shrink-0 relative overflow-hidden bg-s1" style={{paddingTop:"var(--sat, 0px)"}}>
      <div className="absolute inset-0 pointer-events-none" style={{background:"radial-gradient(90% 120% at 100% 0%, var(--p-pc) 0%, transparent 60%)",opacity:.32}}/>
      <div className="relative px-3 pt-2 pb-4"><button onClick={onBack} aria-label="Quay lại" className="w-10 h-10 rounded-full flex items-center justify-center text-on hover:bg-s3 pressable"><IBack size={20}/></button>
        <div className="px-2 mt-1"><div className="flex items-center gap-2"><span className="w-9 h-9 rounded-(--r-sm) bg-pc text-on-pc flex items-center justify-center"><ISettings size={20}/></span><h1 className="text-[24px] font-bold tracking-wide text-on">Cài đặt</h1></div><p className="text-[11px] text-mut mt-1">Giao diện · Phát video · Plugin · Dữ liệu</p></div>
      </div>
    </div>
    <div className="flex-1 min-h-0 scroll-y px-4 pt-1 pb-10"><div className="refined-settings-grid"><Notice error={error||app.error}/><div className="refined-settings-column">
      <Section title="Giao diện"><Setting icon={app.theme==="dark"?<IMoon size={16}/>:<ISun size={16}/>} title="Giao diện" description="Chuyển đổi giao diện tối và sáng"><select className="settings-select" aria-label="Giao diện" value={app.themePref} onChange={e=>app.setTheme(e.target.value as "dark"|"light"|"system")}><option value="system">Theo hệ thống</option><option value="light">Sáng</option><option value="dark">Tối</option></select></Setting>
        <Setting icon={<IGrid size={16}/>} title="Số thẻ mỗi hàng"><select className="settings-select" aria-label="Số thẻ mỗi hàng" value={app.cardColumns} onChange={e=>app.setCardColumns(Number(e.target.value))}><option value={0}>Tự động</option>{[4,5,6,7,8].map(n=><option value={n} key={n}>{n}</option>)}</select></Setting>
        <Setting icon={<IGrid size={16}/>} title="Trang mở khi khởi động"><select className="settings-select" aria-label="Trang mở khi khởi động" value={app.startPage} onChange={e=>app.setStartPage(e.target.value as Tab)}><option value="home">Trang chủ</option><option value="search">Tìm kiếm</option><option value="category">Danh mục</option><option value="profile">Thư viện</option></select></Setting>
        {isMobile&&<Setting icon={<IPhone size={16}/>} title="Hiện biểu tượng thanh dưới" description="Khi tắt sẽ chỉ hiện chữ"><Toggle label="Hiện biểu tượng thanh dưới" on={app.tabIcons} onChange={app.setTabIcons}/></Setting>}
      </Section>
      <Section title="Phát video">
        <Setting icon={<IPlayF size={16}/>} title="Tự động phát ở trang chủ"><Toggle label="Tự động phát ở trang chủ" on={host.prefs.homeAutoPlay} onChange={homeAutoPlay=>host.setPrefs({homeAutoPlay})}/></Setting>
        <button className="w-full text-left" onClick={()=>setPicker(true)} aria-haspopup="dialog"><Setting icon={<IGrid size={16}/>} title="Nguồn phát trang chủ" description={host.prefs.homeMode==="all"?`Tất cả nguồn · ${available.length}`:host.prefs.homeMode==="single"?selected[0]?.meta.name||"Chưa chọn nguồn":`Đã chọn ${selected.length} nguồn`}><IChevR size={15}/></Setting></button>
        <Setting icon={<IVolMute size={16}/>} title="Tắt tiếng khi khởi động" description="Mặc định tắt tiếng mỗi lần mở ứng dụng"><Toggle label="Tắt tiếng khi khởi động" on={app.muteOnStartup} onChange={app.setMuteOnStartup}/></Setting>
        <Setting icon={<IPlayF size={16}/>} title="Tự phát mục tiếp theo" description="Tự chuyển sang tập hoặc video kế tiếp"><Toggle label="Tự phát mục tiếp theo" on={host.prefs.autoNext} onChange={autoNext=>host.setPrefs({autoNext})}/></Setting>
        <Setting icon={<IRefresh size={16}/>} title="Thử luồng khác khi phát lỗi" description="Tự động chuyển luồng dự phòng của nguồn hiện tại"><Toggle label="Thử luồng khác khi phát lỗi" on={host.prefs.playbackFallback} onChange={playbackFallback=>host.setPrefs({playbackFallback})}/></Setting>
      </Section>
      <Section title="Plugin & nội dung">
        <Setting icon={<IRefresh size={16}/>} title="Tự kiểm tra cập nhật plugin" description="Kiểm tra tự động cách nhau tối thiểu 24 giờ"><Toggle label="Tự kiểm tra cập nhật plugin" on={host.updates.policy.checkOnStartup} disabled={clearing} onChange={checkOnStartup=>void updatePolicy({checkOnStartup})}/></Setting>
        <Setting icon={<IGrid size={16}/>} title="Tự cài đặt bản cập nhật plugin" description="Cài đặt phiên bản mới sau khi video kết thúc"><Toggle label="Tự cài đặt bản cập nhật plugin" on={host.updates.policy.autoInstall} disabled={clearing} onChange={autoInstall=>void updatePolicy({autoInstall})}/></Setting>
        <Setting icon={<ILockF size={16}/>} title="Phạm vi nội dung"><select className="settings-select" aria-label="Phạm vi nội dung" value={host.prefs.mature ? "complete" : "standard"} onChange={event=>host.setPrefs({mature:event.target.value === "complete"})}><option value="standard">Tiêu chuẩn</option><option value="complete">Đầy đủ</option></select></Setting>
      </Section>
      </div><div className="refined-settings-column"><Section title="Dữ liệu cục bộ"><Setting icon={<IHeart size={16}/>} title="Thư viện của tôi" description={`${host.library.filter(e=>e.favorite).length} yêu thích · ${host.library.filter(e=>e.lastProgress).length} lịch sử xem`}/>
        <details className="px-3.5 py-3 hpp-resolver-preferences" aria-label="Trình phân giải ưa thích"><summary className="text-[12.5px] cursor-pointer">Trình phân giải ưa thích</summary><div className="mt-3 text-xs text-mut">
          {Object.entries(resolverPrefs).map(([site,id])=><div className="flex gap-2 py-2" key={site}><span className="flex-1 break-all">{site} · {host.plugins.find(p=>p.meta.id===id)?.meta.name||id}</span><button aria-label={`Quên trình phân giải cho ${site}`} disabled={clearing} onClick={()=>void clearResolver(site)}>Quên</button></div>)}
          {!Object.keys(resolverPrefs).length&&<p>Chưa lưu trang nào.</p>}<button className="mt-3 text-primary" disabled={clearing||!Object.keys(resolverPrefs).length} onClick={()=>void clearResolver()}>Xóa toàn bộ tùy chọn phân giải</button>
        </div></details>
      </Section>
      <Section title="Mạng"><ProxySettings/><Setting icon={<ILockF size={16}/>} title="Chế độ bảo mật nghiêm ngặt" description="Áp dụng cho plugin và luồng media. Tắt nếu cần truy cập mạng LAN."><Toggle label="Chế độ bảo mật nghiêm ngặt" on={app.strictSecurity} disabled={!app.strictSecurityReady||app.securityPending} onChange={on=>void app.setStrictSecurity(on).catch(e=>setError(pluginError(e)))}/></Setting></Section>
      <Section title="Giới thiệu"><Setting icon={<IInfo size={16}/>} title={`JGhub X ${APP_VERSION}`} description="Trình phát video mở rộng bằng plugin (bản Việt hóa JGhub X)"/><AppUpdateSetting/></Section>
    </div></div></div>
    {picker&&<SourcePicker plugins={available} close={()=>setPicker(false)} manage={()=>app.push({kind:"plugins"})}/>}
  </div>;
}

function AppUpdateSetting() {
  const [checking, setChecking] = useState(false), [opening, setOpening] = useState(false);
  const [message, setMessage] = useState("Kiểm tra bản phát hành chính thức trên GitHub"), [error, setError] = useState("");
  const [release, setRelease] = useState<AppRelease | null>(null);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => { active.current?.abort(); active.current = null; }, []);
  const check = async () => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setChecking(true); setError(""); setRelease(null); setMessage("Đang kiểm tra cập nhật…");
    const timeout = window.setTimeout(() => controller.abort(), 15_000);
    try {
      const result = await checkAppUpdate(APP_VERSION, controller.signal);
      if (active.current !== controller) return;
      setRelease(result);
      setMessage(result ? result.available ? `Có phiên bản mới ${result.tag}` : `Đã là bản mới nhất · ${result.tag}` : "Chưa có bản phát hành chính thức");
    } catch (e) {
      if (active.current !== controller) return;
      setMessage("Chưa hoàn tất kiểm tra");
      setError(controller.signal.aborted ? "Hết thời gian chờ, vui lòng thử lại" : e instanceof Error ? e.message : "Kiểm tra cập nhật thất bại, vui lòng thử lại");
    } finally {
      window.clearTimeout(timeout);
      if (active.current === controller) { active.current = null; setChecking(false); }
    }
  };
  const open = async () => {
    if (!release || opening) return;
    setOpening(true); setError("");
    try { await invoke<void>("open_url", { url: release.url }); }
    catch { setError("Không thể mở trình duyệt, vui lòng thử lại"); }
    finally { setOpening(false); }
  };
  return <div>
    <Setting icon={<IRefresh size={16}/>} title="Kiểm tra cập nhật" description={<span role="status">{message}</span>}>
      <div className="flex flex-col items-end gap-2 text-[12px] text-primary">
        {release?.available && <button className="pressable disabled:opacity-50" disabled={opening || checking} onClick={() => void open()}>{opening ? "Đang mở…" : "Mở trang tải"}</button>}
        <button className="pressable disabled:opacity-50" disabled={checking || opening} onClick={() => void check()}>{checking ? "Đang kiểm tra…" : release ? "Kiểm tra lại" : "Kiểm tra cập nhật"}</button>
      </div>
    </Setting>
    {error && <div className="px-3.5 pb-3"><Notice error={error}/></div>}
  </div>;
}

// Reused Settings row/section structure from 5f88442.
function Section({title,children}:{title:string;children:ReactNode}) {return <div className="refined-settings-group"><h2 className="text-[10.5px] font-semibold text-dim tracking-wide px-1 mt-4 mb-1.5">{title}</h2><section className="rounded-(--r-md) bg-s2 divide-y divide-s3">{children}</section></div>;}
function Setting({icon,title,description,children}:{icon:ReactNode;title:string;description?:ReactNode;children?:ReactNode}) {return <div className="flex items-center gap-3 px-3.5 py-3"><span className="shrink-0 w-8 h-8 rounded-full bg-s3 flex items-center justify-center text-primary">{icon}</span><div className="flex-1 min-w-0"><div className="text-[12.5px] text-on">{title}</div>{description&&<div className="text-[10.5px] text-mut">{description}</div>}</div><div className="shrink-0 flex">{children}</div></div>;}
