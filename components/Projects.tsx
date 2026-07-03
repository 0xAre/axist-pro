import React, { useState } from 'react';
import { Project, ProjectItem } from '../types';
import { playSound } from '../services/sound';
import {
    FolderKanban, Plus, Trash2, ChevronDown, ChevronRight, Circle,
    CheckCircle2, Calendar, PauseCircle, PlayCircle, X,
} from 'lucide-react';

interface Props {
    projects: Project[];
    onUpdate: (projects: Project[]) => void;
}

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const STATUS_META: Record<Project['status'], { label: string; cls: string }> = {
    active: { label: 'Aktif', cls: 'bg-emerald-500/15 text-emerald-500' },
    hold: { label: 'Hold', cls: 'bg-amber-500/15 text-amber-500' },
    done: { label: 'Selesai', cls: 'bg-indigo-500/15 text-indigo-500' },
};

const Projects: React.FC<Props> = ({ projects, onUpdate }) => {
    const [showForm, setShowForm] = useState(false);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [deadline, setDeadline] = useState('');
    const [expanded, setExpanded] = useState<string | null>(null);
    const [newItemText, setNewItemText] = useState('');

    const patchProject = (id: string, patch: Partial<Project>) => {
        onUpdate(projects.map(p => p.id === id
            ? { ...p, ...patch, updatedAt: new Date().toISOString() }
            : p));
    };

    const handleCreate = () => {
        if (!name.trim()) return;
        const now = new Date().toISOString();
        const project: Project = {
            id: newId('prj'),
            name: name.trim(),
            description: description.trim() || undefined,
            status: 'active',
            deadline: deadline || undefined,
            items: [],
            createdAt: now,
            updatedAt: now,
        };
        onUpdate([project, ...projects]);
        setName(''); setDescription(''); setDeadline('');
        setShowForm(false);
        setExpanded(project.id);
        playSound('success');
    };

    const handleDelete = (id: string) => {
        if (!confirm('Hapus project ini beserta semua item-nya?')) return;
        onUpdate(projects.filter(p => p.id !== id));
        playSound('click');
    };

    const handleAddItem = (projectId: string) => {
        const text = newItemText.trim();
        if (!text) return;
        const project = projects.find(p => p.id === projectId);
        if (!project) return;
        const item: ProjectItem = { id: newId('itm'), title: text, done: false };
        patchProject(projectId, { items: [...project.items, item] });
        setNewItemText('');
        playSound('click');
    };

    const toggleItem = (projectId: string, itemId: string) => {
        const project = projects.find(p => p.id === projectId);
        if (!project) return;
        const items = project.items.map(i => i.id === itemId ? { ...i, done: !i.done } : i);
        patchProject(projectId, { items });
        playSound(items.find(i => i.id === itemId)?.done ? 'success' : 'click');
    };

    const deleteItem = (projectId: string, itemId: string) => {
        const project = projects.find(p => p.id === projectId);
        if (!project) return;
        patchProject(projectId, { items: project.items.filter(i => i.id !== itemId) });
    };

    const progressOf = (p: Project) =>
        p.items.length === 0 ? 0 : Math.round((p.items.filter(i => i.done).length / p.items.length) * 100);

    const cycleStatus = (p: Project) => {
        const next: Project['status'] = p.status === 'active' ? 'hold' : p.status === 'hold' ? 'done' : 'active';
        patchProject(p.id, { status: next });
        playSound('click');
    };

    const active = projects.filter(p => p.status !== 'done');
    const done = projects.filter(p => p.status === 'done');

    const renderCard = (p: Project) => {
        const isOpen = expanded === p.id;
        const progress = progressOf(p);
        const meta = STATUS_META[p.status];
        return (
            <div key={p.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                {/* Card header */}
                <div className="p-4 cursor-pointer" onClick={() => setExpanded(isOpen ? null : p.id)}>
                    <div className="flex items-center gap-3">
                        <button className="text-slate-400">{isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</button>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h3 className={`text-sm font-bold ${p.status === 'done' ? 'text-slate-400 line-through' : 'text-slate-900 dark:text-white'}`}>{p.name}</h3>
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide ${meta.cls}`}>{meta.label}</span>
                                {p.deadline && (
                                    <span className="text-[10px] text-slate-500 flex items-center gap-1"><Calendar size={10} /> {new Date(p.deadline + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</span>
                                )}
                            </div>
                            {p.description && <p className="text-[11px] text-slate-500 mt-0.5 truncate">{p.description}</p>}
                        </div>
                        <div className="flex-none text-right">
                            <p className="text-lg font-black text-indigo-500">{progress}%</p>
                            <p className="text-[9px] text-slate-500">{p.items.filter(i => i.done).length}/{p.items.length} item</p>
                        </div>
                    </div>
                    {/* Progress bar */}
                    <div className="mt-3 w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div className="h-full bg-indigo-500 rounded-full transition-all duration-500" style={{ width: `${progress}%` }}></div>
                    </div>
                </div>

                {/* Expanded: checklist */}
                {isOpen && (
                    <div className="px-4 pb-4 border-t border-slate-100 dark:border-slate-800 pt-3 animate-in fade-in slide-in-from-top-2 duration-200">
                        <div className="space-y-1.5 mb-3">
                            {p.items.length === 0 && <p className="text-[11px] text-slate-500 text-center py-2">Belum ada item — tambahkan langkah pertama.</p>}
                            {p.items.map(item => (
                                <div key={item.id} className="group flex items-center gap-2.5 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                    <button onClick={() => toggleItem(p.id, item.id)} className={item.done ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-600 hover:text-indigo-400'}>
                                        {item.done ? <CheckCircle2 size={17} /> : <Circle size={17} />}
                                    </button>
                                    <span className={`flex-1 text-xs ${item.done ? 'text-slate-400 line-through' : 'text-slate-800 dark:text-slate-200'}`}>{item.title}</span>
                                    <button onClick={() => deleteItem(p.id, item.id)} className="opacity-0 group-hover:opacity-100 text-rose-400 hover:text-rose-500 p-1"><Trash2 size={13} /></button>
                                </div>
                            ))}
                        </div>

                        <div className="flex gap-2 mb-3">
                            <input
                                value={newItemText}
                                onChange={e => setNewItemText(e.target.value)}
                                onKeyDown={e => { if (e.key === 'Enter') handleAddItem(p.id); }}
                                placeholder="Tambah item / langkah..."
                                className="flex-1 bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                            />
                            <button onClick={() => handleAddItem(p.id)} className="px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg active:scale-95"><Plus size={14} /></button>
                        </div>

                        <div className="flex gap-2">
                            <button onClick={() => cycleStatus(p)} className="flex-1 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1.5 transition-colors">
                                {p.status === 'active' ? <><PauseCircle size={12} /> Set Hold</> : p.status === 'hold' ? <><CheckCircle2 size={12} /> Set Selesai</> : <><PlayCircle size={12} /> Aktifkan Lagi</>}
                            </button>
                            <button onClick={() => handleDelete(p.id)} className="px-3 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-colors">
                                <Trash2 size={12} /> Hapus
                            </button>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="w-full h-full flex flex-col p-4 md:p-6 pb-24 md:pb-6 overflow-y-auto custom-scrollbar bg-slate-50 dark:bg-[#0B0F19] animate-in fade-in duration-500">
            <header className="flex-none mb-5 flex items-end justify-between flex-wrap gap-3">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase tracking-widest border border-indigo-100 dark:border-indigo-500/20">
                            Project Board
                        </span>
                    </div>
                    <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                        <FolderKanban className="text-indigo-500" size={28} /> Projects
                    </h1>
                    <p className="text-xs text-slate-500 mt-1">Kelola project dengan checklist & progress — {active.length} aktif, {done.length} selesai.</p>
                </div>
                <button onClick={() => setShowForm(s => !s)} className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md active:scale-95 transition-all">
                    {showForm ? <X size={14} /> : <Plus size={14} />} {showForm ? 'Batal' : 'Project Baru'}
                </button>
            </header>

            {/* Create form */}
            {showForm && (
                <div className="flex-none mb-5 p-5 bg-white dark:bg-slate-900 rounded-2xl border border-indigo-200 dark:border-indigo-500/30 shadow-sm animate-in fade-in slide-in-from-top-2 max-w-2xl">
                    <div className="space-y-2">
                        <input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Nama project — mis. Skripsi Bab 1, Website Portfolio" className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-indigo-500" />
                        <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Deskripsi singkat (opsional)" rows={2} className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500 resize-none" />
                        <div className="flex gap-2">
                            <input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} className="flex-1 bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500" />
                            <button onClick={handleCreate} disabled={!name.trim()} className="px-5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl text-xs font-bold active:scale-95 transition-all">Buat</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Lists */}
            {projects.length === 0 && !showForm ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center">
                    <FolderKanban size={40} className="text-slate-300 dark:text-slate-700 mb-3" />
                    <p className="text-sm font-bold text-slate-900 dark:text-white mb-1">Belum ada project</p>
                    <p className="text-xs text-slate-500 mb-4">Pecah pekerjaan besar jadi langkah-langkah kecil yang terlacak.</p>
                    <button onClick={() => setShowForm(true)} className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 active:scale-95 transition-all"><Plus size={14} /> Buat Project Pertama</button>
                </div>
            ) : (
                <div className="space-y-3 max-w-2xl">
                    {active.map(renderCard)}
                    {done.length > 0 && (
                        <>
                            <p className="text-[10px] uppercase font-black text-slate-400 tracking-widest pt-3">Selesai ({done.length})</p>
                            {done.map(renderCard)}
                        </>
                    )}
                </div>
            )}
        </div>
    );
};

export default Projects;
