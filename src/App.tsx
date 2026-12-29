import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, signInWithGoogle, logout as firebaseLogout } from './lib/firebase';
import { userService, expenseService } from './lib/services';
import { UserProfile, Expense, CATEGORIES, CATEGORY_COLORS, CURRENCIES, PaySchedule } from './types';
import { getCurrentPeriod, DatePeriod, getRecentPeriods } from './lib/periodUtils';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend 
} from 'recharts';
import { 
  Wallet, Plus, Trash2, LogOut, TrendingDown, 
  ChevronRight, Calendar as CalendarIcon, PieChart as PieChartIcon, 
  Settings as SettingsIcon, Loader2, AlertCircle, RefreshCw,
  Edit2, HelpCircle
} from 'lucide-react';
import { format, startOfMonth, endOfMonth, isWithinInterval, addDays, differenceInDays, isAfter } from 'date-fns';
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
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(0);
  const [isTourMinimized, setIsTourMinimized] = useState(false);

  useEffect(() => {
    if (user) {
      const completed = localStorage.getItem('budgetbuddy_onboarding_completed');
      if (completed !== 'true') {
        setIsOnboardingOpen(true);
        setOnboardingStep(0);
      }
    }
  }, [user]);

  useEffect(() => {
    if (isOnboardingOpen) {
      const idMap = [
        "tour-remaining-budget",
        "tour-quick-entry",
        "tour-recent-activity",
        "tour-spending-habits",
        "tour-settings-cycle"
      ];
      const targetId = idMap[onboardingStep];
      if (targetId) {
        const timer = setTimeout(() => {
          const el = document.getElementById(targetId);
          if (el) {
            const isMobile = window.innerWidth < 768;
            el.scrollIntoView({ 
              behavior: 'smooth', 
              block: isMobile ? 'start' : 'center',
              inline: 'nearest'
            });
          }
        }, 80);
        return () => clearTimeout(timer);
      }
    }
  }, [onboardingStep, isOnboardingOpen]);

  const handleSkipOnboarding = () => {
    localStorage.setItem('budgetbuddy_onboarding_completed', 'true');
    setIsOnboardingOpen(false);
  };

  const handleNextOnboarding = () => {
    if (onboardingStep < 4) {
      setOnboardingStep(prev => prev + 1);
    } else {
      localStorage.setItem('budgetbuddy_onboarding_completed', 'true');
      setIsOnboardingOpen(false);
    }
  };

  const handlePrevOnboarding = () => {
    if (onboardingStep > 0) {
      setOnboardingStep(prev => prev - 1);
    }
  };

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
  const [planningPeriodId, setPlanningPeriodId] = useState('');
  const [planningBudget, setPlanningBudget] = useState('');
  const [viewingPeriodId, setViewingPeriodId] = useState('');
  const [isSettingPaySchedule, setIsSettingPaySchedule] = useState(false);
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [payScheduleForm, setPayScheduleForm] = useState<{
    paySchedule: PaySchedule;
    payDays: string;
    biWeeklyStart: Date;
  }>({
    paySchedule: 'Monthly',
    payDays: '1',
    biWeeklyStart: new Date()
  });

  const availablePeriods = getRecentPeriods(profile, 12, 6);
  const currentPeriodNow = getCurrentPeriod(profile);

  useEffect(() => {
    if (!viewingPeriodId) {
      setViewingPeriodId(currentPeriodNow.id);
    }
  }, [currentPeriodNow.id]);

  useEffect(() => {
    if (profile) {
      setPayScheduleForm({
        paySchedule: profile.paySchedule || 'Monthly',
        payDays: profile.payDays?.join(',') || '1',
        biWeeklyStart: profile.biWeeklyStart ? (profile.biWeeklyStart.toDate ? profile.biWeeklyStart.toDate() : new Date(profile.biWeeklyStart)) : new Date()
      });
    }
  }, [profile]);

  const handleStartGuestMode = () => {
    const guestUser = {
      uid: 'guest-user-id',
      email: 'guest@budgetbuddy.demo',
      displayName: 'Guest Demo',
      photoURL: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=100&h=100&q=80',
    } as User;

    const savedProfile = localStorage.getItem('budgetbuddy_guest_profile');
    const defaultProfile: UserProfile = {
      uid: 'guest-user-id',
      email: 'guest@budgetbuddy.demo',
      displayName: 'Guest Demo',
      photoURL: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=100&h=100&q=80',
      monthlyBudget: 1500,
      currency: '$',
      createdAt: new Date(),
      updatedAt: new Date(),
      paySchedule: 'Monthly',
      payDays: [1],
      budgets: {}
    };

    const p: UserProfile = savedProfile ? JSON.parse(savedProfile) : defaultProfile;
    if (!p.budgets) p.budgets = {};
    
    // Seed default demo expenses if none exist
    const savedExpenses = localStorage.getItem('budgetbuddy_guest_expenses');
    let initialExpenses: Expense[] = [];
    if (savedExpenses) {
      initialExpenses = JSON.parse(savedExpenses);
    } else {
      const now = new Date();
      initialExpenses = [
        {
          id: 'demo-1',
          userId: 'guest-user-id',
          amount: 6.50,
          category: 'Food',
          description: 'Starbucks Coffee',
          date: now,
          createdAt: now,
        },
        {
          id: 'demo-2',
          userId: 'guest-user-id',
          amount: 18.20,
          category: 'Transport',
          description: 'Uber Ride',
          date: addDays(now, -1),
          createdAt: now,
        },
        {
          id: 'demo-3',
          userId: 'guest-user-id',
          amount: 15.49,
          category: 'Entertainment',
          description: 'Netflix Premium',
          date: addDays(now, -3),
          createdAt: now,
        },
        {
          id: 'demo-4',
          userId: 'guest-user-id',
          amount: 54.30,
          category: 'Food',
          description: 'Team Dinner',
          date: addDays(now, -4),
          createdAt: now,
        },
        {
          id: 'demo-5',
          userId: 'guest-user-id',
          amount: 45.00,
          category: 'Shopping',
          description: 'New T-Shirt',
          date: addDays(now, -7),
          createdAt: now,
        }
      ] as any[];
      localStorage.setItem('budgetbuddy_guest_expenses', JSON.stringify(initialExpenses));
    }

    const currentPeriodNow = getCurrentPeriod(p);
    if (!p.budgets[currentPeriodNow.id]) {
      p.budgets[currentPeriodNow.id] = 1500;
    }
    localStorage.setItem('budgetbuddy_guest_profile', JSON.stringify(p));
    localStorage.setItem('budgetbuddy_is_guest', 'true');

    setUser(guestUser);
    setProfile(p);
    setExpenses(initialExpenses);
    setLoading(false);
  };

  const handleLogout = async () => {
    localStorage.removeItem('budgetbuddy_is_guest');
    if (user?.uid === 'guest-user-id') {
      setUser(null);
      setProfile(null);
      setExpenses([]);
      return;
    }
    await firebaseLogout();
  };

  useEffect(() => {
    let unsubExpenses: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      // Immediately clean up any previous sub to prevent permission errors on auth state transition
      if (unsubExpenses) {
        unsubExpenses();
        unsubExpenses = null;
      }

      if (u) {
        localStorage.removeItem('budgetbuddy_is_guest');
        setUser(u);
        let p = await userService.getProfile(u.uid);
        if (!p) {
          p = await userService.createProfile(u);
        }
        setProfile(p);

        // Guard against race conditions and check if still signed in
        if (auth.currentUser && auth.currentUser.uid === u.uid) {
          unsubExpenses = expenseService.subscribeToExpenses(u.uid, (data) => {
            setExpenses(data);
            setLoading(false);
          });
        }
      } else {
        // Restore Guest Demo mode if previously active on refresh
        const isGuest = localStorage.getItem('budgetbuddy_is_guest') === 'true';
        if (isGuest) {
          handleStartGuestMode();
        } else {
          setUser(null);
          setProfile(null);
          setExpenses([]);
          setLoading(false);
        }
      }
    });

    return () => {
      unsubscribe();
      if (unsubExpenses) {
        unsubExpenses();
      }
    };
  }, []);

  const handleAddExpense = async () => {
    if (!user || !newExpense.amount) return;

    if (user.uid === 'guest-user-id') {
      const newId = `guest_expense_${Date.now()}`;
      const item: Expense = {
        id: newId,
        userId: user.uid,
        amount: parseFloat(newExpense.amount),
        category: newExpense.category,
        description: newExpense.description || '',
        date: newExpense.date,
        createdAt: new Date()
      } as any;
      const updated = [item, ...expenses];
      setExpenses(updated);
      localStorage.setItem('budgetbuddy_guest_expenses', JSON.stringify(updated));
      setNewExpense({ amount: '', category: 'Others', description: '', date: new Date() });
      setIsAddingExpense(false);
      return;
    }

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

  const handleDeleteExpense = async (expenseId: string) => {
    if (user?.uid === 'guest-user-id') {
      const updated = expenses.filter(e => e.id !== expenseId);
      setExpenses(updated);
      localStorage.setItem('budgetbuddy_guest_expenses', JSON.stringify(updated));
      return;
    }
    await expenseService.deleteExpense(expenseId);
  };

  const handleUpdateExpense = async () => {
    if (!editingExpense || !editForm.amount) return;

    if (user?.uid === 'guest-user-id') {
      const updated = expenses.map(e => e.id === editingExpense.id ? {
        ...e,
        amount: parseFloat(editForm.amount),
        category: editForm.category,
        description: editForm.description,
        date: editForm.date
      } : e);
      setExpenses(updated);
      localStorage.setItem('budgetbuddy_guest_expenses', JSON.stringify(updated));
      setIsEditingExpense(false);
      setEditingExpense(null);
      return;
    }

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
    
    if (user.uid === 'guest-user-id') {
      const updatedProfile = profile ? { ...profile, currency: newCurrency } : null;
      setProfile(updatedProfile);
      if (updatedProfile) localStorage.setItem('budgetbuddy_guest_profile', JSON.stringify(updatedProfile));
      return;
    }

    await userService.updateCurrency(user.uid, newCurrency);
    setProfile(prev => prev ? { ...prev, currency: newCurrency } : null);
  };

  const handleUpdateMonthlyPlanning = async () => {
    if (!user || !planningBudget) return;
    const budget = parseFloat(planningBudget);
    if (isNaN(budget)) return;
    const selectedPeriodId = planningPeriod.id;
    
    if (user.uid === 'guest-user-id') {
      const updatedProfile = profile ? {
        ...profile,
        budgets: {
          ...(profile.budgets || {}),
          [selectedPeriodId]: budget
        }
      } : null;
      setProfile(updatedProfile);
      if (updatedProfile) localStorage.setItem('budgetbuddy_guest_profile', JSON.stringify(updatedProfile));
      setPlanningBudget('');
      return;
    }

    await userService.updateBudget(user.uid, selectedPeriodId, budget);
    setProfile(prev => {
      if (!prev) return null;
      return {
        ...prev,
        budgets: {
          ...(prev.budgets || {}),
          [selectedPeriodId]: budget
        }
      };
    });
    setPlanningBudget('');
  };

  const handleUpdateBudget = async () => {
    if (!user || !planningBudget) return;
    const budget = parseFloat(planningBudget);
    if (isNaN(budget)) return;

    if (user.uid === 'guest-user-id') {
      const updatedProfile = profile ? {
        ...profile,
        budgets: {
          ...(profile.budgets || {}),
          [currentPeriod.id]: budget
        }
      } : null;
      setProfile(updatedProfile);
      if (updatedProfile) localStorage.setItem('budgetbuddy_guest_profile', JSON.stringify(updatedProfile));
      setPlanningBudget('');
      setIsEditingBudget(false);
      return;
    }

    await userService.updateBudget(user.uid, currentPeriod.id, budget);
    setProfile(prev => {
      if (!prev) return null;
      return {
        ...prev,
        budgets: {
          ...(prev.budgets || {}),
          [currentPeriod.id]: budget
        }
      };
    });
    setPlanningBudget('');
    setIsEditingBudget(false);
  };

  const handleUpdatePaySchedule = async () => {
    if (!user) return;
    const days = payScheduleForm.payDays.split(',').map(d => parseInt(d.trim())).filter(d => !isNaN(d));

    if (user.uid === 'guest-user-id') {
      const updatedProfile = profile ? {
        ...profile,
        paySchedule: payScheduleForm.paySchedule,
        payDays: days,
        biWeeklyStart: payScheduleForm.biWeeklyStart
      } : null;
      setProfile(updatedProfile);
      if (updatedProfile) localStorage.setItem('budgetbuddy_guest_profile', JSON.stringify(updatedProfile));
      setIsSettingPaySchedule(false);
      return;
    }

    await userService.updatePaySchedule(user.uid, {
      paySchedule: payScheduleForm.paySchedule,
      payDays: days,
      biWeeklyStart: payScheduleForm.biWeeklyStart
    });
    setProfile(prev => prev ? { 
      ...prev, 
      paySchedule: payScheduleForm.paySchedule,
      payDays: days,
      biWeeklyStart: payScheduleForm.biWeeklyStart
    } : null);
    setIsSettingPaySchedule(false);
  };

  // Selected ids can be left over from another cycle type, so resolve them to a period that exists now.
  const currentPeriod = availablePeriods.find(p => p.id === viewingPeriodId) || currentPeriodNow;
  const planningPeriod = availablePeriods.find(p => p.id === planningPeriodId) || currentPeriod;
  const currentPeriodBudget = profile?.budgets?.[currentPeriod.id] ?? 0;

  const currentPeriodExpenses = expenses.filter(e => {
    const d = e.date.toDate ? e.date.toDate() : new Date(e.date);
    return isWithinInterval(d, {
      start: currentPeriod.start,
      end: currentPeriod.end
    });
  });

  const totalSpent = currentPeriodExpenses.reduce((acc, curr) => acc + curr.amount, 0);
  const remainingBudget = currentPeriodBudget - totalSpent;
  const remainingBudgetText = Math.abs(remainingBudget).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  const budgetPercentage = currentPeriodBudget 
    ? Math.min((totalSpent / currentPeriodBudget) * 100, 100) 
    : 0;

  const expensesByCategory = CATEGORIES.map(cat => ({
    name: cat,
    value: currentPeriodExpenses.filter(e => e.category === cat).reduce((acc, curr) => acc + curr.amount, 0)
  })).filter(item => item.value > 0);

  const dailySpending = Array.from({ length: differenceInDays(currentPeriod.end, currentPeriod.start) + 1 }, (_, i) => {
    const date = addDays(currentPeriod.start, i);
    const dayStr = format(date, 'dd');
    const amount = currentPeriodExpenses.filter(e => {
       const d = e.date.toDate ? e.date.toDate() : new Date(e.date);
       return format(d, 'yyyy-MM-dd') === format(date, 'yyyy-MM-dd');
    }).reduce((acc, curr) => acc + curr.amount, 0);
    return { name: dayStr, amount };
  });

  const isCurrentPeriod = currentPeriod.id === currentPeriodNow.id;
  const daysInPeriodCount = dailySpending.length;
  const daysPassed = isWithinInterval(new Date(), { start: currentPeriod.start, end: currentPeriod.end }) 
    ? differenceInDays(new Date(), currentPeriod.start) + 1 
    : (isAfter(new Date(), currentPeriod.end) ? daysInPeriodCount : 0);
  const daysRemaining = daysInPeriodCount - daysPassed;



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
          <Card className="border-none shadow-xl bg-white/80 backdrop-blur-md rounded-3xl">
            <CardHeader className="text-center space-y-4">
               <div className="mx-auto w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg transform -rotate-6">
                <Wallet className="w-8 h-8 text-white" />
              </div>
              <div className="space-y-2">
                <CardTitle className="text-3xl font-bold tracking-tight">BudgetBuddy</CardTitle>
                <CardDescription className="text-base">
                  Effortless expense tracking and budget planning.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button 
                onClick={signInWithGoogle}
                className="w-full h-12 text-base font-bold bg-[#3B82F6] hover:bg-blue-700 transition-all duration-300 shadow-md rounded-2xl cursor-pointer"
              >
                Sign in with Google
              </Button>
              <Button 
                variant="outline"
                onClick={handleStartGuestMode}
                className="w-full h-12 text-sm font-bold text-gray-650 hover:text-gray-900 border-gray-200 hover:bg-gray-50/50 bg-white rounded-2xl transition-all duration-300 shadow-sm cursor-pointer"
              >
                Try Demo as Guest 🚀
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
      {/* Demo Mode Notice Banner */}
      {user?.uid === 'guest-user-id' && (
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-center py-2.5 px-4 text-xs font-bold flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 shadow-md border-b border-white/10 sticky top-0 z-[110]">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            💡 You are currently using a local Demo session (changes save to this device).
          </span>
          <button 
            onClick={signInWithGoogle} 
            className="bg-white text-blue-600 font-bold px-3 py-1 rounded-full hover:bg-blue-50 transition-colors uppercase text-[9px] tracking-wider cursor-pointer shadow-sm hover:scale-[1.03] active:scale-95 transition-all text-center shrink-0"
          >
            Create Permanent Account
          </button>
        </div>
      )}

      {/* Header Section */}
      <header className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 sm:py-6 flex justify-between items-center gap-3">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 bg-[#3B82F6] rounded-xl flex items-center justify-center shadow-md sm:shadow-lg transform -rotate-3 hover:rotate-0 transition-transform flex-shrink-0">
            <Wallet className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
          </div>
          <h1 className="text-lg sm:text-2xl font-bold tracking-tight">BudgetBuddy</h1>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-xs font-bold text-gray-500 hover:text-gray-900 hover:bg-white flex items-center gap-1 bg-white border border-gray-200 rounded-full px-2.5 sm:px-3.5 py-1.5 h-8 shadow-sm transition-all cursor-pointer"
            onClick={() => {
              setOnboardingStep(0);
              setIsTourMinimized(false);
              setIsOnboardingOpen(true);
            }}
          >
            <HelpCircle className="w-3.5 h-3.5 text-gray-400" />
            <span className="hidden sm:inline">App Guide</span>
          </Button>
          <div className="flex items-center bg-white border border-gray-200 rounded-full h-8 px-2 gap-1.5 sm:gap-2 shadow-sm flex-shrink-0">
            <img src={user.photoURL || ''} alt="" className="w-5 h-5 sm:w-6 sm:h-6 rounded-full" />
            <div className="w-px h-3.5 bg-gray-200"></div>
            <button onClick={() => handleLogout()} className="p-1 hover:text-red-500 transition-colors cursor-pointer" title="Sign out / Close Demo">
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pb-12 relative">
        {/* Main Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6 items-stretch">
          
          {/* Main Remaining Budget Card */}
          <motion.div 
            id="tour-remaining-budget"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
              "md:col-span-2 lg:col-span-8 bg-white rounded-[32px] border border-gray-200 p-6 md:p-8 flex flex-col justify-between shadow-sm h-full transition-all duration-300 scroll-mt-24",
              isOnboardingOpen && onboardingStep === 0 ? "relative z-[100] ring-4 ring-blue-500 ring-offset-4 shadow-2xl scale-[1.01]" : ""
            )}
          >
            <div className="flex flex-col items-center">
              <div className="flex flex-col items-center gap-4 mb-6 w-full">
                <div className="text-center">
                  <p className="text-[10px] md:text-xs font-bold text-gray-400 uppercase tracking-[0.2em]">Remaining Budget</p>
                  <p className="text-[9px] md:text-[10px] font-bold text-blue-400 uppercase tracking-widest mt-0.5">{currentPeriod.label}</p>
                </div>
                <Select value={currentPeriod.id} onValueChange={setViewingPeriodId}>
                  <SelectTrigger className="h-9 border-none bg-gray-50 hover:bg-gray-100 rounded-2xl focus:ring-0 text-[10px] md:text-[11px] font-black uppercase tracking-wider text-gray-500 w-full sm:max-w-md transition-colors">
                    <SelectValue>{currentPeriod.label}{isCurrentPeriod && " (Current)"}</SelectValue>
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl border-gray-100 shadow-xl min-w-[280px] sm:min-w-[350px]">
                    {availablePeriods.map((p) => (
                      <SelectItem key={p.id} value={p.id} className="text-xs font-bold uppercase tracking-wider">
                        {p.label}
                        {p.id === currentPeriodNow.id && " (Current)"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <h2 className={cn(
                "text-4xl md:text-5xl lg:text-6xl font-black tracking-tighter text-center break-all px-2",
                remainingBudget < 0 ? "text-red-500" : "text-gray-900"
              )}>
                {remainingBudget < 0 ? '-' : ''}{profile?.currency || '$'}{remainingBudgetText.slice(0, -3)}
                <span className="text-xl md:text-2xl text-gray-400 font-normal">{remainingBudgetText.slice(-3)}</span>
              </h2>
            </div>
            <div className="space-y-6 mt-auto">
              <div className="flex flex-col sm:flex-row items-center justify-center gap-6 md:gap-12 w-full max-w-3xl mx-auto">
                <span className="text-[10px] md:text-sm font-bold bg-blue-50 text-blue-600 px-4 py-2 rounded-full border border-blue-100 shrink-0">
                  {budgetPercentage.toFixed(0)}% Utilized
                </span>
                <div className="space-y-1 text-center sm:text-left">
                  <p className="text-xs md:text-sm text-gray-500 font-medium">Spent so far: <span className="font-bold text-gray-900">{profile?.currency || '$'}{totalSpent.toLocaleString()}</span></p>
                  <p className="text-[10px] md:text-xs text-gray-400 font-medium italic">
                    Budget: <span className="font-bold text-gray-600">{profile?.currency || '$'}{currentPeriodBudget.toLocaleString()}</span>
                    <button 
                      onClick={() => { setPlanningBudget(currentPeriodBudget.toString()); setIsEditingBudget(true); }} 
                      className="ml-2 hover:text-blue-500 underline underline-offset-2 transition-colors cursor-pointer"
                    >
                      Adjust
                    </button>
                  </p>
                </div>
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
            id="tour-quick-entry"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className={cn(
              "md:col-span-2 lg:col-span-4 bg-[#1A1C1E] rounded-[32px] p-6 text-white flex flex-col justify-between shadow-xl min-h-[400px] lg:min-h-0 transition-all duration-300 scroll-mt-24",
              isOnboardingOpen && onboardingStep === 1 ? "relative z-[100] ring-4 ring-blue-500 ring-offset-4 shadow-2xl scale-[1.01]" : ""
            )}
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
            id="tour-recent-activity"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className={cn(
              "md:col-span-1 lg:col-span-4 bg-white rounded-[32px] border border-gray-200 p-6 flex flex-col min-h-[450px] shadow-sm transition-all duration-300 scroll-mt-24",
              isOnboardingOpen && onboardingStep === 2 ? "relative z-[100] ring-4 ring-blue-500 ring-offset-4 shadow-2xl scale-[1.01]" : ""
            )}
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold">Recent Activity</h3>
              <div className="bg-gray-100 p-1.5 rounded-lg">
                <CalendarIcon className="w-4 h-4 text-gray-400" />
              </div>
            </div>
            <div className="flex-grow space-y-6 overflow-y-auto pr-2 custom-scrollbar">
              <AnimatePresence>
                {currentPeriodExpenses.slice(0, 7).map((e) => (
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
                          onClick={() => handleDeleteExpense(e.id)} 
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
            id="tour-spending-habits"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className={cn(
              "md:col-span-1 lg:col-span-5 bg-white rounded-[32px] border border-gray-200 p-6 flex flex-col min-h-[450px] shadow-sm transition-all duration-300 scroll-mt-24",
              isOnboardingOpen && onboardingStep === 3 ? "relative z-[100] ring-4 ring-blue-500 ring-offset-4 shadow-2xl scale-[1.01]" : ""
            )}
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

          {/* Budget Settings & Performance Card */}
          <motion.div 
            id="tour-settings-cycle"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className={cn(
              "md:col-span-2 lg:col-span-3 bg-white rounded-[32px] border border-gray-200 p-6 flex flex-col min-h-[450px] shadow-sm transition-all duration-300 scroll-mt-24",
              isOnboardingOpen && onboardingStep === 4 ? "relative z-[100] ring-4 ring-blue-500 ring-offset-4 shadow-2xl scale-[1.01]" : ""
            )}
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-gray-900">Settings & Cycle</h3>
              <SettingsIcon className="w-5 h-5 text-gray-400" />
            </div>
            
            <div className="flex-grow space-y-6">
               <div>
                 <div className="flex justify-between text-[9px] md:text-[10px] font-black text-gray-500 uppercase tracking-widest mb-2">
                   <span>{isCurrentPeriod ? 'Safety Margin' : 'Performance'}</span>
                   <span className={remainingBudget < 0 ? 'text-red-500 font-bold' : 'text-blue-600 font-bold'}>
                     {profile?.currency || '$'}{Math.max(0, remainingBudget / Math.max(1, daysRemaining)).toFixed(2)}/day
                   </span>
                 </div>
                 <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden border border-gray-100">
                    <div 
                      className="h-full bg-blue-500 transition-all duration-1000" 
                      style={{ width: `${100 - budgetPercentage}%` }}
                    ></div>
                 </div>
               </div>

                <div className="bg-gray-50 rounded-2xl p-3 md:p-4 border border-gray-100 space-y-4 text-left">
                  <div>
                    <div className="flex justify-between items-center mb-2">
                       <Label className="text-[9px] md:text-[10px] font-black uppercase text-gray-400 tracking-widest block mb-0">Budget Cycle</Label>
                       <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-6 text-[9px] md:text-[10px] font-black text-blue-600 hover:bg-gray-200 px-2 rounded-lg"
                        onClick={() => setIsSettingPaySchedule(true)}
                       >
                         CONFIGURE
                       </Button>
                    </div>
                    <div className="text-[11px] md:text-xs font-bold text-gray-900 flex items-center gap-2">
                      <CalendarIcon className="w-3 h-3 text-gray-400" />
                      {profile?.paySchedule || 'Monthly'}
                      {profile?.payDays && profile.payDays.length > 0 && ` (${profile.payDays.join(', ')})`}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-gray-100">
                    <Label className="text-[9px] md:text-[10px] font-black uppercase text-gray-400 tracking-widest block mb-2">Currency</Label>
                    <Select value={profile?.currency || '$'} onValueChange={handleUpdateCurrency}>
                      <SelectTrigger className="h-8 bg-white border-gray-200 text-[11px] md:text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCIES.map(c => (
                          <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="pt-2 border-t border-gray-100">
                    <Label className="text-[9px] md:text-[10px] font-black uppercase text-gray-400 tracking-widest block mb-1">Budget Planning</Label>
                    <div className="space-y-2">
                      <Select 
                        value={planningPeriod.id}
                        onValueChange={setPlanningPeriodId}
                      >
                        <SelectTrigger className="max-w-full min-h-8 data-[size=default]:h-auto whitespace-normal bg-white border-gray-200 text-[11px] md:text-xs">
                          <SelectValue>{planningPeriod.label}</SelectValue>
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-gray-100">
                          {getRecentPeriods(profile, 0, 6).map((p) => (
                            <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <div className="flex gap-2">
                        <Input 
                          placeholder={profile?.budgets?.[planningPeriod.id] ? `Current: ${profile.budgets[planningPeriod.id]}` : "Set Budget"}
                          className="h-8 bg-white text-[11px] md:text-xs border-gray-200 focus-visible:ring-blue-100"
                          value={planningBudget}
                          onChange={(e) => setPlanningBudget(e.target.value)}
                        />
                        <Button size="sm" className="h-8 bg-emerald-500 hover:bg-emerald-600 text-[9px] md:text-[10px] font-bold text-white" onClick={handleUpdateMonthlyPlanning}>SAVE</Button>
                      </div>
                    </div>
                  </div>
               </div>
            </div>
          </motion.div>

        </div>

        {/* Floating Product Tour Controller Panel */}
        <AnimatePresence>
          {isOnboardingOpen && (
            isTourMinimized ? (
              // Minimized Pill view
              <motion.div
                layout
                initial={{ opacity: 0, scale: 0.9, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 10 }}
                onClick={() => setIsTourMinimized(false)}
                className="fixed bottom-6 right-6 left-6 md:left-auto md:max-w-[320px] bg-[#1A1C1E]/95 backdrop-blur-xl border border-white/10 rounded-full py-2.5 px-4 shadow-2xl z-[100] flex items-center justify-between gap-3 cursor-pointer select-none"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#3B82F6] opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#3B82F6]"></span>
                  </span>
                  <span className="text-[10px] font-bold text-white tracking-wide font-mono">
                    GUIDE STEP {onboardingStep + 1}/5
                  </span>
                </div>
                <span className="text-[10px] font-medium text-gray-300">
                  Tap to expand ↗
                </span>
              </motion.div>
            ) : (
              // Fully Expanded Glassmorphism panel (consistently fixed bottom-right, out of the way)
              <motion.div
                layout
                transition={{ type: "spring", stiffness: 220, damping: 28 }}
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="fixed bottom-6 left-6 right-6 md:left-auto md:right-6 md:max-w-[360px] bg-white/95 backdrop-blur-xl rounded-[32px] shadow-2xl border border-gray-100 p-5 z-[100] flex flex-col select-none overflow-hidden"
              >
                {/* Header progress info */}
                <div className="flex justify-between items-center mb-3 pb-3 border-b border-gray-100">
                  <div className="flex items-center gap-2">
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#3B82F6] opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-[#3B82F6]"></span>
                    </span>
                    <span className="text-[10px] font-black uppercase text-blue-600 tracking-widest bg-blue-50/50 px-2 rounded-full border border-blue-100/30">
                      Step {onboardingStep + 1} of 5
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button 
                      onClick={() => setIsTourMinimized(true)}
                      className="text-[10px] font-black uppercase text-gray-400 hover:text-gray-900 transition-colors tracking-wider cursor-pointer font-sans"
                    >
                      Minimize
                    </button>
                    <span className="text-gray-200">|</span>
                    <button 
                      onClick={handleSkipOnboarding}
                      className="text-[10px] font-black uppercase text-gray-400 hover:text-red-500 transition-colors tracking-wider cursor-pointer font-sans"
                    >
                      End Guide
                    </button>
                  </div>
                </div>

                {/* Step Title / Text description */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={onboardingStep}
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.15 }}
                    className="space-y-3"
                  >
                    <div className="space-y-1 text-left">
                      <h4 className="text-sm font-black text-gray-900 tracking-tight">
                        {onboardingStep === 0 && "Remaining Budget Dashboard 📊"}
                        {onboardingStep === 1 && "Superfast Quick Entry ⚡"}
                        {onboardingStep === 2 && "Recent Activity Feed 📋"}
                        {onboardingStep === 3 && "Visual Spending Habits 📈"}
                        {onboardingStep === 4 && "Configure Payday Cycles ⚙️"}
                      </h4>
                      <p className="text-[11px] text-gray-500 leading-relaxed font-semibold">
                        {onboardingStep === 0 && "This main card shows your live remaining balance, spent status, and payday budget limit at a glance. You can also explore prior tracking periods using the history selector dropdown."}
                        {onboardingStep === 1 && "Track expenses in seconds. Just type in your spent amount, choose a category icon, adjust the date/note if needed, and hit Save to immediately update your balance."}
                        {onboardingStep === 2 && "Keep a clean record here. Tap any item to edit its details, adjust the category, or double-tap/click to delete wrong entries with instant balance corrections."}
                        {onboardingStep === 3 && "Visualize your behavior pattern. See your 14-day spending distribution, daily tracking averages, and dynamic category breakdown to optimize your wallet."}
                        {onboardingStep === 4 && "Tailor the app to your income calendar. Select Monthly, Semi-monthly, Bi-weekly, or Weekly pay schedules, and input your custom target limits easily."}
                      </p>
                    </div>
                  </motion.div>
                </AnimatePresence>

                {/* Step Sequence Dots Indicators */}
                <div className="flex gap-1.5 w-full mt-4 mb-1 justify-center">
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <button 
                      key={idx} 
                      onClick={() => setOnboardingStep(idx)}
                      className={cn(
                        "h-1 rounded-full transition-all duration-300 cursor-pointer",
                        idx === onboardingStep ? "bg-blue-600 w-5" : "bg-gray-200 w-1 hover:bg-gray-300"
                      )}
                    />
                  ))}
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 mt-3">
                  {onboardingStep > 0 && (
                    <Button
                      variant="outline"
                      onClick={handlePrevOnboarding}
                      className="flex-1 h-9 rounded-lg hover:bg-gray-50 text-gray-700 hover:text-gray-900 font-bold border-gray-200 text-[11px] transition-all cursor-pointer"
                    >
                      Previous
                    </Button>
                  )}
                  <Button
                    onClick={handleNextOnboarding}
                    className={cn(
                      "flex-1 h-9 rounded-lg font-bold text-[11px] text-white transition-all cursor-pointer shadow-md",
                      onboardingStep === 4 ? "bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/10" : "bg-blue-500 hover:bg-blue-600 shadow-blue-500/10"
                    )}
                  >
                    {onboardingStep === 4 ? "Complete Tour 🚀" : "Next Step"}
                  </Button>
                </div>
              </motion.div>
            )
          )}
        </AnimatePresence>
      </main>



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
                <p className="text-sm font-medium text-gray-400 mt-1">{currentPeriod.label}</p>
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
                {currentPeriodExpenses.map((e) => (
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
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-gray-400 hover:text-red-500 hover:bg-red-50" onClick={() => handleDeleteExpense(e.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {currentPeriodExpenses.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 text-gray-400 text-xs font-bold uppercase tracking-widest">
                      No transactions in this cycle
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>

      {/* Adjust Budget Dialog */}
      <Dialog open={isEditingBudget} onOpenChange={setIsEditingBudget}>
        <DialogContent className="sm:max-w-[425px] bg-white rounded-[32px] border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black tracking-tight flex items-center gap-2">
              <Wallet className="w-6 h-6 text-blue-500" />
              Adjust Budget
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="bg-blue-50/50 p-4 rounded-2xl border border-blue-100">
              <p className="text-[10px] font-black uppercase text-blue-400 tracking-widest mb-1">Active Cycle</p>
              <p className="text-sm font-bold text-blue-900">{currentPeriod.label}</p>
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Target Budget</Label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-bold">{profile?.currency || '$'}</span>
                <Input 
                  type="number"
                  value={planningBudget}
                  onChange={(e) => setPlanningBudget(e.target.value)}
                  className="h-14 pl-8 bg-gray-50 border-none rounded-2xl focus-visible:ring-0 text-xl font-black"
                  placeholder="0.00"
                />
              </div>
              <p className="text-[10px] text-gray-400 italic">This will only affect the budget for the selected cycle.</p>
            </div>
          </div>
          <DialogFooter>
            <Button 
              onClick={handleUpdateBudget}
              className="w-full bg-[#3B82F6] hover:bg-blue-600 h-14 rounded-2xl font-bold shadow-lg shadow-blue-500/20 transition-all active:scale-95 text-white"
            >
              Update Budget
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Budget Cycle Dialog */}
      <Dialog open={isSettingPaySchedule} onOpenChange={setIsSettingPaySchedule}>
        <DialogContent className="sm:max-w-[425px] bg-white rounded-[32px] border-none shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black tracking-tight flex items-center gap-2">
              <CalendarIcon className="w-6 h-6 text-blue-500" />
              Budget Cycle
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Frequency</Label>
              <Select 
                value={payScheduleForm.paySchedule} 
                onValueChange={(v: PaySchedule) => setPayScheduleForm({...payScheduleForm, paySchedule: v})}
              >
                <SelectTrigger className="w-full h-12 bg-gray-50 border-none rounded-2xl focus:ring-0 font-bold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-2xl border-gray-100 shadow-xl">
                  <SelectItem value="Monthly">Monthly</SelectItem>
                  <SelectItem value="Semi-monthly">Semi-monthly (Twice a month)</SelectItem>
                  <SelectItem value="Bi-weekly">Bi-weekly (Every 2 weeks)</SelectItem>
                  <SelectItem value="Weekly">Weekly</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {(payScheduleForm.paySchedule === 'Monthly' || payScheduleForm.paySchedule === 'Semi-monthly') && (
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase text-gray-400 tracking-widest">
                  Pay Days (Comma separated)
                </Label>
                <Input 
                  value={payScheduleForm.payDays}
                  onChange={(e) => setPayScheduleForm({...payScheduleForm, payDays: e.target.value})}
                  placeholder={payScheduleForm.paySchedule === 'Monthly' ? 'e.g. 1' : 'e.g. 15, 30'}
                  className="h-12 bg-gray-50 border-none rounded-2xl focus-visible:ring-0 font-bold"
                />
                <p className="text-[10px] text-gray-400 italic">Enter the days of the month you get paid.</p>
              </div>
            )}

            {(payScheduleForm.paySchedule === 'Bi-weekly' || payScheduleForm.paySchedule === 'Weekly') && (
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Reference Start Date</Label>
                <Popover>
                  <PopoverTrigger render={<Button variant="outline" className="w-full h-12 justify-start text-left font-bold rounded-2xl bg-gray-50 border-none" />}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {format(payScheduleForm.biWeeklyStart, "PPP")}
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 rounded-2xl border-none shadow-2xl">
                    <Calendar
                      mode="single"
                      selected={payScheduleForm.biWeeklyStart}
                      onSelect={(d) => d && setPayScheduleForm({...payScheduleForm, biWeeklyStart: d})}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                <p className="text-[10px] text-gray-400 italic">This date will be used as the anchor for your pay cycles.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button 
              onClick={handleUpdatePaySchedule}
              className="w-full bg-[#3B82F6] hover:bg-blue-600 h-14 rounded-2xl font-bold shadow-lg shadow-blue-500/20 transition-all active:scale-95 text-white"
            >
              Update Schedule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Product Tour Spotlight Backdrop (Highly transparent, allowing original elements to shine through) */}
      <AnimatePresence>
        {isOnboardingOpen && !isTourMinimized && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950/20 backdrop-blur-[1.5px] z-[90] pointer-events-auto cursor-pointer"
            onClick={() => setIsTourMinimized(true)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
