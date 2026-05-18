import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, signInWithGoogle, logout as firebaseLogout } from './lib/firebase';
import { userService, expenseService } from './lib/services';
import { UserProfile, Expense, CATEGORIES, CATEGORY_COLORS, CURRENCIES } from './types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend 
} from 'recharts';
import { 
  Wallet, Plus, Trash2, LogOut, TrendingDown, 
  ChevronRight, Calendar as CalendarIcon, PieChart as PieChartIcon, 
  Settings as SettingsIcon, BrainCircuit, Loader2, Sparkles, AlertCircle, RefreshCw,
  Edit2
} from 'lucide-react';
import { format, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';

// UI Components
import { Button } from './components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from './components/ui/card';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from './components/ui/dialog';
import { Calendar } from './components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from './components/ui/popover';
import { cn } from './lib/utils';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddingExpense, setIsAddingExpense] = useState(false);
  const [isEditingExpense, setIsEditingExpense] = useState(false);
  const [isViewingHistory, setIsViewingHistory] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [aiTips, setAiTips] = useState<string[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);

  // Form states
  const [newExpense, setNewExpense] = useState({
    amount: '',
    category: 'Others',
    description: '',
    date: new Date()
  });

  const [editForm, setEditForm] = useState({
    amount: '',
    category: 'Others',
    description: '',
    date: new Date()
  });
  const [planningMonth, setPlanningMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [planningBudget, setPlanningBudget] = useState('');
  const [viewingMonth, setViewingMonth] = useState(format(new Date(), 'yyyy-MM'));

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        let p = await userService.getProfile(u.uid);
        if (!p) {
          p = await userService.createProfile(u);
        }
        setProfile(p);

        const unsubExpenses = expenseService.subscribeToExpenses(u.uid, (data) => {
          setExpenses(data);
          setLoading(false);
        });
        return () => unsubExpenses();
      } else {
        setProfile(null);
        setExpenses([]);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleAddExpense = async () => {
    if (!user || !newExpense.amount) return;

    await expenseService.addExpense({
      userId: user.uid,
      amount: parseFloat(newExpense.amount),
      category: newExpense.category,
      description: newExpense.description || '',
      date: newExpense.date,
    });

    setNewExpense({ amount: '', category: 'Others', description: '', date: new Date() });
    setIsAddingExpense(false);
  };

  const handleStartEdit = (expense: Expense) => {
    setEditingExpense(expense);
    setEditForm({
      amount: expense.amount.toString(),
      category: expense.category,
      description: expense.description,
      date: expense.date.toDate ? expense.date.toDate() : new Date(expense.date)
    });
    setIsEditingExpense(true);
  };

  const handleUpdateExpense = async () => {
    if (!editingExpense || !editForm.amount) return;

    await expenseService.updateExpense(editingExpense.id, {
      amount: parseFloat(editForm.amount),
      category: editForm.category,
      description: editForm.description,
      date: editForm.date
    });

    setIsEditingExpense(false);
    setEditingExpense(null);
  };

  const handleUpdateCurrency = async (newCurrency: string) => {
    if (!user) return;
    await userService.updateCurrency(user.uid, newCurrency);
    setProfile(prev => prev ? { ...prev, currency: newCurrency } : null);
  };

  const handleUpdateMonthlyBudget = async () => {
    if (!user || !planningBudget) return;
    const budget = parseFloat(planningBudget);
    if (isNaN(budget)) return;
    await userService.updateMonthlyBudget(user.uid, planningMonth, budget);
    setProfile(prev => {
      if (!prev) return null;
      return {
        ...prev,
        budgets: {
          ...(prev.budgets || {}),
          [planningMonth]: budget
        }
      };
    });
    setPlanningBudget('');
  };

  const viewingDate = new Date(viewingMonth + '-02');
  const currentMonthKey = viewingMonth;
  const currentMonthBudget = profile?.budgets?.[currentMonthKey] ?? 0;

  const currentMonthExpenses = expenses.filter(e => {
    const d = e.date.toDate ? e.date.toDate() : new Date(e.date);
    return isWithinInterval(d, {
      start: startOfMonth(viewingDate),
      end: endOfMonth(viewingDate)
    });
  });

  const totalSpent = currentMonthExpenses.reduce((acc, curr) => acc + curr.amount, 0);
  const remainingBudget = currentMonthBudget - totalSpent;
  const budgetPercentage = currentMonthBudget 
    ? Math.min((totalSpent / currentMonthBudget) * 100, 100) 
    : 0;

  const expensesByCategory = CATEGORIES.map(cat => ({
    name: cat,
    value: currentMonthExpenses.filter(e => e.category === cat).reduce((acc, curr) => acc + curr.amount, 0)
  })).filter(item => item.value > 0);

  const dailySpending = Array.from({ length: 31 }, (_, i) => {
    const date = startOfMonth(viewingDate);
    date.setDate(i + 1);
    if (date > endOfMonth(viewingDate)) return null;
    const dayStr = format(date, 'dd');
    const amount = expenses.filter(e => {
       const d = e.date.toDate ? e.date.toDate() : new Date(e.date);
       return format(d, 'yyyy-MM-dd') === format(date, 'yyyy-MM-dd');
    }).reduce((acc, curr) => acc + curr.amount, 0);
    return { name: dayStr, amount };
  }).filter((item): item is { name: string; amount: number } => item !== null);

  const isCurrentMonth = viewingMonth === format(new Date(), 'yyyy-MM');
  const daysInMonthCount = dailySpending.length;
  const daysPassed = isCurrentMonth ? new Date().getDate() : daysInMonthCount;
  const daysRemaining = isCurrentMonth ? Math.max(1, daysInMonthCount - daysPassed) : 0; // Days left including today if current

  const fetchAiTips = async () => {
    if (expenses.length === 0) return;
    setIsAiLoading(true);
    try {
      // In a real app, this would call /api/gemini/tips
      // For this sandbox, I'll simulate the call assuming the server.ts handles it or I'll just use a mock for now
      // Actually the prompt says "Gemini API key must still remain server-side".
      // I'll create a server-side route in server.ts later.
      const response = await fetch('/api/tips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          expenses: currentMonthExpenses, 
          budget: currentMonthBudget,
          currency: profile?.currency || '$'
        })
      });
      const data = await response.json();
      setAiTips(data.tips);
    } catch (e) {
      console.error(e);
    } finally {
      setIsAiLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#f8f9fa]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#f8f9fa] flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full"
        >
          <Card className="border-none shadow-xl bg-white/80 backdrop-blur-md">
            <CardHeader className="text-center space-y-4">
               <div className="mx-auto w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg transform -rotate-6">
                <Wallet className="w-8 h-8 text-white" />
              </div>
              <div className="space-y-2">
                <CardTitle className="text-3xl font-bold tracking-tight">BudgetBuddy</CardTitle>
                <CardDescription className="text-base">
                  Effortless expense tracking and budget planning powered by AI.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={signInWithGoogle}
                className="w-full h-12 text-lg font-medium bg-blue-600 hover:bg-blue-700 transition-all duration-300 shadow-md"
              >
                Sign in with Google
              </Button>
            </CardContent>
            <div className="p-6 pt-0 text-center text-xs text-gray-500 uppercase tracking-widest font-semibold opacity-60">
              Start your financial journey today
            </div>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F4F7] text-[#1A1C1E] font-sans">
      {/* Header Section */}
      <header className="max-w-7xl mx-auto px-6 py-6 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#3B82F6] rounded-xl flex items-center justify-center shadow-lg transform -rotate-3 hover:rotate-0 transition-transform">
            <Wallet className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">BudgetBuddy</h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center bg-white border border-gray-200 rounded-full px-2 py-1 gap-2 shadow-sm">
            <Select value={viewingMonth} onValueChange={setViewingMonth}>
              <SelectTrigger className="h-8 border-none bg-transparent focus:ring-0 text-sm font-medium text-gray-500 w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 24 }, (_, i) => {
                  const d = new Date();
                  d.setMonth(d.getMonth() - 12 + i);
                  const key = format(d, 'yyyy-MM');
                  return (
                    <SelectItem key={key} value={key}>{format(d, 'MMMM yyyy')}</SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            <div className="w-px h-4 bg-gray-200"></div>
            <img src={user.photoURL || ''} alt="" className="w-6 h-6 rounded-full" />
          </div>
          <Button variant="ghost" size="icon" className="rounded-full bg-white border border-gray-200" onClick={() => firebaseLogout()}>
            <LogOut className="w-4 h-4 text-gray-500" />
          </Button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 pb-12">
        {/* Main Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          
          {/* Main Remaining Budget Card */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="md:col-span-8 lg:row-span-2 bg-white rounded-[32px] border border-gray-200 p-8 flex flex-col justify-between shadow-sm min-h-[300px]"
          >
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.2em]">Remaining Budget</p>
              <h2 className={cn(
                "text-6xl font-black mt-2 tracking-tighter",
                remainingBudget < 0 ? "text-red-500" : "text-gray-900"
              )}>
                {remainingBudget < 0 ? '-' : ''}{profile?.currency || '$'}{Math.abs(remainingBudget).toLocaleString()}
                <span className="text-2xl text-gray-400 font-normal ml-2">.00</span>
              </h2>
            </div>
            <div className="space-y-4">
               <div className="flex justify-between items-end">
                  <div className="space-y-1">
                    <p className="text-sm text-gray-500 font-medium">Spent so far: <span className="font-bold text-gray-900">{profile?.currency || '$'}{totalSpent.toLocaleString()}</span></p>
                    <p className="text-xs text-gray-400 font-medium italic">
                      Total Budget for this month: <span className="font-bold text-gray-600">{profile?.currency || '$'}{currentMonthBudget.toLocaleString()}</span>
                    </p>
                  </div>
                  <span className="text-sm font-bold bg-blue-50 text-blue-600 px-3 py-1 rounded-full border border-blue-100">
                    {budgetPercentage.toFixed(0)}% Utilized
                  </span>
               </div>
               <div className="w-full h-4 bg-gray-100 rounded-full overflow-hidden border border-gray-200/50">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${budgetPercentage}%` }}
                  className={cn(
                    "h-full rounded-full transition-all duration-1000",
                    budgetPercentage > 90 ? "bg-red-500" : "bg-[#3B82F6]"
                  )}
                />
              </div>
            </div>
          </motion.div>

          {/* Quick Entry Card */}
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="md:col-span-4 lg:row-span-2 bg-[#1A1C1E] rounded-[32px] p-6 text-white flex flex-col justify-between shadow-xl"
          >
            <div>
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#3B82F6]" />
                Quick Entry
              </h3>
              <div className="space-y-4">
                <div className="bg-white/5 rounded-2xl p-4 border border-white/10 space-y-1">
                  <Label className="text-[10px] uppercase tracking-widest text-white/40">Amount</Label>
                  <Input 
                    type="number" 
                    placeholder="0.00" 
                    className="bg-transparent border-none p-0 h-auto text-2xl font-mono focus-visible:ring-0 placeholder:text-white/20"
                    value={newExpense.amount}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={(e) => setNewExpense({...newExpense, amount: e.target.value})}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
                    <Label className="text-[10px] uppercase tracking-widest text-white/40 mb-1 block">Category</Label>
                    <Select value={newExpense.category} onValueChange={(v) => setNewExpense({...newExpense, category: v})}>
                      <SelectTrigger className="bg-transparent border-none p-0 h-auto text-sm focus:ring-0">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                   <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
                    <Label className="text-[10px] uppercase tracking-widest text-white/40 mb-1 block">Date</Label>
                    <Popover>
                      <PopoverTrigger className="text-sm font-medium hover:text-[#3B82F6] transition-colors">
                        {format(newExpense.date, "MMM dd")}
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={newExpense.date}
                          onSelect={(d) => d && setNewExpense({...newExpense, date: d})}
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
                <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
                  <Input 
                    placeholder="Brief description..." 
                    className="bg-transparent border-none p-0 h-auto text-sm focus-visible:ring-0 placeholder:text-white/20"
                    value={newExpense.description}
                    onChange={(e) => setNewExpense({...newExpense, description: e.target.value})}
                  />
                </div>
              </div>
            </div>
            <Button 
              onClick={handleAddExpense}
              className="w-full bg-[#3B82F6] hover:bg-blue-600 h-14 rounded-2xl font-bold mt-4 shadow-lg shadow-blue-500/20 transition-all active:scale-95"
            >
              Save Transaction
            </Button>
          </motion.div>

          {/* Daily Feed Card */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="md:col-span-4 lg:row-span-4 bg-white rounded-[32px] border border-gray-200 p-6 flex flex-col min-h-[400px] shadow-sm"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold">Recent Activity</h3>
              <div className="bg-gray-100 p-1.5 rounded-lg">
                <CalendarIcon className="w-4 h-4 text-gray-400" />
              </div>
            </div>
            <div className="flex-grow space-y-6 overflow-y-auto pr-2 custom-scrollbar">
              <AnimatePresence>
                {currentMonthExpenses.slice(0, 7).map((e) => (
                  <motion.div 
                    key={e.id}
                    layout
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3">
                      <div 
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shadow-sm border border-black/5"
                        style={{ backgroundColor: `${CATEGORY_COLORS[e.category] || '#CBD5E1'}20` }}
                      >
                        {e.category === 'Food' ? '🍱' : e.category === 'Transport' ? '🚗' : e.category === 'Utilities' ? '⚡' : e.category === 'Entertainment' ? '🎬' : e.category === 'Health' ? '🏥' : e.category === 'Shopping' ? '🛍️' : '📦'}
                      </div>
                      <div>
                        <p className="text-sm font-bold group-hover:text-[#3B82F6] transition-colors">{e.description || e.category}</p>
                        <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wider">
                          {e.category} • {format(e.date.toDate ? e.date.toDate() : new Date(e.date), 'MMM dd')}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                       <p className="font-bold text-sm text-red-500">-{profile?.currency || '$'}{e.amount.toLocaleString()}</p>
                       <div className="flex gap-1 justify-end md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                         <button 
                          onClick={() => handleStartEdit(e)} 
                          className="p-1.5 text-gray-400 hover:text-blue-500 transition-colors rounded-lg hover:bg-blue-50/50"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => expenseService.deleteExpense(e.id)} 
                          className="p-1.5 text-gray-400 hover:text-red-500 transition-colors rounded-lg hover:bg-red-50/50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                       </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              {expenses.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-2 opacity-50">
                  <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
                    <TrendingDown className="w-6 h-6 text-gray-300" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-widest">No expenses yet</p>
                </div>
              )}
            </div>
            <div className="mt-6 pt-4 border-t border-gray-100">
               <button 
                onClick={() => setIsViewingHistory(true)}
                className="w-full text-center text-sm font-bold text-gray-400 hover:text-gray-900 transition-colors"
               >
                 View History Detail
               </button>
            </div>
          </motion.div>

          {/* Charts / Habits Card */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="md:col-span-5 lg:row-span-4 bg-white rounded-[32px] border border-gray-200 p-6 flex flex-col min-h-[400px] shadow-sm"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-lg font-bold">Spending Habits</h3>
              <PieChartIcon className="w-5 h-5 text-gray-300" />
            </div>
            <p className="text-sm text-gray-400 mb-8 font-medium">Daily transaction volume for the last 30 days.</p>
            
            <div className="flex-grow w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailySpending.slice(-14)}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.1} />
                  <XAxis dataKey="name" fontSize={10} axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontWeight: 600}} />
                  <YAxis hide />
                  <Tooltip 
                    cursor={{fill: '#f8fafc', radius: 4}}
                    content={({active, payload}) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-gray-900 text-white p-2 rounded-lg text-[10px] font-bold shadow-xl border border-white/10">
                            {profile?.currency || '$'}{payload[0].value}
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="amount" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4">
               <div className="bg-[#F8FAFC] rounded-2xl p-4 border border-gray-100">
                 <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Daily Avg</p>
                 <p className="text-xl font-bold">{profile?.currency || '$'}{(totalSpent / Math.max(1, daysPassed)).toFixed(2)}</p>
               </div>
               <div className="bg-[#F8FAFC] rounded-2xl p-4 border border-gray-100">
                 <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest mb-1">Top Cat</p>
                 <p className="text-xl font-bold truncate">
                   {expensesByCategory.length > 0 
                     ? expensesByCategory.sort((a,b) => b.value - a.value)[0].name
                     : "None"}
                 </p>
               </div>
            </div>
          </motion.div>

          {/* AI Advisor / Budget Card */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="md:col-span-3 lg:row-span-4 bg-[#F0F9FF] rounded-[32px] border border-[#BAE6FD] p-6 flex flex-col min-h-[400px] shadow-sm"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-[#0369A1]">AI Advisor</h3>
              <div className="flex items-center gap-2">
                {aiTips.length > 0 && !isAiLoading && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8 rounded-full text-blue-500 hover:bg-blue-100/50 transition-transform active:rotate-180 duration-500"
                    onClick={fetchAiTips}
                    title="Get new advice"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                )}
                <Sparkles className="w-5 h-5 text-[#0EA5E9]" />
              </div>
            </div>
            
            <div className="flex-grow space-y-4">
              {isAiLoading ? (
                <div className="h-full flex flex-col items-center justify-center space-y-4 py-8">
                  <div className="w-12 h-12 rounded-2xl bg-white border border-blue-100 flex items-center justify-center animate-pulse">
                    <BrainCircuit className="w-6 h-6 text-blue-400" />
                  </div>
                  <p className="text-xs font-bold text-blue-300 uppercase tracking-widest animate-pulse">Analyzing Habits...</p>
                </div>
              ) : aiTips.length > 0 ? (
                <div className="space-y-3">
                  {aiTips.map((tip, i) => (
                     <motion.div 
                      key={i}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="bg-white rounded-2xl p-3 text-xs leading-relaxed text-[#0C4A6E] border border-blue-100 shadow-sm"
                     >
                       {tip}
                     </motion.div>
                  ))}
                </div>
              ) : (
                <div className="py-4 text-center cursor-pointer group" onClick={fetchAiTips}>
                   <div className="w-16 h-16 bg-white rounded-[24px] border border-blue-100 mx-auto flex items-center justify-center mb-4 group-hover:scale-105 transition-transform shadow-sm">
                      <BrainCircuit className="w-8 h-8 text-blue-500" />
                   </div>
                   <p className="text-[10px] font-black uppercase text-blue-400 tracking-widest group-hover:text-blue-600">Get Smart Advice</p>
                </div>
              )}
            </div>

            <div className="mt-8 pt-6 border-t border-blue-100/50 space-y-4">
               <div>
                 <div className="flex justify-between text-[10px] font-black text-blue-900 uppercase tracking-widest mb-2">
                   <span>{isCurrentMonth ? 'Safety Margin' : 'Monthly Performance'}</span>
                   <span className={remainingBudget < 0 ? 'text-red-500' : 'text-blue-500'}>
                    {isCurrentMonth 
                      ? `${profile?.currency || '$'}${Math.max(0, remainingBudget / Math.max(1, daysRemaining)).toFixed(2)}/day`
                      : remainingBudget < 0 ? 'Over Budget' : 'Under Budget'}
                   </span>
                 </div>
                 <div className="w-full h-1.5 bg-white rounded-full overflow-hidden border border-blue-50">
                    <div className="w-[75%] h-full bg-blue-400"></div>
                 </div>
               </div>
               
                <div className="bg-white/50 rounded-2xl p-4 border border-blue-100 space-y-4">
                  <div>
                    <Label className="text-[10px] font-black uppercase text-blue-400 tracking-widest block mb-2">Currency</Label>
                    <Select value={profile?.currency || '$'} onValueChange={handleUpdateCurrency}>
                      <SelectTrigger className="h-8 bg-white border-blue-50 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCIES.map(c => (
                          <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="pt-2 border-t border-blue-100/50">
                    <Label className="text-[10px] font-black uppercase text-blue-400 tracking-widest block mb-2">Monthly Budget Planning</Label>
                    <div className="space-y-2">
                      <Select value={planningMonth} onValueChange={setPlanningMonth}>
                        <SelectTrigger className="h-8 bg-white border-blue-50 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 6 }, (_, i) => {
                            const d = new Date();
                            d.setMonth(d.getMonth() + i);
                            const key = format(d, 'yyyy-MM');
                            return (
                              <SelectItem key={key} value={key}>{format(d, 'MMMM yyyy')}</SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                      <div className="flex gap-2">
                        <Input 
                          placeholder={profile?.budgets?.[planningMonth] ? `Current: ${profile.budgets[planningMonth]}` : "Set Budget"} 
                          className="h-8 bg-white text-xs border-blue-50 focus-visible:ring-blue-200"
                          value={planningBudget}
                          onChange={(e) => setPlanningBudget(e.target.value)}
                        />
                        <Button size="sm" className="h-8 bg-emerald-500 hover:bg-emerald-600 text-[10px] font-bold" onClick={handleUpdateMonthlyBudget}>SAVE</Button>
                      </div>
                    </div>
                  </div>
               </div>
            </div>
          </motion.div>

        </div>
      </main>

      <footer className="max-w-7xl mx-auto px-6 py-12 text-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-px h-12 bg-gradient-to-b from-transparent to-gray-200"></div>
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-gray-300">
            Powered by Gemini AI • Balanced 2026
          </p>
        </div>
      </footer>

      {/* Edit Dialog */}
      <Dialog open={isEditingExpense} onOpenChange={setIsEditingExpense}>
        <DialogContent className="sm:max-w-[425px] bg-[#1A1C1E] text-white border-white/10 rounded-[32px]">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Edit2 className="w-5 h-5 text-[#3B82F6]" />
              Edit Transaction
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-white/5 rounded-2xl p-4 border border-white/10 space-y-1">
              <Label className="text-[10px] uppercase tracking-widest text-white/40">Amount</Label>
              <Input 
                type="number" 
                placeholder="0.00" 
                className="bg-transparent border-none p-0 h-auto text-2xl font-mono focus-visible:ring-0 placeholder:text-white/20 text-white"
                value={editForm.amount}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) => setEditForm({...editForm, amount: e.target.value})}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
                <Label className="text-[10px] uppercase tracking-widest text-white/40 mb-1 block">Category</Label>
                <Select value={editForm.category} onValueChange={(v) => setEditForm({...editForm, category: v})}>
                  <SelectTrigger className="bg-transparent border-none p-0 h-auto text-sm focus:ring-0 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#2A2D31] border-white/10 text-white">
                    {CATEGORIES.map(cat => <SelectItem key={cat} value={cat} className="hover:bg-white/10 focus:bg-white/10">{cat}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
                <Label className="text-[10px] uppercase tracking-widest text-white/40 mb-1 block">Date</Label>
                <Popover>
                  <PopoverTrigger className="text-sm font-medium hover:text-[#3B82F6] transition-colors">
                    {format(editForm.date, "MMM dd, yyyy")}
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-white/10 bg-[#1A1C1E]">
                    <Calendar
                      mode="single"
                      selected={editForm.date}
                      onSelect={(d) => d && setEditForm({...editForm, date: d})}
                      className="bg-[#1A1C1E] text-white"
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
            <div className="bg-white/5 rounded-2xl p-3 border border-white/10">
              <Input 
                placeholder="Brief description..." 
                className="bg-transparent border-none p-0 h-auto text-sm focus-visible:ring-0 placeholder:text-white/20 text-white"
                value={editForm.description}
                onChange={(e) => setEditForm({...editForm, description: e.target.value})}
              />
            </div>
          </div>
          <DialogFooter>
            <Button 
              onClick={handleUpdateExpense}
              className="w-full bg-[#3B82F6] hover:bg-blue-600 h-14 rounded-2xl font-bold shadow-lg shadow-blue-500/20 transition-all active:scale-95 text-white"
            >
              Update Transaction
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* History Detail Dialog */}
      <Dialog open={isViewingHistory} onOpenChange={setIsViewingHistory}>
        <DialogContent className="sm:max-w-[700px] max-h-[80vh] overflow-hidden flex flex-col bg-white rounded-[32px] p-0 border-none shadow-2xl">
          <DialogHeader className="p-8 pb-4">
            <DialogTitle className="text-2xl font-black tracking-tight flex items-center justify-between">
              <div>
                <span>Transaction History</span>
                <p className="text-sm font-medium text-gray-400 mt-1">{format(viewingDate, 'MMMM yyyy')}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Total Spent</p>
                <p className="text-xl text-red-500">-{profile?.currency || '$'}{totalSpent.toLocaleString()}</p>
              </div>
            </DialogTitle>
          </DialogHeader>
          
          <div className="flex-grow overflow-y-auto px-8 pb-8 custom-scrollbar">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent border-gray-100">
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-gray-400">Date</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-gray-400">Category</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-gray-400">Description</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-gray-400 text-right">Amount</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-gray-400 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentMonthExpenses.map((e) => (
                  <TableRow key={e.id} className="hover:bg-gray-50/50 border-gray-50 transition-colors group">
                    <TableCell className="text-xs font-medium text-gray-500">
                      {format(e.date.toDate ? e.date.toDate() : new Date(e.date), 'MMM dd')}
                    </TableCell>
                    <TableCell>
                      <span 
                        className="text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider"
                        style={{ 
                          backgroundColor: `${CATEGORY_COLORS[e.category] || '#CBD5E1'}20`,
                          color: CATEGORY_COLORS[e.category] || '#64748b'
                        }}
                      >
                        {e.category}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm font-bold text-gray-900">
                      {e.description || e.category}
                    </TableCell>
                    <TableCell className="text-sm font-bold text-red-500 text-right">
                      -{profile?.currency || '$'}{e.amount.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-gray-400 hover:text-blue-500 hover:bg-blue-50" onClick={() => { handleStartEdit(e); setIsViewingHistory(false); }}>
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-gray-400 hover:text-red-500 hover:bg-red-50" onClick={() => expenseService.deleteExpense(e.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {currentMonthExpenses.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 text-gray-400 text-xs font-bold uppercase tracking-widest">
                      No transactions in this period
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
