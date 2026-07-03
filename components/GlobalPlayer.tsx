import React, { useEffect, useRef, useState } from 'react';
import { NowPlaying } from '../types';
import { getTrackBlob } from '../services/musicLibrary';
import { Music2, X, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';

interface Props {
    nowPlaying: NowPlaying | null;
    onClose: () => void;
}

/**
 * Player global — mounted di App root sehingga musik TERUS berputar
 * saat pindah tab dalam app. Berhenti hanya saat di-close atau browser tab ditutup.
 */
const GlobalPlayer: React.FC<Props> = ({ nowPlaying, onClose }) => {
    const [minimized, setMinimized] = useState(false);
    const [audioUrl, setAudioUrl] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const objectUrlRef = useRef<string | null>(null);

    // Resolve sumber audio (local: blob dari IndexedDB; bundled: path langsung)
    useEffect(() => {
        let cancelled = false;

        const cleanup = () => {
            if (objectUrlRef.current) {
                URL.revokeObjectURL(objectUrlRef.current);
                objectUrlRef.current = null;
            }
        };
        cleanup();
        setAudioUrl(null);

        if (!nowPlaying) return;

        if (nowPlaying.source === 'bundled' && nowPlaying.audioUrl) {
            setAudioUrl(nowPlaying.audioUrl);
        } else if (nowPlaying.source === 'local') {
            setLoading(true);
            getTrackBlob(nowPlaying.id).then(blob => {
                if (cancelled) return;
                setLoading(false);
                if (blob) {
                    const url = URL.createObjectURL(blob);
                    objectUrlRef.current = url;
                    setAudioUrl(url);
                }
            }).catch(() => { if (!cancelled) setLoading(false); });
        }

        return () => { cancelled = true; cleanup(); };
    }, [nowPlaying?.id, nowPlaying?.source]);

    if (!nowPlaying) return null;

    const isEmbed = nowPlaying.source === 'embed';

    return (
        <div className={`fixed z-[240] right-3 bottom-20 md:bottom-4 w-[min(92vw,380px)] rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 animate-in slide-in-from-bottom-4 duration-300`}>
            {/* Header bar */}
            <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700/60">
                <Music2 size={14} className="text-indigo-500 flex-none" />
                <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-slate-900 dark:text-white truncate">{nowPlaying.title}</p>
                    {nowPlaying.subtitle && <p className="text-[9px] text-slate-500 uppercase tracking-wide truncate">{nowPlaying.subtitle}</p>}
                </div>
                <button onClick={() => setMinimized(m => !m)} title={minimized ? 'Tampilkan' : 'Kecilkan'} className="p-1.5 text-slate-400 hover:text-indigo-500 rounded-lg">
                    {minimized ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                <button onClick={onClose} title="Stop & tutup" className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg">
                    <X size={14} />
                </button>
            </div>

            {/* Body — saat minimized: iframe tetap dirender (display:none akan menghentikan
                sebagian embed, jadi pakai tinggi 0 + invisible agar audio jalan terus) */}
            <div className={minimized ? 'h-0 overflow-hidden' : ''}>
                {isEmbed && nowPlaying.embedUrl && (
                    <iframe
                        key={nowPlaying.id}
                        src={nowPlaying.embedUrl}
                        title={nowPlaying.title}
                        className="w-full block"
                        style={{ height: nowPlaying.embedUrl.includes('youtube') ? 214 : 152, border: 0 }}
                        loading="lazy"
                        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                        allowFullScreen
                    />
                )}
                {!isEmbed && (
                    <div className="p-3">
                        {loading ? (
                            <div className="flex items-center justify-center py-4"><Loader2 size={18} className="animate-spin text-indigo-500" /></div>
                        ) : audioUrl ? (
                            <audio key={nowPlaying.id} src={audioUrl} controls autoPlay className="w-full h-10" />
                        ) : (
                            <p className="text-[11px] text-rose-500 font-semibold py-2 text-center">
                                File tidak ditemukan di device ini (musik offline hanya ada di device tempat diupload).
                            </p>
                        )}
                    </div>
                )}
            </div>

        </div>
    );
};

export default GlobalPlayer;
