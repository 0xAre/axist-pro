import React, { useEffect, useRef, useState } from 'react';
import { MusicLink, NowPlaying } from '../types';
import { parseMusicUrl, getDefaultTitle } from '../selectors/music';
import { LocalTrack, saveTrack, listTracks, deleteTrack, getTotalSize } from '../services/musicLibrary';
import { playSound } from '../services/sound';
import {
    Music2, Youtube, Plus, Trash2, Play, ExternalLink, AlertCircle,
    ListMusic, Info, Radio, HardDrive, Upload, Loader2, FolderOpen,
} from 'lucide-react';

interface BundledTrack {
    title: string;
    file: string;
}

interface Props {
    links: MusicLink[];
    onAddLink: (link: MusicLink) => void;
    onDeleteLink: (id: string) => void;
    nowPlaying: NowPlaying | null;
    onPlay: (np: NowPlaying) => void;
}

const fmtSize = (bytes: number): string =>
    bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${(bytes / 1024).toFixed(0)} KB`;

const Music: React.FC<Props> = ({ links, onAddLink, onDeleteLink, nowPlaying, onPlay }) => {
    const [mode, setMode] = useState<'streaming' | 'offline'>('streaming');

    // Streaming state
    const [urlInput, setUrlInput] = useState('');
    const [titleInput, setTitleInput] = useState('');
    const [error, setError] = useState<string | null>(null);

    // Offline state
    const [localTracks, setLocalTracks] = useState<LocalTrack[]>([]);
    const [bundledTracks, setBundledTracks] = useState<BundledTrack[]>([]);
    const [totalSize, setTotalSize] = useState(0);
    const [uploadBusy, setUploadBusy] = useState(false);
    const [offlineError, setOfflineError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const refreshLibrary = () => {
        listTracks().then(setLocalTracks).catch(() => setLocalTracks([]));
        getTotalSize().then(setTotalSize).catch(() => {});
    };

    useEffect(() => {
        refreshLibrary();
        // Track bawaan: taruh MP3 di public/music/ lalu daftarkan di manifest.json
        fetch('/music/manifest.json')
            .then(r => (r.ok ? r.json() : []))
            .then(list => setBundledTracks(Array.isArray(list) ? list : []))
            .catch(() => setBundledTracks([]));
    }, []);

    // ===== Streaming handlers =====
    const handleAddLink = () => {
        setError(null);
        const parsed = parseMusicUrl(urlInput);
        if (!parsed) {
            setError('Link tidak dikenali — hanya link Spotify (track/album/playlist/podcast) atau YouTube (video/shorts/playlist) yang didukung.');
            return;
        }
        const link: MusicLink = {
            id: `music-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
            title: titleInput.trim() || getDefaultTitle(parsed.type, parsed.kind),
            url: urlInput.trim(),
            type: parsed.type,
            kind: parsed.kind,
            embedUrl: parsed.embedUrl,
            addedAt: new Date().toISOString(),
        };
        onAddLink(link);
        setUrlInput('');
        setTitleInput('');
        playSound('success');
        onPlay({ source: 'embed', id: link.id, title: link.title, subtitle: `${link.type} • ${link.kind}`, embedUrl: link.embedUrl });
    };

    const playLink = (link: MusicLink) => {
        playSound('click');
        onPlay({ source: 'embed', id: link.id, title: link.title, subtitle: `${link.type} • ${link.kind}`, embedUrl: link.embedUrl });
    };

    // ===== Offline handlers =====
    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const filesToUpload = Array.from(e.target.files || []);
        e.target.value = '';
        if (filesToUpload.length === 0) return;

        setUploadBusy(true);
        setOfflineError(null);
        try {
            for (const file of filesToUpload) {
                if (!file.type.startsWith('audio/') && !/\.(mp3|m4a|ogg|wav|flac)$/i.test(file.name)) {
                    setOfflineError(`"${file.name}" bukan file audio.`);
                    continue;
                }
                if (file.size > 50 * 1024 * 1024) {
                    setOfflineError(`"${file.name}" terlalu besar (maks 50 MB).`);
                    continue;
                }
                await saveTrack(file);
            }
            playSound('success');
            refreshLibrary();
        } catch {
            setOfflineError('Gagal menyimpan file ke penyimpanan browser.');
        } finally {
            setUploadBusy(false);
        }
    };

    const playLocal = (track: LocalTrack) => {
        playSound('click');
        onPlay({ source: 'local', id: track.id, title: track.title, subtitle: 'Offline • ' + fmtSize(track.size) });
    };

    const playBundled = (track: BundledTrack) => {
        playSound('click');
        onPlay({ source: 'bundled', id: track.file, title: track.title, subtitle: 'Bawaan app', audioUrl: `/music/${track.file}` });
    };

    const handleDeleteLocal = async (id: string) => {
        if (!confirm('Hapus lagu ini dari penyimpanan browser?')) return;
        await deleteTrack(id);
        refreshLibrary();
        playSound('click');
    };

    const isPlaying = (source: NowPlaying['source'], id: string) =>
        nowPlaying?.source === source && nowPlaying?.id === id;

    const rowClass = (active: boolean) =>
        `group flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
            active
                ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-300 dark:border-indigo-500/40'
                : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/40 hover:border-indigo-300 dark:hover:border-indigo-500/30'
        }`;

    return (
        <div className="w-full h-full flex flex-col p-4 md:p-6 pb-24 md:pb-6 overflow-y-auto custom-scrollbar bg-slate-50 dark:bg-[#0B0F19] animate-in fade-in duration-500">
            <header className="flex-none mb-5">
                <div className="flex items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase tracking-widest border border-indigo-100 dark:border-indigo-500/20">
                        Music Station
                    </span>
                </div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                    <Music2 className="text-indigo-500" size={28} /> Music
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                    Musik terus berputar saat pindah tab — kontrol lewat player di pojok kanan bawah.
                </p>
            </header>

            {/* Mode Toggle */}
            <div className="flex-none flex gap-2 mb-5">
                <button
                    onClick={() => setMode('streaming')}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                        mode === 'streaming' ? 'bg-indigo-600 text-white shadow-md' : 'bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-800'
                    }`}
                >
                    <Radio size={14} /> Streaming (Spotify/YouTube)
                </button>
                <button
                    onClick={() => setMode('offline')}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                        mode === 'offline' ? 'bg-indigo-600 text-white shadow-md' : 'bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-800'
                    }`}
                >
                    <HardDrive size={14} /> Offline (File Sendiri)
                </button>
            </div>

            {/* ===== STREAMING MODE ===== */}
            {mode === 'streaming' && (
                <div className="space-y-4 max-w-2xl">
                    <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest">Tambah dari Link</label>
                        <div className="mt-2 space-y-2">
                            <input
                                value={urlInput}
                                onChange={e => { setUrlInput(e.target.value); setError(null); }}
                                onKeyDown={e => { if (e.key === 'Enter') handleAddLink(); }}
                                placeholder="https://open.spotify.com/... atau https://youtu.be/..."
                                className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                            />
                            <div className="flex gap-2">
                                <input
                                    value={titleInput}
                                    onChange={e => setTitleInput(e.target.value)}
                                    onKeyDown={e => { if (e.key === 'Enter') handleAddLink(); }}
                                    placeholder="Judul (opsional)"
                                    className="flex-1 bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                                />
                                <button
                                    onClick={handleAddLink}
                                    disabled={!urlInput.trim()}
                                    className="px-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl transition-colors active:scale-95 flex items-center gap-1.5 text-sm font-semibold"
                                >
                                    <Plus size={16} /> Tambah
                                </button>
                            </div>
                        </div>
                        {error && (
                            <p className="mt-3 text-[11px] font-semibold text-rose-500 flex items-start gap-1.5">
                                <AlertCircle size={13} className="flex-none mt-0.5" /> {error}
                            </p>
                        )}
                    </div>

                    <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <div className="flex items-center justify-between mb-3">
                            <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest flex items-center gap-2">
                                <ListMusic size={12} /> Tersimpan
                            </label>
                            <span className="text-[10px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">{links.length}</span>
                        </div>
                        {links.length === 0 ? (
                            <p className="text-xs text-slate-500 text-center py-6">Belum ada link tersimpan.</p>
                        ) : (
                            <div className="space-y-2">
                                {links.map(link => (
                                    <div key={link.id} className={rowClass(isPlaying('embed', link.id))} onClick={() => playLink(link)}>
                                        <div className={`flex-none w-9 h-9 rounded-lg flex items-center justify-center ${
                                            link.type === 'spotify' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'
                                        }`}>
                                            {link.type === 'spotify' ? <Music2 size={16} /> : <Youtube size={16} />}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{link.title}</p>
                                            <p className="text-[10px] text-slate-500 uppercase tracking-wide">{link.type} • {link.kind}</p>
                                        </div>
                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button onClick={e => { e.stopPropagation(); playLink(link); }} title="Putar" className="p-1.5 text-indigo-500 hover:bg-indigo-500/10 rounded-lg"><Play size={14} /></button>
                                            <a href={link.url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} title="Buka asli" className="p-1.5 text-slate-400 hover:bg-slate-500/10 rounded-lg"><ExternalLink size={14} /></a>
                                            <button onClick={e => { e.stopPropagation(); onDeleteLink(link.id); playSound('click'); }} title="Hapus" className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg"><Trash2 size={14} /></button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ===== OFFLINE MODE ===== */}
            {mode === 'offline' && (
                <div className="space-y-4 max-w-2xl">
                    {/* Upload */}
                    <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <div className="flex items-center justify-between mb-1">
                            <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest">Musik Offline Milikku</label>
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                disabled={uploadBusy}
                                className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-all active:scale-95"
                            >
                                {uploadBusy ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />} Upload Lagu
                            </button>
                            <input ref={fileInputRef} type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav,.flac" multiple onChange={handleUpload} className="hidden" />
                        </div>
                        <p className="text-[11px] text-slate-500 mb-3">
                            Tersimpan di browser device ini (IndexedDB) — bisa diputar <strong>tanpa internet</strong>. Maks 50 MB/file. Total terpakai: {fmtSize(totalSize)}.
                        </p>
                        {offlineError && (
                            <p className="mb-2 text-[11px] font-semibold text-rose-500 flex items-start gap-1.5">
                                <AlertCircle size={13} className="flex-none mt-0.5" /> {offlineError}
                            </p>
                        )}

                        {localTracks.length === 0 ? (
                            <div className="text-center py-8">
                                <HardDrive size={28} className="text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                                <p className="text-xs text-slate-500">Belum ada lagu offline. Upload MP3 pertamamu!</p>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {localTracks.map(track => (
                                    <div key={track.id} className={rowClass(isPlaying('local', track.id))} onClick={() => playLocal(track)}>
                                        <div className="flex-none w-9 h-9 rounded-lg bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                                            <Music2 size={16} />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{track.title}</p>
                                            <p className="text-[10px] text-slate-500">{fmtSize(track.size)} • offline</p>
                                        </div>
                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button onClick={e => { e.stopPropagation(); playLocal(track); }} title="Putar" className="p-1.5 text-indigo-500 hover:bg-indigo-500/10 rounded-lg"><Play size={14} /></button>
                                            <button onClick={e => { e.stopPropagation(); handleDeleteLocal(track.id); }} title="Hapus" className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg"><Trash2 size={14} /></button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Bundled (bawaan app) */}
                    <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest flex items-center gap-2 mb-1">
                            <FolderOpen size={12} /> Bawaan App (untuk semua user)
                        </label>
                        <p className="text-[11px] text-slate-500 mb-3">
                            Lagu di folder <code className="font-mono text-indigo-500">public/music/</code> ikut ter-hosting dan tersedia untuk siapa pun yang membuka app.
                        </p>
                        {bundledTracks.length === 0 ? (
                            <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl text-[11px] text-slate-500 leading-relaxed flex items-start gap-2">
                                <Info size={13} className="flex-none mt-0.5 text-indigo-400" />
                                <span>
                                    Belum ada lagu bawaan. Cara menambahkan: taruh file MP3 (bebas hak cipta) di
                                    <code className="font-mono text-indigo-500"> public/music/</code>, lalu daftarkan di
                                    <code className="font-mono text-indigo-500"> public/music/manifest.json</code>:
                                    <code className="block mt-1 font-mono text-[10px] bg-slate-100 dark:bg-slate-800 p-1.5 rounded">{'[{ "title": "Lo-fi Study", "file": "lofi-study.mp3" }]'}</code>
                                </span>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {bundledTracks.map(track => (
                                    <div key={track.file} className={rowClass(isPlaying('bundled', track.file))} onClick={() => playBundled(track)}>
                                        <div className="flex-none w-9 h-9 rounded-lg bg-amber-500/15 text-amber-500 flex items-center justify-center">
                                            <Music2 size={16} />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{track.title}</p>
                                            <p className="text-[10px] text-slate-500">bawaan • semua user</p>
                                        </div>
                                        <button onClick={e => { e.stopPropagation(); playBundled(track); }} title="Putar" className="p-1.5 text-indigo-500 hover:bg-indigo-500/10 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"><Play size={14} /></button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default Music;
