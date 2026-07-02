
import React, { useState, useEffect } from 'react';
import { X, Save, Clock, Calendar, Briefcase, GraduationCap, Zap, DollarSign, Wallet, Bell, BellRing, Music2, Repeat, CheckCircle, Plus, Trash2, ShoppingBag, Info } from 'lucide-react';
import { playSound } from '../services/sound';
import { ReminderConfig, UserState } from '../types';
import { getTodayIsoDate } from '../selectors/date';
import { TASK_CATEGORY_OPTIONS } from '../selectors/tasks';

type InputMode = 'task' | 'routine' | 'class' | 'assignment' | 'asset' | 'transaction';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    initialMode?: InputMode;
    initialData?: any; // Data dari AI atau Context Calendar
    onAdd: (type: InputMode, data: any) => void;
    user: UserState;
}

const CommandCenter: React.FC<Props> = ({ isOpen, onClose, initialMode = 'routine', initialData, onAdd, user }) => {
    const [mode, setMode] = useState<InputMode>(initialMode);
    
    // Form States
    const [title, setTitle] = useState('');
    const [subtitle, setSubtitle] = useState(''); // Room, Subject, Symbol, Amount
    const [extra, setExtra] = useState(''); // Time, Deadline, Price, Date
    const [selectA, setSelectA] = useState(''); // Priority, Frequency, Type
    const [selectB, setSelectB] = useState(''); // Category
    
    // Context Info (New)
    const [contextInfo, setContextInfo] = useState<string | null>(null);
    
    // Transaction Specific: Items Array
    const [txItems, setTxItems] = useState<{name: string, qty: number, price: number}[]>([]);
    const [newItemName, setNewItemName] = useState('');
    const [newItemPrice, setNewItemPrice] = useState('');

    // Class Duration
    const [classDuration, setClassDuration] = useState('60'); 
    
    // Routine Days
    const [selectedDays, setSelectedDays] = useState<number[]>([]);

    // Reminder
    const [reminderEnabled, setReminderEnabled] = useState(false);
    const [reminderTime, setReminderTime] = useState('');
    const [reminderSound, setReminderSound] = useState<'ping' | 'orbit' | 'system'>('ping');

    const toDateTimeLocalValue = (date: Date): string => {
        const year = date.getFullYear();
        const month = `${date.getMonth() + 1}`.padStart(2, '0');
        const day = `${date.getDate()}`.padStart(2, '0');
        const hours = `${date.getHours()}`.padStart(2, '0');
        const minutes = `${date.getMinutes()}`.padStart(2, '0');
        return `${year}-${month}-${day}T${hours}:${minutes}`;
    };

    const getDefaultReminderTime = (): string => {
        const date = new Date();
        date.setMinutes(date.getMinutes() + 30);
        return toDateTimeLocalValue(date);
    };

    const sharedCategoryOptions = TASK_CATEGORY_OPTIONS;

    // Keep UI order Monday -> Sunday, but store actual JS day index (Sun=0...Sat=6).
    const routineDayOptions = [
        { label: 'S', value: 1, title: 'Senin' },
        { label: 'S', value: 2, title: 'Selasa' },
        { label: 'R', value: 3, title: 'Rabu' },
        { label: 'K', value: 4, title: 'Kamis' },
        { label: 'J', value: 5, title: 'Jumat' },
        { label: 'S', value: 6, title: 'Sabtu' },
        { label: 'M', value: 0, title: 'Minggu' },
    ];

    useEffect(() => {
        setMode(initialMode);
        resetForm(initialMode);

        // LOGIC PRE-FILL DATA (Penting buat AI Scan & Calendar Context)
        if (initialData) {
            if (initialData.date) setExtra(initialData.date);
            if (initialData.day !== undefined) setSelectA(initialData.day.toString());
            if (initialData.time) setExtra(initialData.time);
            // Pre-fill dari AI Strategic Plan (mode task)
            if (initialMode === 'task') {
                if (initialData.title) setTitle(initialData.title);
                if (initialData.priority) setSelectA(initialData.priority);
            }
            
            // Set Context Banner
            if (initialData.context) setContextInfo(initialData.context);
            else if (initialData.holidayName) setContextInfo(`Holiday: ${initialData.holidayName}`);
            else setContextInfo(null);

            // Khusus Transaksi (AI Scan Result)
            if (initialMode === 'transaction') {
                 setTitle(initialData.title || initialData.merchant || '');
                 setSubtitle(initialData.amount ? initialData.amount.toString() : '');
                 setSelectA(initialData.type || 'expense');
                 setSelectB(initialData.category || 'other');
                 
                 // Masukkan items dari AI ke state form
                 if (initialData.items && Array.isArray(initialData.items)) {
                     setTxItems(initialData.items);
                 }
            }
        } else {
            setContextInfo(null);
        }

    }, [initialMode, isOpen, initialData]);

    const resetForm = (targetMode: InputMode) => {
        setTitle('');
        setSubtitle('');
        setExtra(getTodayIsoDate());
        setTxItems([]); // Reset items
        setNewItemName('');
        setNewItemPrice('');
        setClassDuration('60');
        setSelectedDays([]);
        setReminderEnabled(false);
        setReminderTime('');
        setReminderSound('ping');

        if (targetMode === 'task') {
            setSelectA('medium');
            setSelectB('personal');
            return;
        }

        if (targetMode === 'routine') {
            setSelectA('daily');
            setSelectB('personal');
            return;
        }

        if (targetMode === 'transaction') {
            setSelectA('expense');
            setSelectB('other');
            return;
        }

        if (targetMode === 'class') {
            setSelectA('1');
            setSelectB('other');
            setExtra('08:00');
            return;
        }

        if (targetMode === 'asset') {
            setSelectA('stock');
            setSelectB('');
            return;
        }

        setSelectA('');
        setSelectB('');
    };

    // Add Item Manual ke List Transaksi
    const handleAddTxItem = () => {
        if (!newItemName || !newItemPrice) return;
        const price = parseFloat(newItemPrice);
        setTxItems([...txItems, { name: newItemName, qty: 1, price }]);
        setNewItemName('');
        setNewItemPrice('');
        
        // Auto update total amount
        const currentTotal = parseFloat(subtitle || '0');
        setSubtitle((currentTotal + price).toString());
    };

    const handleRemoveTxItem = (idx: number) => {
        const item = txItems[idx];
        const currentTotal = parseFloat(subtitle || '0');
        setSubtitle((currentTotal - item.price).toString());
        setTxItems(txItems.filter((_, i) => i !== idx));
    };

    if (!isOpen) return null;

    const handleSubmit = () => {
        if (!title) return;
        playSound('success');

        const payload: any = {};
        
        let reminderConfig: ReminderConfig | undefined = undefined;
        if (reminderEnabled && reminderTime) {
            reminderConfig = {
                enabled: true,
                date: reminderTime,
                sound: reminderSound,
                notified: false
            };
        }

        // Mapping Logic
        if (mode === 'task') {
            payload.title = title;
            payload.priority = selectA || 'medium';
            payload.category = selectB || 'personal';
            payload.date = extra;
            if (reminderConfig) payload.reminder = reminderConfig;
        } 
        else if (mode === 'transaction') {
            payload.title = title;
            payload.amount = parseFloat(subtitle);
            payload.type = selectA || 'expense';
            payload.category = selectB || 'other';
            payload.date = extra ? new Date(extra).toISOString() : new Date().toISOString();
            payload.items = txItems; // KIRIM ITEMS KE DATABASE
        }
        else if (mode === 'routine') {
            payload.title = title;
            payload.frequency = selectA || 'daily';
            payload.category = selectB || 'personal';
            payload.days = selectedDays;
        } 
        else if (mode === 'class') {
            payload.name = title;
            payload.room = subtitle;
            payload.day = parseInt(selectA || '1');
            payload.time = extra; 
            payload.type = 'Lecture';
            payload.duration = parseInt(classDuration);
            payload.category = selectB || 'other';
        } 
        else if (mode === 'assignment') {
            payload.title = title;
            payload.subject = subtitle;
            payload.deadline = extra;
            if (reminderConfig) payload.reminder = reminderConfig;
        } 
        else if (mode === 'asset') {
            payload.symbol = title;
            payload.amount = parseFloat(subtitle);
            payload.currentPrice = parseFloat(extra);
            payload.type = selectA || 'stock';
            payload.entryPrice = parseFloat(extra); 
        } 

        onAdd(mode, payload);
        onClose();
    };

    const toggleDay = (dayValue: number) => {
        setSelectedDays(prev => prev.includes(dayValue) ? prev.filter(d => d !== dayValue) : [...prev, dayValue]);
    };

    const ReminderSection = () => (
        <div className="rounded-2xl border border-indigo-200 dark:border-indigo-500/25 bg-gradient-to-br from-indigo-50 to-white dark:from-indigo-500/10 dark:to-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
                    <BellRing size={16} />
                    <span className="text-xs font-black uppercase tracking-widest">Reminder</span>
                </div>
                <button
                    onClick={() => {
                        playSound('click');
                        setReminderEnabled((prev) => {
                            const next = !prev;
                            if (next && !reminderTime) {
                                setReminderTime(getDefaultReminderTime());
                            }
                            return next;
                        });
                    }}
                    className={`w-11 h-6 rounded-full relative transition-colors duration-300 ${reminderEnabled ? 'bg-indigo-500' : 'bg-slate-300 dark:bg-slate-700'}`}
                    aria-pressed={reminderEnabled}
                    aria-label="Toggle reminder"
                >
                    <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all duration-300 ${reminderEnabled ? 'left-[22px]' : 'left-0.5'}`}></div>
                </button>
            </div>

            {!reminderEnabled && (
                <p className="text-[11px] text-indigo-700/80 dark:text-indigo-200/80 font-medium">
                    Aktifkan untuk atur waktu notifikasi dan suara reminder.
                </p>
            )}

            {reminderEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-in fade-in slide-in-from-top-2">
                    <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400 ml-1 flex items-center gap-1">
                            <Calendar size={11} /> Waktu
                        </label>
                        <input
                            type="datetime-local"
                            value={reminderTime}
                            onChange={(e) => setReminderTime(e.target.value)}
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white font-semibold outline-none focus:border-indigo-500"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400 ml-1 flex items-center gap-1">
                            <Music2 size={11} /> Suara
                        </label>
                        <div className="relative">
                            <select
                                value={reminderSound}
                                onChange={(e) => {
                                    setReminderSound(e.target.value as any);
                                    playSound(e.target.value as any);
                                }}
                                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl pl-3 pr-8 py-2 text-xs text-slate-900 dark:text-white font-semibold outline-none appearance-none focus:border-indigo-500"
                            >
                                <option value="ping">Ping</option>
                                <option value="orbit">Orbit</option>
                                <option value="system">System</option>
                            </select>
                            <Music2 size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );

    const renderForm = () => {
        switch (mode) {
            case 'transaction':
                return (
                    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                        {/* AI Badge */}
                        {txItems.length > 0 && (
                             <div className="bg-emerald-500/10 border border-emerald-500/30 p-3 rounded-xl flex items-center justify-between">
                                 <div className="flex items-center gap-2">
                                     <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                                     <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wide">AI Data Loaded</span>
                                 </div>
                                 <span className="text-[10px] text-emerald-500 font-mono">{txItems.length} Items</span>
                             </div>
                        )}

                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Merchant / Deskripsi</label>
                            <input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Indomaret, Gaji" className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white font-bold outline-none focus:border-indigo-500 transition-colors" />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Total</label>
                                <input type="number" value={subtitle} onChange={e => setSubtitle(e.target.value)} placeholder="0" className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white font-bold outline-none" />
                            </div>
                             <div className="space-y-1">
                                <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Tipe</label>
                                <div className="flex gap-2 h-[46px]">
                                    <button onClick={() => setSelectA('expense')} className={`flex-1 rounded-xl text-xs font-bold transition-all ${selectA==='expense' || !selectA ?'bg-rose-500 text-slate-900 dark:text-white':'bg-slate-800 text-slate-500'}`}>Keluar</button>
                                    <button onClick={() => setSelectA('income')} className={`flex-1 rounded-xl text-xs font-bold transition-all ${selectA==='income'?'bg-emerald-500 text-slate-900 dark:text-white':'bg-slate-800 text-slate-500'}`}>Masuk</button>
                                </div>
                            </div>
                        </div>

                        {/* ITEMS BREAKDOWN SECTION */}
                        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700/50">
                            <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1 flex items-center gap-2">
                                <ShoppingBag size={12}/> Rincian Barang (Opsional)
                            </label>
                            
                            {/* List Existing Items */}
                            <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar">
                                {txItems.map((item, idx) => (
                                    <div key={idx} className="flex justify-between items-center bg-slate-800/30 p-2 rounded-lg border border-slate-700/30">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-bold text-indigo-400 bg-indigo-500/10 px-1.5 rounded">{item.qty}x</span>
                                            <span className="text-xs text-slate-300">{item.name}</span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="text-xs font-mono text-slate-400">{new Intl.NumberFormat(user.language === 'Indonesian' ? 'id-ID' : 'en-US', { style: 'currency', currency: user.currency || 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(item.price)}</span>
                                            <button onClick={() => handleRemoveTxItem(idx)} className="text-slate-500 hover:text-rose-500"><Trash2 size={12}/></button>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Add New Item Input */}
                            <div className="flex gap-2">
                                <input value={newItemName} onChange={e => setNewItemName(e.target.value)} placeholder="Nama barang..." className="flex-[2] bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white outline-none" />
                                <input type="number" value={newItemPrice} onChange={e => setNewItemPrice(e.target.value)} placeholder="Harga..." className="flex-1 bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white outline-none" />
                                <button onClick={handleAddTxItem} className="p-2 bg-slate-700 hover:bg-indigo-600 text-slate-900 dark:text-white rounded-lg transition-colors"><Plus size={16}/></button>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Kategori</label>
                                <select value={selectB} onChange={e => setSelectB(e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white text-sm font-bold outline-none">
                                    <option value="food">Makanan</option>
                                    <option value="transport">Transport</option>
                                    <option value="bills">Tagihan</option>
                                    <option value="entertainment">Hiburan</option>
                                    <option value="other">Lainnya</option>
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Tanggal</label>
                                <input type="date" value={extra} onChange={e => setExtra(e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white font-bold outline-none" />
                            </div>
                        </div>
                    </div>
                );
            case 'routine':
                return (
                    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Nama Rutinitas</label>
                            <input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Minum 2L Air" className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white font-bold outline-none" />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Frekuensi</label>
                                <select value={selectA} onChange={e => setSelectA(e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white text-sm font-bold outline-none">
                                    <option value="daily">Harian</option>
                                    <option value="weekly">Mingguan</option>
                                    <option value="monthly">Bulanan</option>
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Kategori</label>
                                <select value={selectB} onChange={e => setSelectB(e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white text-sm font-bold outline-none">
                                    {sharedCategoryOptions.map((category) => (
                                        <option key={category.value} value={category.value}>{category.label}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Jadwal Hari (Opsional)</label>
                            <div className="flex justify-between gap-1">
                                {routineDayOptions.map((day) => (
                                    <button
                                        key={day.value}
                                        title={day.title}
                                        onClick={() => toggleDay(day.value)}
                                        className={`w-10 h-10 rounded-xl text-xs font-bold transition-all border ${selectedDays.includes(day.value) ? 'bg-indigo-600 border-indigo-600 text-slate-900 dark:text-white' : 'bg-slate-100 dark:bg-slate-800/50 border-slate-700 text-slate-500 hover:bg-slate-700'}`}
                                    >
                                        {day.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                );
            case 'task':
                return (
                    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Misi / Tugas</label>
                            <input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Selesaikan Laporan" className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white font-bold outline-none" />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Prioritas</label>
                                <select value={selectA} onChange={e => setSelectA(e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white text-sm font-bold outline-none">
                                    <option value="medium">Medium</option>
                                    <option value="high">High</option>
                                    <option value="low">Low</option>
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Kategori</label>
                                <select value={selectB} onChange={e => setSelectB(e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white text-sm font-bold outline-none">
                                    {sharedCategoryOptions.map((category) => (
                                        <option key={category.value} value={category.value}>{category.label}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <div className="space-y-1">
                             <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Tanggal Eksekusi</label>
                             <input type="date" value={extra} onChange={e => setExtra(e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white font-bold outline-none" />
                        </div>
                        <ReminderSection />
                    </div>
                );
            case 'class':
                return (
                    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Nama Mata Kuliah</label>
                            <input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Kalkulus" className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white font-bold outline-none" />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Ruangan</label>
                                <input value={subtitle} onChange={e => setSubtitle(e.target.value)} placeholder="e.g. B-204" className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white font-bold outline-none" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Jam</label>
                                <input type="time" value={extra} onChange={e => setExtra(e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white font-bold outline-none" />
                            </div>
                        </div>
                        <div className="space-y-1">
                             <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Hari</label>
                             <div className="grid grid-cols-7 gap-1">
                                {['Min','Sen','Sel','Rab','Kam','Jum','Sab'].map((d, i) => (
                                    <button key={d} onClick={() => setSelectA(i.toString())} className={`p-2 rounded-lg text-[10px] font-bold uppercase transition-all ${selectA === i.toString() ? 'bg-indigo-600 text-slate-900 dark:text-white' : 'bg-slate-800 text-slate-500'}`}>{d}</button>
                                ))}
                             </div>
                        </div>
                    </div>
                );
            case 'asset':
                return (
                    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Nama Aset / Simbol</label>
                            <input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. BTC, Emas" className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white font-bold outline-none" />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Jumlah</label>
                                <input type="number" value={subtitle} onChange={e => setSubtitle(e.target.value)} placeholder="0.0" className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white font-bold outline-none" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Harga</label>
                                <input type="number" value={extra} onChange={e => setExtra(e.target.value)} placeholder="0" className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white font-bold outline-none" />
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Tipe</label>
                            <div className="flex gap-2">
                                <button onClick={() => setSelectA('crypto')} className={`flex-1 py-2 rounded-xl text-xs font-bold ${selectA==='crypto'?'bg-orange-500 text-slate-900 dark:text-white':'bg-slate-800 text-slate-500'}`}>Crypto</button>
                                <button onClick={() => setSelectA('stock')} className={`flex-1 py-2 rounded-xl text-xs font-bold ${selectA==='stock'?'bg-blue-500 text-slate-900 dark:text-white':'bg-slate-800 text-slate-500'}`}>Saham</button>
                                <button onClick={() => setSelectA('other')} className={`flex-1 py-2 rounded-xl text-xs font-bold ${selectA==='other'?'bg-emerald-500 text-slate-900 dark:text-white':'bg-slate-800 text-slate-500'}`}>Lainnya</button>
                            </div>
                        </div>
                    </div>
                );
            case 'assignment':
                return (
                    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                        <div className="space-y-1">
                            <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Judul Tugas</label>
                            <input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Essay Akhir" className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white font-bold outline-none" />
                        </div>
                        <div className="space-y-1">
                             <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Subjek</label>
                             <input value={subtitle} onChange={e => setSubtitle(e.target.value)} placeholder="e.g. Sejarah" className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white font-bold outline-none" />
                        </div>
                        <div className="space-y-1">
                             <label className="text-[10px] uppercase font-black text-slate-400 tracking-widest ml-1">Deadline</label>
                             <input type="datetime-local" value={extra} onChange={e => setExtra(e.target.value)} className="w-full bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-xl px-4 py-3 text-slate-900 dark:text-white font-bold outline-none" />
                        </div>
                        <ReminderSection />
                    </div>
                );
            default: return null;
        }
    };

    return (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center sm:p-4 backdrop-blur-sm bg-black/40 animate-in fade-in duration-200">
            <div className="w-full max-w-lg bg-white dark:bg-[#0B0F19] sm:rounded-[2rem] rounded-t-[2rem] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                
                <div className="p-6 border-b border-slate-200 dark:border-white/5 flex justify-between items-center bg-slate-50 dark:bg-white/5">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-indigo-500 rounded-xl text-slate-900 dark:text-white shadow-lg shadow-indigo-500/30">
                            {mode === 'task' && <Zap size={20} />}
                            {mode === 'routine' && <Repeat size={20} />}
                            {mode === 'class' && <GraduationCap size={20} />}
                            {mode === 'assignment' && <Clock size={20} />}
                            {mode === 'asset' && <DollarSign size={20} />}
                            {mode === 'transaction' && <Wallet size={20} />}
                        </div>
                        <div>
                            <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">Command Center</h2>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Input Data Baru</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-colors text-slate-400 hover:text-slate-900 dark:text-white">
                        <X size={20} />
                    </button>
                </div>

                <div className="flex p-2 gap-2 overflow-x-auto border-b border-white/5 bg-slate-50 dark:bg-black/20 hide-scrollbar">
                    <button onClick={() => { playSound('click'); setMode('routine'); resetForm('routine'); }} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${mode==='routine'?'bg-white/10 text-slate-900 dark:text-white':'text-slate-500 hover:text-slate-300'}`}>Rutinitas</button>
                    <button onClick={() => { playSound('click'); setMode('task'); resetForm('task'); }} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${mode==='task'?'bg-white/10 text-slate-900 dark:text-white':'text-slate-500 hover:text-slate-300'}`}>Misi</button>
                    <button onClick={() => { playSound('click'); setMode('transaction'); resetForm('transaction'); }} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${mode==='transaction'?'bg-white/10 text-slate-900 dark:text-white':'text-slate-500 hover:text-slate-300'}`}>Keuangan</button>
                    <button onClick={() => { playSound('click'); setMode('class'); resetForm('class'); }} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${mode==='class'?'bg-white/10 text-slate-900 dark:text-white':'text-slate-500 hover:text-slate-300'}`}>Kelas</button>
                    <button onClick={() => { playSound('click'); setMode('assignment'); resetForm('assignment'); }} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${mode==='assignment'?'bg-white/10 text-slate-900 dark:text-white':'text-slate-500 hover:text-slate-300'}`}>Tugas</button>
                    <button onClick={() => { playSound('click'); setMode('asset'); resetForm('asset'); }} className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${mode==='asset'?'bg-white/10 text-slate-900 dark:text-white':'text-slate-500 hover:text-slate-300'}`}>Aset</button>
                </div>

                <div className="p-6 overflow-y-auto custom-scrollbar">
                    {/* CONTEXT BANNER */}
                    {contextInfo && (
                        <div className="mb-6 bg-indigo-500/10 border border-indigo-500/30 rounded-xl p-3 flex items-start gap-3 animate-in slide-in-from-top-2">
                            <Info size={16} className="text-indigo-400 mt-0.5 flex-shrink-0" />
                            <div>
                                <p className="text-[10px] font-bold text-indigo-300 uppercase tracking-wide">Context</p>
                                <p className="text-xs text-slate-900 dark:text-white font-medium leading-snug">{contextInfo}</p>
                            </div>
                        </div>
                    )}

                    {renderForm()}
                </div>

                <div className="p-4 border-t border-white/5 bg-slate-50 dark:bg-black/20">
                    <button onClick={handleSubmit} className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-slate-900 dark:text-white font-black rounded-xl shadow-lg shadow-indigo-600/20 active:scale-95 transition-all flex items-center justify-center gap-2">
                        <Save size={18} /> Simpan Data
                    </button>
                </div>
            </div>
        </div>
    );
};

export default CommandCenter;
