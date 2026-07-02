import React, { useState, useRef, useEffect, useMemo } from 'react';
import { AppData, Asset, Transaction } from '../types';
import { analyzeReceipt } from '../services/gemini';
import { 
    TrendingUp, TrendingDown, Briefcase, Plus, Trash2, Wallet, 
    Receipt, ArrowUpRight, ArrowDownLeft, ScanLine, Camera, X, 
    Loader2, ArrowRight, Building2, Coins, PiggyBank, LineChart,
    CreditCard, RefreshCw, Smartphone, DollarSign, PieChart,
    History, Layers, ShieldCheck, Banknote, Target, Upload, FileText, 
    ChevronDown, ChevronUp, ShoppingBag
} from 'lucide-react';
import { playSound } from '../services/sound';
import { getFinanceSummary, getRecentTransactions } from '../selectors/finance';

interface Props {
  data: AppData;
  onOpenCommand: (mode: 'asset' | 'transaction', initialData?: any) => void;
  onDelete: (type: 'asset' | 'transaction', id: string) => void;
}

interface ExtendedTransaction extends Transaction {
    items?: { name: string; qty: number; price: number }[];
}

const Finance: React.FC<Props> = ({ data, onOpenCommand, onDelete }) => {
  // --- STATE ---
  const [activeTab, setActiveTab] = useState<'history' | 'portfolio'>('history');
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null); 
  
  // Camera & AI State
  const [scanning, setScanning] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Setup Wizard State
  const [wizardStep, setWizardStep] = useState<number>(0); 
  const [wizardCash, setWizardCash] = useState<string>('');

  // --- FINANCIAL CALCULATIONS ---
    const monthlyBudget = 5000000;
    const {
        assetValue,
        totalIncome,
        totalExpense,
        cashBalance,
        netWorth,
        incomeRatio,
        expenseRatio,
    } = useMemo(() => getFinanceSummary(data, monthlyBudget), [data]);
    const recentTransactions = useMemo(() => getRecentTransactions(data.transactions, 10), [data.transactions]);

  // --- FILE UPLOAD LOGIC ---
  const handleUploadTrigger = () => {
      fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setScanning(true); 
      setCameraActive(false);
      setAnalyzing(true);
      playSound('click');

      try {
          const base64Data = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.readAsDataURL(file);
              reader.onload = () => resolve(reader.result as string);
              reader.onerror = error => reject(error);
          });

          // PANGGIL AI BENERAN (HAPUS MOCK DATA)
          const result = await analyzeReceipt(base64Data);
          
          setAnalyzing(false);
          setScanning(false);

          if (result) {
              playSound('success');
              // Format data agar sesuai dengan CommandCenter
              const transactionData = {
                  title: result.merchant,
                  amount: result.amount,
                  date: result.date,
                  category: result.category,
                  type: 'expense', // Asumsi struk belanja = pengeluaran
                  items: result.items // Array item dari AI
              };
              onOpenCommand('transaction', transactionData);
          } else {
              alert("AI gagal membaca struk. Pastikan gambar jelas.");
          }
      } catch (error) {
          console.error("File processing error:", error);
          setAnalyzing(false);
          setScanning(false);
          alert("Gagal memproses file.");
      } finally {
          if (fileInputRef.current) fileInputRef.current.value = '';
      }
  };

  // --- CAMERA LOGIC ---
  const startCamera = async () => {
    if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
    }

    setScanning(true);
    setCameraActive(true);
    playSound('click');

    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: 'environment' } 
        });
        streamRef.current = stream;
        setTimeout(() => {
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                videoRef.current.play().catch(e => console.error("Play error:", e));
            }
        }, 300);
    } catch (err) {
        console.warn("Camera fallback:", err);
        try {
             const stream = await navigator.mediaDevices.getUserMedia({ video: true });
             streamRef.current = stream;
             setTimeout(() => {
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    videoRef.current.play();
                }
            }, 300);
        } catch (finalErr) {
            closeOverlay();
            alert("Kamera tidak dapat diakses.");
        }
    }
  };

  const closeOverlay = () => {
      if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
          streamRef.current = null;
      }
      setScanning(false);
      setCameraActive(false);
      setAnalyzing(false);
  };

  const captureAndAnalyze = async () => {
      if (!videoRef.current) return;
      playSound('alarm');
      setAnalyzing(true);

      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
          ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
          const base64Image = canvas.toDataURL('image/jpeg', 0.8);
          
          if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
          }
          setCameraActive(false); 

          // PANGGIL AI BENERAN
          try {
              const result = await analyzeReceipt(base64Image);
              setAnalyzing(false);
              setScanning(false);

              if (result) {
                  playSound('success');
                  const transactionData = {
                      title: result.merchant,
                      amount: result.amount,
                      date: result.date,
                      category: result.category,
                      type: 'expense',
                      items: result.items
                  };
                  onOpenCommand('transaction', transactionData);
              } else {
                  alert("AI gagal membaca struk.");
              }
          } catch (e) {
              setAnalyzing(false);
              setScanning(false);
              alert("Error connection to AI");
          }
      }
  };

  useEffect(() => {
      return () => {
          if (streamRef.current) {
              streamRef.current.getTracks().forEach(track => track.stop());
          }
      };
  }, []);

  const handleWizardSave = () => {
      if (wizardCash) {
          onOpenCommand('transaction', { 
              title: 'Initial Deposit', 
              amount: parseInt(wizardCash.replace(/\D/g,'')), 
              type: 'income', 
              category: 'other' 
          });
      }
      setWizardStep(0);
  };

  const toggleTxDetail = (id: string) => {
      playSound('click');
      setExpandedTxId(expandedTxId === id ? null : id);
  };

  return (
    <div className="w-full h-full flex flex-col p-6 overflow-hidden bg-slate-50 dark:bg-[#0B0F19] animate-in fade-in duration-500 relative">
      
      {/* HIDDEN FILE INPUT */}
      <input 
          type="file" 
          ref={fileInputRef} 
          className="hidden" 
          accept="image/*,.pdf" 
          onChange={handleFileChange} 
      />

      {/* 1. SETUP WIZARD */}
      {wizardStep > 0 && (
          <div className="fixed inset-0 z-[250] bg-black/50 flex items-center justify-center p-6 backdrop-blur-sm animate-in fade-in">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-8 rounded-2xl max-w-md w-full relative shadow-2xl">
                  <button onClick={() => setWizardStep(0)} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"><X size={20}/></button>
                  <div className="text-center space-y-6">
                      <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400">
                          <Wallet size={32} />
                      </div>
                      <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Set Opening Balance</h3>
                      <p className="text-slate-500 text-sm">Enter your current available cash.</p>
                      <input 
                        autoFocus
                        type="number" 
                        placeholder="0" 
                        value={wizardCash} 
                        onChange={(e) => setWizardCash(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 text-2xl font-semibold text-center text-slate-900 dark:text-white focus:ring-2 ring-emerald-500 outline-none"
                      />
                      <button onClick={handleWizardSave} className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-sm transition-colors active:scale-95">
                          Save Balance
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* 2. UNIVERSAL SCANNING OVERLAY */}
      {scanning && (
          <div className="fixed inset-0 z-[200] bg-black flex flex-col items-center justify-center">
              <div className="relative w-full h-full flex flex-col">
                  {cameraActive && !analyzing && (
                      <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover opacity-80"></video>
                  )}
                  
                  <div className="absolute inset-0 flex flex-col justify-between p-6 z-10">
                      <div className="flex justify-between items-start">
                          <div className="px-4 py-2 bg-black/50 backdrop-blur-md border border-emerald-500/30 rounded-lg text-emerald-400 text-xs font-black uppercase tracking-widest flex items-center gap-2">
                              <ScanLine size={14} className="animate-pulse"/>
                              {analyzing ? 'AI Analyzing...' : 'Scanning Target'}
                          </div>
                          <button onClick={closeOverlay} className="p-3 bg-black/50 text-white rounded-full backdrop-blur-md hover:bg-rose-500/50 transition-colors">
                              <X size={24} />
                          </button>
                      </div>
                      
                      {analyzing && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm z-20">
                              <div className="relative">
                                  <div className="w-24 h-24 border-4 border-emerald-500/30 rounded-full animate-ping absolute inset-0"></div>
                                  <div className="w-24 h-24 bg-slate-900 rounded-full flex items-center justify-center relative border border-emerald-500">
                                      <Loader2 size={48} className="text-emerald-500 animate-spin" />
                                  </div>
                              </div>
                              <p className="text-emerald-400 font-mono text-sm animate-pulse tracking-widest mt-8">READING RECEIPT...</p>
                              <p className="text-slate-500 text-xs mt-2">Extracting items & prices</p>
                          </div>
                      )}

                      {cameraActive && !analyzing && (
                          <>
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80%] aspect-[3/4] pointer-events-none">
                                <div className="absolute inset-0 border-2 border-white/20 rounded-2xl"></div>
                                <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-emerald-500/50 shadow-[0_0_20px_rgba(16,185,129,0.8)] animate-scan"></div>
                            </div>
                            <div className="flex justify-center pb-12">
                                <button 
                                    onClick={captureAndAnalyze} 
                                    className="w-20 h-20 rounded-full border-4 border-white/50 flex items-center justify-center bg-white/10 backdrop-blur-md hover:bg-white/30 hover:scale-105 active:scale-95 transition-all shadow-2xl"
                                >
                                    <div className="w-16 h-16 bg-white rounded-full"></div>
                                </button>
                            </div>
                          </>
                      )}
                  </div>
              </div>
          </div>
      )}

      {/* 3. HEADER */}
      <header className="flex-none flex justify-between items-end gap-6 mb-6">
        <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center shadow-sm">
                <Wallet size={24} className="text-white" />
            </div>
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    Finance
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">Track cash flow, assets, and spending health</p>
            </div>
        </div>
        <div className="flex gap-2">
            <button onClick={() => setWizardStep(1)} className="px-4 py-2 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 rounded-xl text-sm font-semibold transition-all active:scale-95 shadow-sm border border-slate-200 dark:border-slate-700 hover:text-emerald-600 dark:hover:text-emerald-400" title="Set opening balance">
                <RefreshCw size={16} />
            </button>
        </div>
      </header>

      {/* 4. MAIN GRID */}
    <div className="flex-1 min-h-0 grid grid-cols-12 gap-5">

        {/* LEFT COLUMN: CONTROLS */}
        <div className="col-span-12 lg:col-span-4 flex flex-col gap-5 h-full overflow-y-auto custom-scrollbar pr-2">
            
            {/* Wallet Summary */}
            <div className="flex-none bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                        <ShieldCheck size={18} />
                        <span className="text-xs font-semibold uppercase tracking-wide">Financial Overview</span>
                    </div>
                    <CreditCard size={18} className="text-slate-400" />
                </div>
                <p className="text-xs text-slate-500 mb-1">Net Worth</p>
                <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
                    {new Intl.NumberFormat(data.user.language === 'Indonesian' ? 'id-ID' : 'en-US', { style: 'currency', currency: data.user.currency || 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(netWorth)}
                </h2>
                <div className="grid grid-cols-2 gap-3 mt-5">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3">
                        <p className="text-[11px] text-slate-500">Cash</p>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {new Intl.NumberFormat(data.user.language === 'Indonesian' ? 'id-ID' : 'en-US', { style: 'currency', currency: data.user.currency || 'IDR', notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(cashBalance)}
                        </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3">
                        <p className="text-[11px] text-slate-500">Assets</p>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {new Intl.NumberFormat(data.user.language === 'Indonesian' ? 'id-ID' : 'en-US', { style: 'currency', currency: data.user.currency || 'IDR', notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(assetValue)}
                        </p>
                    </div>
                </div>
            </div>

            {/* Quick Operations (2x2 Grid) */}
            <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col justify-center">
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4 text-center">Quick Actions</h3>
                <div className="grid grid-cols-2 gap-3 h-full">
                    <button onClick={startCamera} className="p-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold flex flex-col items-center justify-center gap-2 shadow-sm transition-all active:scale-95">
                        <Camera size={22} /> <span className="text-[11px]">Scan Receipt</span>
                    </button>
                    <button onClick={handleUploadTrigger} className="p-4 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl font-semibold flex flex-col items-center justify-center gap-2 border border-slate-200 dark:border-slate-700 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 hover:text-indigo-600 transition-all active:scale-95">
                        <Upload size={22} /> <span className="text-[11px]">Upload File</span>
                    </button>
                    <button onClick={() => onOpenCommand('transaction')} className="p-4 bg-emerald-50 dark:bg-emerald-900/10 text-emerald-600 dark:text-emerald-400 rounded-xl font-semibold flex flex-col items-center justify-center gap-2 border border-emerald-100 dark:border-emerald-500/20 hover:bg-emerald-100 transition-all active:scale-95">
                        <Banknote size={22} /> <span className="text-[11px]">Add Cash</span>
                    </button>
                    <button onClick={() => onOpenCommand('asset')} className="p-4 bg-amber-50 dark:bg-amber-900/10 text-amber-600 dark:text-amber-400 rounded-xl font-semibold flex flex-col items-center justify-center gap-2 border border-amber-100 dark:border-amber-500/20 hover:bg-amber-100 transition-all active:scale-95">
                        <Briefcase size={22} /> <span className="text-[11px]">Add Asset</span>
                    </button>
                </div>
            </div>
        </div>

        {/* RIGHT COLUMN: DATA */}
        <div className="col-span-12 lg:col-span-8 flex flex-col gap-5 h-full">
            
            {/* Analytics Header */}
            <div className="flex-none h-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col relative overflow-hidden">
                <div className="flex justify-between items-start mb-6 z-10 relative">
                    <div>
                        <h3 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2"><PieChart size={18} className="text-indigo-500"/> Cash Flow Overview</h3>
                        <p className="text-xs text-slate-500 mt-1">Income vs expense performance</p>
                    </div>
                    <div className="flex items-center gap-4 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-100 dark:border-slate-700">
                        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-500"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> In: {incomeRatio.toFixed(0)}%</div>
                        <div className="w-px h-3 bg-slate-300 dark:bg-slate-600"></div>
                        <div className="flex items-center gap-2 text-xs font-semibold text-rose-500"><span className="w-2 h-2 rounded-full bg-rose-500"></span> Out: {expenseRatio.toFixed(0)}%</div>
                    </div>
                </div>
                <div className="flex-1 flex flex-col justify-center gap-6 z-10 relative">
                    <div className="space-y-2">
                        <div className="flex justify-between text-xs font-semibold"><span className="text-slate-500">Total Income</span><span className="text-emerald-600 dark:text-emerald-400">{new Intl.NumberFormat(data.user.language === 'Indonesian' ? 'id-ID' : 'en-US', { style: 'currency', currency: data.user.currency || 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(totalIncome)}</span></div>
                        <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-emerald-500 rounded-full transition-all duration-1000 ease-out" style={{ width: `${Math.min(100, (totalIncome / (Math.max(totalIncome, totalExpense) || 1)) * 100)}%` }}></div></div>
                    </div>
                    <div className="space-y-2">
                        <div className="flex justify-between text-xs font-semibold"><span className="text-slate-500">Total Expenses</span><span className="text-rose-600 dark:text-rose-400">{new Intl.NumberFormat(data.user.language === 'Indonesian' ? 'id-ID' : 'en-US', { style: 'currency', currency: data.user.currency || 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(totalExpense)}</span></div>
                        <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-rose-500 rounded-full transition-all duration-1000 ease-out" style={{ width: `${Math.min(100, (totalExpense / (Math.max(totalIncome, totalExpense) || 1)) * 100)}%` }}></div></div>
                    </div>
                </div>
            </div>

            {/* LEDGER & TABS */}
            <div className="flex-1 min-h-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col relative overflow-hidden">
                <div className="flex gap-6 border-b border-slate-100 dark:border-slate-800 pb-4 mb-4 flex-none z-10">
                    <button onClick={() => { setActiveTab('history'); playSound('click'); }} className={`text-xs font-semibold uppercase tracking-wide pb-4 -mb-4.5 border-b-2 transition-all flex items-center gap-2 ${activeTab === 'history' ? 'text-indigo-600 dark:text-indigo-400 border-indigo-500' : 'text-slate-400 border-transparent hover:text-slate-600'}`}><History size={14} /> Transactions</button>
                    <button onClick={() => { setActiveTab('portfolio'); playSound('click'); }} className={`text-xs font-semibold uppercase tracking-wide pb-4 -mb-4.5 border-b-2 transition-all flex items-center gap-2 ${activeTab === 'portfolio' ? 'text-amber-600 dark:text-amber-400 border-amber-500' : 'text-slate-400 border-transparent hover:text-slate-600'}`}><Layers size={14} /> Portfolio</button>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 relative z-10">
                    {/* MODE 1: HISTORY (Expandable) */}
                    {activeTab === 'history' && (
                        <div className="space-y-3">
                            {recentTransactions.length === 0 ? (
                                <div className="h-40 flex flex-col items-center justify-center text-slate-400 opacity-60"><Receipt size={32} className="mb-2" /><span className="text-xs">No transactions recorded.</span></div>
                            ) : (
                                recentTransactions.map((t: ExtendedTransaction) => (
                                    <div key={t.id} className="bg-white dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800 transition-all shadow-sm">
                                        <div 
                                            className="flex items-center justify-between p-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors rounded-2xl"
                                            onClick={() => t.items && toggleTxDetail(t.id)}
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md ${t.type === 'income' ? 'bg-emerald-500' : 'bg-rose-500'}`}>
                                                    {t.type === 'income' ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                                                </div>
                                                <div>
                                                    <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                                        {t.title}
                                                        {t.items && <span className="text-[9px] bg-indigo-100 dark:bg-indigo-900 text-indigo-600 dark:text-indigo-300 px-1.5 py-0.5 rounded font-black uppercase tracking-wider">Detail</span>}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wide">{t.category} • {new Date(t.date).toLocaleDateString(data.user.language === 'Indonesian' ? 'id-ID' : 'en-US')}</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <div className="text-right">
                                                    <p className={`text-sm font-bold font-mono ${t.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'}`}>
                                                        {t.type === 'income' ? '+' : '-'} {new Intl.NumberFormat(data.user.language === 'Indonesian' ? 'id-ID' : 'en-US', { style: 'currency', currency: data.user.currency || 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(t.amount)}
                                                    </p>
                                                </div>
                                                {t.items && (
                                                    <div className={`transition-transform duration-300 ${expandedTxId === t.id ? 'rotate-180' : ''}`}>
                                                        <ChevronDown size={16} className="text-slate-400" />
                                                    </div>
                                                )}
                                                <button onClick={(e) => { e.stopPropagation(); onDelete('transaction', t.id); }} className="p-2 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg text-slate-400 hover:text-rose-500 transition-colors"><Trash2 size={14}/></button>
                                            </div>
                                        </div>

                                        {expandedTxId === t.id && t.items && (
                                            <div className="px-4 pb-4 pt-0 animate-in slide-in-from-top-2 fade-in duration-200">
                                                <div className="bg-slate-50 dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-700">
                                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1"><ShoppingBag size={10}/> Item Details</p>
                                                    <div className="space-y-2">
                                                        {t.items.map((item, idx) => (
                                                            <div key={idx} className="flex justify-between text-xs border-b border-slate-200 dark:border-slate-800 last:border-0 pb-1 last:pb-0">
                                                                <span className="text-slate-700 dark:text-slate-300 font-medium">
                                                                    <span className="font-bold text-indigo-500 mr-2">{item.qty}x</span> 
                                                                    {item.name}
                                                                </span>
                                                                <span className="font-mono text-slate-500">{new Intl.NumberFormat(data.user.language === 'Indonesian' ? 'id-ID' : 'en-US', { style: 'currency', currency: data.user.currency || 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(item.price)}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {/* MODE 2: PORTFOLIO */}
                    {activeTab === 'portfolio' && (
                        <div className="grid grid-cols-2 gap-3">
                            {data.assets.length === 0 ? (
                                <div className="col-span-2 h-40 flex flex-col items-center justify-center text-slate-400 opacity-60"><Briefcase size={32} className="mb-2" /><span className="text-xs">No assets in vault.</span></div>
                            ) : (
                                data.assets.map(asset => {
                                    const profit = (asset.currentPrice - asset.entryPrice) / asset.entryPrice * 100;
                                    const totalVal = asset.amount * asset.currentPrice;
                                    return (
                                        <div key={asset.id} className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-amber-500/50 transition-all group relative">
                                            <button onClick={() => onDelete('asset', asset.id)} className="absolute top-2 right-2 p-1.5 text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={12}/></button>
                                            <div className="flex items-center gap-2 mb-3">
                                                <span className="text-[10px] font-black bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded uppercase">{asset.type}</span>
                                                <span className="text-xs font-bold text-slate-900 dark:text-white">{asset.symbol}</span>
                                            </div>
                                            <div>
                                                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Value</p>
                                                <p className="text-lg font-black text-slate-900 dark:text-white">{new Intl.NumberFormat(data.user.language === 'Indonesian' ? 'id-ID' : 'en-US', { style: 'currency', currency: data.user.currency || 'IDR', notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(totalVal)}</p>
                                                <p className={`text-[10px] font-bold ${profit >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>{profit >= 0 ? '▲' : '▼'} {profit.toFixed(2)}% P/L</p>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>

      </div>
    </div>
  );
};

export default Finance;