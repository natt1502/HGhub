import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { pluginError, type ExternalMedia } from './client';

export default function ExternalPlayback({ target }: { target: ExternalMedia }) {
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const [dismissed, setDismissed] = useState(false);
  const open = async () => {
    if (target.expiresAt && target.expiresAt <= Date.now()) {
      setMessage('Địa chỉ đã hết hạn, vui lòng làm mới rồi mở lại.'); return;
    }
    setBusy(true); setMessage('');
    try { await invoke('open_external_media', { url: target.url }); setMessage('Đã chuyển cho hệ thống mở.'); }
    catch (error) { setMessage(pluginError(error)); }
    finally { setBusy(false); }
  };
  if (dismissed) return null;
  return <section className="hpp-notice max-h-[50vh] overflow-y-auto" aria-label="Xác nhận mở bằng ứng dụng ngoài">
    <p>Mở bằng ứng dụng ngoài{target.app ? ` · ${target.app}` : ''}</p>
    <p style={{ overflowWrap: 'anywhere' }}>{target.url}</p>
    <button disabled={busy} onClick={() => void open()}>{busy ? 'Đang mở…' : 'Xác nhận mở'}</button>
    <button disabled={busy} onClick={() => setDismissed(true)}>Hủy</button>
    {message && <p role="status">{message}</p>}
  </section>;
}
