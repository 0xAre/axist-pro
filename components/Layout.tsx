
import React, { useState } from 'react';
import { NavigationTab, UserState } from '../types';
import {
  LayoutDashboard, BookOpen, CheckSquare, Compass, Wallet, Activity,
  Settings, Play, ShieldCheck, Sun, Moon,
  MoreHorizontal, X, Search, Music2, Cloud, HeartPulse, FolderKanban
} from 'lucide-react';
import { playSound } from '../services/sound';

interface Props {
  currentTab: NavigationTab;
  onTabChange: (tab: NavigationTab) => void;
  children: React.ReactNode;
  user?: UserState;
  onZenToggle: () => void;
  onThemeToggle: () => void;
}

const Layout: React.FC<Props> = ({ currentTab, onTabChange, children, user, onZenToggle, onThemeToggle }) => {
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const primaryTabs: { id: NavigationTab; icon: React.ReactNode; label: string }[] = [
    { id: 'dashboard', icon: <LayoutDashboard size={20} />, label: 'Home' },
    { id: 'academic', icon: <BookOpen size={20} />, label: 'School' },
    { id: 'daily', icon: <CheckSquare size={20} />, label: 'Daily' },
    { id: 'strategy', icon: <Compass size={20} />, label: 'Plan' },
  ];

  const secondaryTabs: { id: NavigationTab; icon: React.ReactNode; label: string }[] = [
    { id: 'finance', icon: <Wallet size={20} />, label: 'Money' },
    { id: 'projects', icon: <FolderKanban size={20} />, label: 'Projects' },
    { id: 'health', icon: <HeartPulse size={20} />, label: 'Health' },
    { id: 'analysis', icon: <Activity size={20} />, label: 'Analysis' },
    { id: 'music', icon: <Music2 size={20} />, label: 'Music' },
    { id: 'cloud', icon: <Cloud size={20} />, label: 'Cloud' },
    { id: 'settings', icon: <Settings size={20} />, label: 'Settings' },
  ];

    const tabletTabs: { id: NavigationTab; icon: React.ReactNode; label: string }[] = [
        { id: 'dashboard', icon: <LayoutDashboard size={18} />, label: 'Home' },
        { id: 'academic', icon: <BookOpen size={18} />, label: 'School' },
        { id: 'daily', icon: <CheckSquare size={18} />, label: 'Daily' },
        { id: 'strategy', icon: <Compass size={18} />, label: 'Plan' },
        { id: 'finance', icon: <Wallet size={18} />, label: 'Money' },
        { id: 'projects', icon: <FolderKanban size={18} />, label: 'Projects' },
        { id: 'health', icon: <HeartPulse size={18} />, label: 'Health' },
        { id: 'analysis', icon: <Activity size={18} />, label: 'Analysis' },
        { id: 'music', icon: <Music2 size={18} />, label: 'Music' },
        { id: 'cloud', icon: <Cloud size={18} />, label: 'Cloud' },
        { id: 'settings', icon: <Settings size={18} />, label: 'Settings' },
    ];

    const mobilePrimaryTabs: { id: NavigationTab; icon: React.ReactNode; label: string }[] = [
        { id: 'dashboard', icon: <LayoutDashboard size={20} />, label: 'Home' },
        { id: 'daily', icon: <CheckSquare size={20} />, label: 'Daily' },
        { id: 'academic', icon: <BookOpen size={20} />, label: 'School' },
        { id: 'finance', icon: <Wallet size={20} />, label: 'Money' },
        { id: 'analysis', icon: <Activity size={20} />, label: 'Analysis' },
    ];

    const mobileSecondaryTabs: { id: NavigationTab; icon: React.ReactNode; label: string }[] = [
        { id: 'strategy', icon: <Compass size={20} />, label: 'Plan' },
        { id: 'projects', icon: <FolderKanban size={20} />, label: 'Projects' },
        { id: 'health', icon: <HeartPulse size={20} />, label: 'Health' },
        { id: 'music', icon: <Music2 size={20} />, label: 'Music' },
        { id: 'cloud', icon: <Cloud size={20} />, label: 'Cloud' },
        { id: 'settings', icon: <Settings size={20} />, label: 'Settings' },
    ];

  const handleTabClick = (tabId: NavigationTab) => {
      playSound('click');
      onTabChange(tabId);
      setIsMoreOpen(false); // Close drawer if a tab is clicked
  };

  const consistency = user ? Math.min(100, Math.round((user.streak / 30) * 100)) : 0;
  const isDark = user?.theme === 'dark';

  return (
    <div className="h-screen w-full flex bg-slate-50 dark:bg-[#020617] text-slate-900 dark:text-slate-100 font-sans overflow-hidden transition-colors duration-300">
      
      {/* DESKTOP SIDEBAR (Hidden on Mobile) */}
    <aside id="nav-sidebar" className="w-72 h-full flex flex-col border-r border-slate-200 dark:border-white/5 bg-white dark:bg-[#0f172a] relative z-20 hidden xl:flex transition-colors duration-300 shadow-xl dark:shadow-none flex-shrink-0">
        {/* Brand */}
        <div className="p-8 pb-4">
            <div className="flex items-center gap-3 mb-8 cursor-pointer group" onClick={() => handleTabClick('dashboard')}>
                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/30 group-hover:rotate-12 transition-transform">
                    <ShieldCheck size={22} className="text-white" />
                </div>
                <div>
                    <h1 className="font-black text-xl tracking-tight leading-none text-slate-900 dark:text-white">AXIST <span className="text-indigo-600 dark:text-indigo-400 italic">Pro</span></h1>
                    <p className="text-[9px] text-slate-500 font-black uppercase tracking-widest mt-0.5">Life OS v2.0</p>
                </div>
            </div>

            {/* Profile Widget */}
            {user && (
                <div className="p-5 bg-slate-50 dark:bg-slate-800/50 rounded-[1.5rem] border border-slate-200 dark:border-white/5 mb-4 transition-all hover:border-indigo-200 dark:hover:border-indigo-900/50 group">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="relative">
                            <img 
                                src={`https://api.dicebear.com/7.x/${user.avatarCollection}/svg?seed=${user.avatar}`} 
                                alt="Profile" 
                                className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-700 shadow-sm border-2 border-white dark:border-slate-600"
                            />
                            <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 border-2 border-white dark:border-slate-800 rounded-full"></div>
                        </div>
                        <div className="overflow-hidden">
                            <p className="font-bold text-sm text-slate-900 dark:text-white truncate">{user.name}</p>
                            <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-black uppercase tracking-wider truncate">{user.rank}</p>
                        </div>
                    </div>
                    <div>
                        <div className="flex justify-between text-[9px] font-black text-slate-400 dark:text-slate-500 mb-1.5 uppercase tracking-wide">
                            <span>Consistency</span>
                            <span className="text-indigo-600 dark:text-indigo-400">{consistency}%</span>
                        </div>
                        <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div 
                                className="h-full bg-indigo-600 rounded-full transition-all duration-1000 ease-out shadow-[0_0_10px_rgba(79,70,229,0.4)]" 
                                style={{ width: `${consistency}%` }}
                            ></div>
                        </div>
                    </div>
                </div>
            )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-6 space-y-1 custom-scrollbar">
            {[...primaryTabs, ...secondaryTabs].map((tab) => {
                const isActive = currentTab === tab.id;
                return (
                    <button
                        key={tab.id}
                        id={`nav-item-${tab.id}`}
                        onClick={() => handleTabClick(tab.id)}
                        className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-xs font-bold transition-all duration-200 group relative overflow-hidden ${
                            isActive 
                            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25' 
                            : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-indigo-600 dark:hover:text-white'
                        }`}
                    >
                        {isActive && <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-indigo-600"></div>}
                        <span className={`relative z-10 ${isActive ? 'text-white' : 'group-hover:scale-110 transition-transform'}`}>{tab.icon}</span>
                        <span className="relative z-10">{tab.label}</span>
                        {isActive && <div className="absolute right-4 w-1.5 h-1.5 rounded-full bg-white animate-pulse"></div>}
                    </button>
                );
            })}
        </nav>

        {/* Footer / Toggle */}
        <div className="p-6 border-t border-slate-200 dark:border-white/5">
            <div className="flex gap-2">
                <button onClick={() => { playSound('click'); onZenToggle(); }} className="flex-1 py-3 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all shadow-lg flex items-center justify-center gap-2">
                    <Play size={12} fill="currentColor" /> Zen Mode
                </button>
                <button onClick={() => { playSound('click'); onThemeToggle(); }} className="p-3 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl hover:text-indigo-600 dark:hover:text-white transition-all active:scale-95">
                    {isDark ? <Sun size={16} /> : <Moon size={16} />}
                </button>
            </div>
        </div>
      </aside>

      {/* TABLET TOP NAVIGATION */}
      <div className="hidden md:flex xl:hidden fixed top-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#0f172a]/95 backdrop-blur-lg border-b border-slate-200 dark:border-white/10 px-3 items-center gap-2">
          <div className="flex-1 overflow-x-auto hide-scrollbar">
              <div className="flex items-center gap-2 min-w-max pr-3">
                  {tabletTabs.map((tab) => {
                      const isActive = currentTab === tab.id;
                      return (
                          <button
                              key={tab.id}
                              onClick={() => handleTabClick(tab.id)}
                              className={`h-10 px-3 rounded-xl border flex items-center gap-2 text-xs font-bold whitespace-nowrap transition-all ${isActive ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700'}`}
                          >
                              {tab.icon}
                              <span>{tab.label}</span>
                          </button>
                      );
                  })}
              </div>
          </div>
          <button onClick={() => { playSound('click'); onZenToggle(); }} className="h-10 px-3 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5">
              <Play size={11} fill="currentColor" /> Zen
          </button>
          <button onClick={() => { playSound('click'); onThemeToggle(); }} className="h-10 w-10 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl hover:text-indigo-600 dark:hover:text-white transition-all active:scale-95 flex items-center justify-center">
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
      </div>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="fixed bottom-0 left-0 right-0 h-16 bg-white/90 dark:bg-[#0f172a]/95 backdrop-blur-lg border-t border-slate-200 dark:border-white/10 z-50 flex md:hidden items-center justify-start gap-2 overflow-x-auto hide-scrollbar px-3 pb-[env(safe-area-inset-bottom)]">
          {mobilePrimaryTabs.map((tab) => {
              const isActive = currentTab === tab.id;
              return (
                  <button
                    key={tab.id}
                    onClick={() => handleTabClick(tab.id)}
                    className={`min-w-[70px] p-1 rounded-xl flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`}
                  >
                      {React.cloneElement(tab.icon as React.ReactElement<any>, { size: 24, strokeWidth: isActive ? 2.5 : 2 })}
                      <span className={`text-[10px] ${isActive ? 'font-bold' : 'font-medium'} hidden xs:block`}>{tab.label}</span>
                  </button>
              )
          })}
          {/* More Tab */}
          <button 
            onClick={() => { playSound('click'); setIsMoreOpen(true); }}
                        className={`min-w-[70px] p-1 rounded-xl flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${isMoreOpen || mobileSecondaryTabs.some(t => t.id === currentTab) ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`}
          >
              <MoreHorizontal size={24} strokeWidth={2} />
              <span className="text-[10px] font-medium hidden xs:block">More</span>
          </button>
      </nav>

      {/* MORE DRAWER (Mobile Overlay) */}
      {isMoreOpen && (
          <div className="fixed inset-0 z-[60] flex flex-col justify-end md:hidden">
              <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setIsMoreOpen(false)}></div>
              <div className="bg-white dark:bg-[#0f172a] rounded-t-[2rem] p-6 pb-24 relative animate-in slide-in-from-bottom-full duration-300 shadow-2xl border-t border-slate-200 dark:border-white/10">
                  <div className="w-12 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto mb-6"></div>
                  
                  {/* Search */}
                  <div className="bg-slate-100 dark:bg-slate-800 rounded-xl p-3 flex items-center gap-3 mb-6">
                      <Search size={18} className="text-slate-400" />
                      <input type="text" placeholder="Search features..." className="bg-transparent outline-none text-sm font-bold w-full" />
                  </div>

                  {/* Secondary Tabs Grid */}
                  <div className="grid grid-cols-2 gap-4 mb-8">
                      {mobileSecondaryTabs.map(tab => (
                          <button 
                            key={tab.id}
                            onClick={() => handleTabClick(tab.id)}
                            className={`p-4 rounded-2xl flex flex-col items-center gap-2 border transition-all active:scale-95 ${currentTab === tab.id ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'}`}
                          >
                              {React.cloneElement(tab.icon as React.ReactElement<any>, { size: 28 })}
                              <span className="text-xs font-bold">{tab.label}</span>
                          </button>
                      ))}
                  </div>

                  {/* Mobile Profile & Toggles */}
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 border border-slate-200 dark:border-white/5">
                      <div className="flex items-center gap-4 mb-4">
                          <img src={`https://api.dicebear.com/7.x/${user?.avatarCollection}/svg?seed=${user?.avatar}`} alt="Profile" className="w-12 h-12 rounded-xl bg-white dark:bg-slate-700 shadow-sm" />
                          <div className="flex-1">
                              <p className="font-bold text-sm">{user?.name}</p>
                              <p className="text-[10px] text-indigo-500 font-black uppercase">{user?.rank}</p>
                          </div>
                      </div>
                      <div className="flex gap-2">
                          <button onClick={() => { onZenToggle(); setIsMoreOpen(false); }} className="flex-1 py-3 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-black uppercase tracking-wide flex items-center justify-center gap-2">
                              <Play size={14} fill="currentColor"/> Zen Mode
                          </button>
                          <button onClick={onThemeToggle} className="p-3 bg-white dark:bg-slate-700 rounded-xl border border-slate-200 dark:border-slate-600 transition-all active:scale-95">
                              {isDark ? <Sun size={18} /> : <Moon size={18} />}
                          </button>
                      </div>
                  </div>
              </div>
          </div>
      )}

      {/* --- MAIN CONTENT AREA (FIXED) --- */}
      {/* Perubahan: 
          1. Menghapus padding (p-*) dari <main>
          2. Menghapus div pembungkus yang membatasi lebar (max-w-*)
          3. Langsung render children di dalam container full-width/height
      */}
      <main className="flex-1 h-full overflow-hidden flex flex-col relative bg-slate-50 dark:bg-[#020617] pb-20 md:pb-0 pt-0 md:pt-16 xl:pt-0">
          <div className="w-full h-full flex flex-col overflow-hidden">
              {children}
          </div>
      </main>

    </div>
  );
};

export default Layout;
