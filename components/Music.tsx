import React, { useState } from 'react';
import { MusicLink } from '../types';
import { parseMusicUrl, getSuggestedEmbedHeight, getDefaultTitle } from '../selectors/music';
import { playSound } from '../services/sound';
import { Music2, Youtube, Plus, Trash2, Play, ExternalLink, AlertCircle, ListMusic, Info } from 'lucide-react';

interface Props {
    links: MusicLink[];
    onAddLink: (link: MusicLink) => void;
    onDeleteLink: (id: string) => void;
}

const Music: React.FC<Props> = ({ links, onAddLink, onDeleteLink }) => {
    const [urlInput, setUrlInput] = useState('');
    const [titleInput, setTitleInput] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [nowPlayingId, setNowPlayingId] = useState<string | null>(null);

    const nowPlaying = links.find(l => l.id === nowPlayingId) || null;

    const handleAdd = () => {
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
        setNowPlayingId(link.id);
        playSound('success');
    };

    const handleDelete = (id: string) => {
        if (nowPlayingId === id) setNowPlayingId(null);
        onDeleteLink(id);
        playSound('click');
    };

    const kindBadge = (link: MusicLink) => {
        const label: Record<MusicLink['kind'], string> = {
            track: 'Track', album: 'Album', playlist: 'Playlist',
            video: 'Video', episode: 'Episode', show: 'Podcast', artist: 'Artist',
        };
        return label[link.kind] || link.kind;
    };

    return (
        <div className="w-full h-full flex flex-col p-4 md:p-6 pb-24 md:pb-6 overflow-y-auto custom-scrollbar bg-slate-50 dark:bg-[#0B0F19] animate-in fade-in duration-500">
            {/* Header */}
            <header className="flex-none mb-6">
                <div className="flex items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase tracking-widest border border-indigo-100 dark:border-indigo-500/20">
                        Music Station
                    </span>
                </div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                    <Music2 className="text-indigo-500" size={28} /> Music
                </h1>
                <p className="text-xs text-slate-500 mt-1">Tempel link Spotify atau YouTube — putar langsung lewat embed player resmi.</p>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 flex-1 min-h-0">
                {/* LEFT: Add + Playlist */}
                <div className="lg:col-span-2 flex flex-col gap-4">
                    {/* Add Form */}
                    <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest">Tambah dari Link</label>
                        <div className="mt-2 space-y-2">
                            <input
                                value={urlInput}
                                onChange={e => { setUrlInput(e.target.value); setError(null); }}
                                onKeyDown={e => { if (e.key === 'Enter') handleAdd(); }}
                                placeholder="https://open.spotify.com/... atau https://youtu.be/..."
                                className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                            />
                            <div className="flex gap-2">
                                <input
                                    value={titleInput}
                                    onChange={e => setTitleInput(e.target.value)}
                                    onKeyDown={e => { if (e.key === 'Enter') handleAdd(); }}
                                    placeholder="Judul (opsional)"
                                    className="flex-1 bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                                />
                                <button
                                    onClick={handleAdd}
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

                    {/* Playlist */}
                    <div className="flex-1 min-h-0 p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
                        <div className="flex items-center justify-between mb-3">
                            <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest flex items-center gap-2">
                                <ListMusic size={12} /> Tersimpan
                            </label>
                            <span className="text-[10px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">{links.length}</span>
                        </div>

                        {links.length === 0 ? (
                            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
                                <Music2 size={32} className="text-slate-300 dark:text-slate-700 mb-3" />
                                <p className="text-xs text-slate-500">Belum ada musik tersimpan.<br />Tempel link pertamamu di atas.</p>
                            </div>
                        ) : (
                            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2">
                                {links.map(link => (
                                    <div
                                        key={link.id}
                                        className={`group flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                                            nowPlayingId === link.id
                                                ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-300 dark:border-indigo-500/40'
                                                : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/40 hover:border-indigo-300 dark:hover:border-indigo-500/30'
                                        }`}
                                        onClick={() => { setNowPlayingId(link.id); playSound('click'); }}
                                    >
                                        <div className={`flex-none w-9 h-9 rounded-lg flex items-center justify-center ${
                                            link.type === 'spotify' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'
                                        }`}>
                                            {link.type === 'spotify' ? <Music2 size={16} /> : <Youtube size={16} />}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{link.title}</p>
                                            <p className="text-[10px] text-slate-500 uppercase tracking-wide">{link.type} • {kindBadge(link)}</p>
                                        </div>
                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button
                                                onClick={e => { e.stopPropagation(); setNowPlayingId(link.id); playSound('click'); }}
                                                title="Putar" className="p-1.5 text-indigo-500 hover:bg-indigo-500/10 rounded-lg"
                                            ><Play size={14} /></button>
                                            <a
                                                href={link.url} target="_blank" rel="noopener noreferrer"
                                                onClick={e => e.stopPropagation()}
                                                title="Buka di situs asli" className="p-1.5 text-slate-400 hover:bg-slate-500/10 rounded-lg"
                                            ><ExternalLink size={14} /></a>
                                            <button
                                                onClick={e => { e.stopPropagation(); handleDelete(link.id); }}
                                                title="Hapus" className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                                            ><Trash2 size={14} /></button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* RIGHT: Player */}
                <div className="lg:col-span-3 flex flex-col">
                    <div className="flex-1 p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
                        <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest mb-3">Now Playing</label>

                        {nowPlaying ? (
                            <div className="flex-1 flex flex-col">
                                <div className="mb-3">
                                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{nowPlaying.title}</h3>
                                    <p className="text-[10px] text-slate-500 uppercase tracking-wide">{nowPlaying.type} • {kindBadge(nowPlaying)}</p>
                                </div>
                                {nowPlaying.type === 'youtube' ? (
                                    <div className="w-full aspect-video rounded-xl overflow-hidden bg-black">
                                        <iframe
                                            key={nowPlaying.id}
                                            src={nowPlaying.embedUrl}
                                            title={nowPlaying.title}
                                            className="w-full h-full"
                                            loading="lazy"
                                            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                                            allowFullScreen
                                        />
                                    </div>
                                ) : (
                                    <iframe
                                        key={nowPlaying.id}
                                        src={nowPlaying.embedUrl}
                                        title={nowPlaying.title}
                                        style={{ height: getSuggestedEmbedHeight(nowPlaying.type, nowPlaying.kind) }}
                                        className="w-full rounded-xl"
                                        loading="lazy"
                                        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                                    />
                                )}
                                <p className="mt-3 text-[10px] text-slate-400 flex items-start gap-1.5">
                                    <Info size={11} className="flex-none mt-0.5" />
                                    Player berhenti saat pindah tab. Spotify memutar preview 30 detik kecuali browser sedang login ke open.spotify.com.
                                </p>
                            </div>
                        ) : (
                            <div className="flex-1 flex flex-col items-center justify-center text-center py-16">
                                <div className="w-16 h-16 rounded-full bg-indigo-500/10 flex items-center justify-center mb-4">
                                    <Play size={24} className="text-indigo-500 ml-1" />
                                </div>
                                <p className="text-sm font-bold text-slate-900 dark:text-white mb-1">Tidak ada yang diputar</p>
                                <p className="text-xs text-slate-500">Pilih musik dari daftar, atau tambah link baru.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Music;
