
import React, { useState } from 'react';
import { Alarm, AlarmSettings } from '../types';
import { X, Plus, Trash2, Bell, Volume2, Clock, Check, Settings as SettingsIcon, Save } from 'lucide-react';
import { playSound } from '../services/sound';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    alarms: Alarm[];
    settings: AlarmSettings;
    onSaveAlarms: (alarms: Alarm[]) => void;
    onSaveSettings: (settings: AlarmSettings) => void;
}

const AlarmManager: React.FC<Props> = ({ 
    isOpen, onClose, alarms, settings, onSaveAlarms, onSaveSettings 
}) => {
    const [view, setView] = useState<'list' | 'add' | 'settings'>('list');
    
    // New Alarm State
    const [newTime, setNewTime] = useState('07:00');
    const [newLabel, setNewLabel] = useState('Wake Up');
    
    // Settings State
    const [localSettings, setLocalSettings] = useState<AlarmSettings>(settings || {
        volume: 80,
        snoozeDuration: 5,
        autoDismiss: 0,
        vibrate: true,
        quietHours: {
            enabled: false,
            start: '22:00',
            end: '07:00',
            allowHighPriority: true
        },
        notificationBatching: {
            enabled: true,
            windowMinutes: 10,
            maxItemsPerDigest: 5
        }
    });

    if (!isOpen) return null;

    const handleAddAlarm = () => {
        const alarm: Alarm = {
            id: Date.now().toString(),
            time: newTime,
            label: newLabel,
            active: true,
            repeat: 'daily',
            customDays: [],
            ringtone: 'classic_bell',
            isCustomRingtone: false
        };
        onSaveAlarms([...alarms, alarm]);
        setView('list');
        playSound('success');
    };

    const toggleAlarm = (id: string) => {
        const updated = alarms.map(a => a.id === id ? { ...a, active: !a.active } : a);
        onSaveAlarms(updated);
        playSound('click');
    };

    const deleteAlarm = (id: string) => {
        const updated = alarms.filter(a => a.id !== id);
        onSaveAlarms(updated);
        playSound('click');
    };

    const saveSettings = () => {
        onSaveSettings(localSettings);
        setView('list');
        playSound('success');
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col max-h-[80vh]">
                {/* Header */}
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-900">
                    <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                        <Clock size={20} className="text-indigo-500"/> 
                        {view === 'list' ? 'Alarms' : view === 'add' ? 'New Alarm' : 'Settings'}
                    </h2>
                    <div className="flex gap-2">
                        {view === 'list' && (
                            <button onClick={() => setView('settings')} className="p-2 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-full transition-colors">
                                <SettingsIcon size={18} className="text-slate-500"/>
                            </button>
                        )}
                        <button onClick={onClose} className="p-2 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-full transition-colors">
                            <X size={18} className="text-slate-500"/>
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="p-4 overflow-y-auto custom-scrollbar">
                    {view === 'list' && (
                        <div className="space-y-3">
                            {alarms.map(alarm => (
                                <div key={alarm.id} className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700">
                                    <div>
                                        <h3 className={`text-2xl font-black ${alarm.active ? 'text-slate-900 dark:text-white' : 'text-slate-400'}`}>{alarm.time}</h3>
                                        <p className="text-xs font-bold text-slate-500">{alarm.label}</p>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <button 
                                            onClick={() => toggleAlarm(alarm.id)}
                                            className={`w-12 h-6 rounded-full relative transition-colors ${alarm.active ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}
                                        >
                                            <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${alarm.active ? 'left-7' : 'left-1'}`}></div>
                                        </button>
                                        <button onClick={() => deleteAlarm(alarm.id)} className="text-slate-400 hover:text-rose-500 transition-colors">
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                            {alarms.length === 0 && (
                                <div className="text-center py-8 text-slate-400 text-sm font-medium">No alarms set.</div>
                            )}
                            <button onClick={() => setView('add')} className="w-full py-4 mt-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-500/20 active:scale-95">
                                <Plus size={20} /> Add Alarm
                            </button>
                        </div>
                    )}

                    {view === 'add' && (
                        <div className="space-y-6">
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Time</label>
                                <input type="time" value={newTime} onChange={e => setNewTime(e.target.value)} className="w-full p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl text-3xl font-black text-center outline-none focus:ring-2 ring-indigo-500 text-slate-900 dark:text-white" />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Label</label>
                                <input type="text" value={newLabel} onChange={e => setNewLabel(e.target.value)} className="w-full p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl font-bold outline-none focus:ring-2 ring-indigo-500 text-slate-900 dark:text-white" />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button onClick={() => setView('list')} className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">Cancel</button>
                                <button onClick={handleAddAlarm} className="flex-1 py-3 bg-indigo-600 text-white font-bold rounded-xl shadow-lg hover:bg-indigo-500 transition-colors">Save</button>
                            </div>
                        </div>
                    )}

                    {view === 'settings' && (
                        <div className="space-y-6">
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2"><Volume2 size={14}/> Volume ({localSettings.volume}%)</label>
                                <input 
                                    type="range" min="0" max="100" 
                                    value={localSettings.volume} 
                                    onChange={e => setLocalSettings({...localSettings, volume: parseInt(e.target.value)})}
                                    className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600" 
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Snooze Duration (min)</label>
                                <select 
                                    value={localSettings.snoozeDuration}
                                    onChange={e => setLocalSettings({...localSettings, snoozeDuration: parseInt(e.target.value)})}
                                    className="w-full p-3 bg-slate-100 dark:bg-slate-800 rounded-xl font-bold outline-none text-slate-900 dark:text-white"
                                >
                                    <option value="5">5 Minutes</option>
                                    <option value="10">10 Minutes</option>
                                    <option value="15">15 Minutes</option>
                                </select>
                            </div>

                            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Quiet Hours</label>
                                    <button
                                        onClick={() => setLocalSettings({
                                            ...localSettings,
                                            quietHours: {
                                                enabled: !localSettings.quietHours?.enabled,
                                                start: localSettings.quietHours?.start || '22:00',
                                                end: localSettings.quietHours?.end || '07:00',
                                                allowHighPriority: localSettings.quietHours?.allowHighPriority ?? true
                                            }
                                        })}
                                        className={`w-12 h-6 rounded-full relative transition-colors ${(localSettings.quietHours?.enabled) ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}
                                    >
                                        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${(localSettings.quietHours?.enabled) ? 'left-7' : 'left-1'}`}></div>
                                    </button>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                        <label className="text-[10px] uppercase font-bold text-slate-400">Start</label>
                                        <input
                                            type="time"
                                            value={localSettings.quietHours?.start || '22:00'}
                                            onChange={e => setLocalSettings({
                                                ...localSettings,
                                                quietHours: {
                                                    enabled: localSettings.quietHours?.enabled || false,
                                                    start: e.target.value,
                                                    end: localSettings.quietHours?.end || '07:00',
                                                    allowHighPriority: localSettings.quietHours?.allowHighPriority ?? true
                                                }
                                            })}
                                            className="w-full p-3 bg-slate-100 dark:bg-slate-800 rounded-xl font-semibold text-slate-900 dark:text-white"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[10px] uppercase font-bold text-slate-400">End</label>
                                        <input
                                            type="time"
                                            value={localSettings.quietHours?.end || '07:00'}
                                            onChange={e => setLocalSettings({
                                                ...localSettings,
                                                quietHours: {
                                                    enabled: localSettings.quietHours?.enabled || false,
                                                    start: localSettings.quietHours?.start || '22:00',
                                                    end: e.target.value,
                                                    allowHighPriority: localSettings.quietHours?.allowHighPriority ?? true
                                                }
                                            })}
                                            className="w-full p-3 bg-slate-100 dark:bg-slate-800 rounded-xl font-semibold text-slate-900 dark:text-white"
                                        />
                                    </div>
                                </div>

                                <label className="flex items-center gap-2 text-xs text-slate-500 font-semibold">
                                    <input
                                        type="checkbox"
                                        checked={localSettings.quietHours?.allowHighPriority ?? true}
                                        onChange={e => setLocalSettings({
                                            ...localSettings,
                                            quietHours: {
                                                enabled: localSettings.quietHours?.enabled || false,
                                                start: localSettings.quietHours?.start || '22:00',
                                                end: localSettings.quietHours?.end || '07:00',
                                                allowHighPriority: e.target.checked
                                            }
                                        })}
                                        className="accent-indigo-600"
                                    />
                                    Allow high-priority reminders during quiet hours
                                </label>
                            </div>

                            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Batch Reminders</label>
                                    <button
                                        onClick={() => setLocalSettings({
                                            ...localSettings,
                                            notificationBatching: {
                                                enabled: !(localSettings.notificationBatching?.enabled),
                                                windowMinutes: localSettings.notificationBatching?.windowMinutes || 10,
                                                maxItemsPerDigest: localSettings.notificationBatching?.maxItemsPerDigest || 5
                                            }
                                        })}
                                        className={`w-12 h-6 rounded-full relative transition-colors ${(localSettings.notificationBatching?.enabled) ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}
                                    >
                                        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${(localSettings.notificationBatching?.enabled) ? 'left-7' : 'left-1'}`}></div>
                                    </button>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-[10px] uppercase font-bold text-slate-400">Digest Window</label>
                                    <select
                                        value={localSettings.notificationBatching?.windowMinutes || 10}
                                        onChange={e => setLocalSettings({
                                            ...localSettings,
                                            notificationBatching: {
                                                enabled: localSettings.notificationBatching?.enabled ?? true,
                                                windowMinutes: parseInt(e.target.value),
                                                maxItemsPerDigest: localSettings.notificationBatching?.maxItemsPerDigest || 5
                                            }
                                        })}
                                        className="w-full p-3 bg-slate-100 dark:bg-slate-800 rounded-xl font-semibold text-slate-900 dark:text-white"
                                    >
                                        <option value="5">Every 5 minutes</option>
                                        <option value="10">Every 10 minutes</option>
                                        <option value="15">Every 15 minutes</option>
                                        <option value="30">Every 30 minutes</option>
                                    </select>
                                </div>
                            </div>
                            <div className="flex gap-3 pt-4">
                                <button onClick={() => setView('list')} className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">Cancel</button>
                                <button onClick={saveSettings} className="flex-1 py-3 bg-indigo-600 text-white font-bold rounded-xl shadow-lg hover:bg-indigo-500 transition-colors">Save Changes</button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AlarmManager;
