import * as React from "react";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { 
  isSameDay, 
  parseISO,
  format
} from "date-fns";
import { ptBR, enUS, es, fr, it, de } from "date-fns/locale";
import { 
  CalendarDays,
  DollarSign,
  TrendingUp,
  Share2
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut, 
  linkWithPopup,
  User as FirebaseUser,
  GoogleAuthProvider,
  FacebookAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
  linkWithCredential,
  EmailAuthProvider,
  PhoneAuthProvider
} from "firebase/auth";
import { 
  doc, 
  getDoc, 
  setDoc, 
  onSnapshot, 
  updateDoc,
} from "firebase/firestore";
import { auth, db, googleProvider, facebookProvider } from "./firebase";
import socket from "./lib/socket";
import { cn, USER_COLORS } from "./lib/utils";
import { translations, Language } from "./translations";

// --- New Imports ---
import { User, CalendarData } from "./types";
import { useKineticScroll } from "./hooks/useKineticScroll";
import { LoginScreen } from "./components/LoginScreen";
import { PendingScreen } from "./components/PendingScreen";
import { CalendarView } from "./components/CalendarView";
import { FinanceView } from "./components/FinanceView";
import { GoalsView } from "./components/GoalsView";
import { ShareView } from "./components/ShareView";
import { DayModal } from "./components/DayModal";
import { Settings as SettingsComponent } from "./components/Settings";

export default function App() {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem("worksync_language");
    if (saved) return saved as Language;
    
    const browserLang = navigator.language.split('-')[0];
    const supportedLanguages: Language[] = ['pt', 'en', 'es', 'fr', 'it', 'de'];
    if (supportedLanguages.includes(browserLang as Language)) {
      return browserLang as Language;
    }
    return "pt";
  });

  const t = useCallback((key: keyof (typeof translations)['pt']) => {
    return translations[language][key] || translations.pt[key] || key;
  }, [language]);

  const currentLocale = useMemo(() => {
    const locales: Record<Language, any> = { pt: ptBR, en: enUS, es: es, fr: fr, it: it, de: de };
    return locales[language] || ptBR;
  }, [language]);

  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem("worksync_user");
    return saved ? JSON.parse(saved) : null;
  });

  const [calendarId] = useState<string>(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const urlId = urlParams.get("calendarId");
    if (urlId) {
      localStorage.setItem("worksync_calendar_id", urlId);
      return urlId;
    }
    return localStorage.getItem("worksync_calendar_id") || "default-calendar";
  });

  const [calendarData, setCalendarData] = useState<CalendarData>({
    id: calendarId,
    name: "Meu Calendário",
    workDays: [],
    expenses: [],
    templates: []
  });

const [calendarMode, setCalendarMode] = useState<"work" | "expenses">("work");
  const [activeTab, setActiveTab] = useState<"calendar" | "finance" | "share" | "goals" | "settings">("calendar");
  const [direction, setDirection] = useState(0);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // --- Firebase Auth ---

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fUser) => {
      setFirebaseUser(fUser);
      setIsAuthLoading(false);

      if (fUser) {
        const userDoc = await getDoc(doc(db, "users", fUser.uid));
        if (userDoc.exists()) {
          const userData = userDoc.data() as User;
          setUser(userData);
          if (userData.language) {
            setLanguage(userData.language);
            localStorage.setItem("worksync_language", userData.language);
          }
          localStorage.setItem("worksync_user", JSON.stringify(userData));
        }
      }
    });

    return () => unsubscribe();
  }, []);

  const handleSocialLogin = async (provider: GoogleAuthProvider | FacebookAuthProvider) => {
    try {
      const result = await signInWithPopup(auth, provider);
      const fUser = result.user;
      
      const userDoc = await getDoc(doc(db, "users", fUser.uid));
      if (!userDoc.exists()) {
        const newUser: User = {
          id: fUser.uid,
          name: fUser.displayName || "Usuário",
          color: USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)],
          syncTheme: true,
          darkMode: false,
          firebaseUid: fUser.uid
        };
        await setDoc(doc(db, "users", fUser.uid), newUser);
        setUser(newUser);
      } else {
        setUser(userDoc.data() as User);
      }
    } catch (error) {
      console.error("Login error:", error);
    }
  };

  const handleLinkAccount = async (provider: GoogleAuthProvider | FacebookAuthProvider) => {
    if (!auth.currentUser || !user) return;
    try {
      await linkWithPopup(auth.currentUser, provider);
      const updatedUser = { ...user, firebaseUid: auth.currentUser.uid };
      setUser(updatedUser);
      await setDoc(doc(db, "users", auth.currentUser.uid), updatedUser);
      localStorage.setItem("worksync_user", JSON.stringify(updatedUser));
    } catch (error) {
      console.error("Linking error:", error);
    }
  };

  const handleLinkEmail = async (email: string, pass: string) => {
    if (!auth.currentUser || !user) return false;
    try {
      const credential = EmailAuthProvider.credential(email, pass);
      await linkWithCredential(auth.currentUser, credential);
      const updatedUser = { ...user, firebaseUid: auth.currentUser.uid };
      setUser(updatedUser);
      await setDoc(doc(db, "users", auth.currentUser.uid), updatedUser);
      localStorage.setItem("worksync_user", JSON.stringify(updatedUser));
      return true;
    } catch (error: any) {
      console.error("Email linking error:", error);
      alert(error.message);
      return false;
    }
  };

  const handleLinkPhone = async (phoneNumber: string, appVerifier: RecaptchaVerifier) => {
    if (!auth.currentUser) return null;
    try {
      const confirmationResult = await signInWithPhoneNumber(auth, phoneNumber, appVerifier);
      return confirmationResult;
    } catch (error: any) {
      console.error("Phone linking error:", error);
      alert(error.message);
      return null;
    }
  };

  const handleVerifyLinkCode = async (confirmationResult: ConfirmationResult, code: string) => {
    if (!auth.currentUser || !user) return false;
    try {
      const credential = PhoneAuthProvider.credential(confirmationResult.verificationId, code);
      await linkWithCredential(auth.currentUser, credential);
      const updatedUser = { ...user, firebaseUid: auth.currentUser.uid };
      setUser(updatedUser);
      await setDoc(doc(db, "users", auth.currentUser.uid), updatedUser);
      localStorage.setItem("worksync_user", JSON.stringify(updatedUser));
      return true;
    } catch (error: any) {
      console.error("Code verification error:", error);
      alert(error.message);
      return false;
    }
  };

  const handleLogout = useCallback(() => {
    setUser(null);
    localStorage.removeItem("worksync_user");
  }, []);

  const handleEmailLogin = async (email: string, pass: string, isSignUp: boolean) => {
    try {
      let result;
      if (isSignUp) {
        result = await createUserWithEmailAndPassword(auth, email, pass);
      } else {
        result = await signInWithEmailAndPassword(auth, email, pass);
      }
      const fUser = result.user;
      const userDoc = await getDoc(doc(db, "users", fUser.uid));
      if (!userDoc.exists()) {
        const newUser: User = {
          id: fUser.uid,
          name: email.split('@')[0],
          color: USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)],
          syncTheme: true,
          darkMode: false,
          firebaseUid: fUser.uid
        };
        await setDoc(doc(db, "users", fUser.uid), newUser);
        setUser(newUser);
      } else {
        setUser(userDoc.data() as User);
      }
    } catch (error: any) {
      console.error("Email login error:", error);
      alert(error.message);
    }
  };

  const handlePhoneLogin = async (phoneNumber: string, appVerifier: RecaptchaVerifier) => {
    try {
      const confirmationResult = await signInWithPhoneNumber(auth, phoneNumber, appVerifier);
      return confirmationResult;
    } catch (error: any) {
      console.error("Phone login error:", error);
      alert(error.message);
      return null;
    }
  };

  const handleVerifyCode = async (confirmationResult: ConfirmationResult, code: string) => {
    try {
      const result = await confirmationResult.confirm(code);
      const fUser = result.user;
      const userDoc = await getDoc(doc(db, "users", fUser.uid));
      if (!userDoc.exists()) {
        const newUser: User = {
          id: fUser.uid,
          name: "Usuário",
          color: USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)],
          syncTheme: true,
          darkMode: false,
          firebaseUid: fUser.uid
        };
        await setDoc(doc(db, "users", fUser.uid), newUser);
        setUser(newUser);
      } else {
        setUser(userDoc.data() as User);
      }
    } catch (error: any) {
      console.error("Code verification error:", error);
      alert(error.message);
    }
  };

  const handleTabChange = (newTab: "calendar" | "finance" | "share" | "goals" | "settings") => {
    const allTabs: ("calendar" | "finance" | "goals" | "share" | "settings")[] = ["calendar", "finance", "goals", "share", "settings"];
    const availableTabs = allTabs.filter(t => t !== 'goals' || user?.showGoals);
    const newIndex = availableTabs.indexOf(newTab);
    const currentIndex = availableTabs.indexOf(activeTab as any);
    
    if (newIndex !== -1 && currentIndex !== -1) {
      setDirection(newIndex > currentIndex ? 1 : -1);
    }
    setActiveTab(newTab);
  };

  const primaryColor = useMemo(() => {
    if (!user) return "#2563eb"; 
    return user.syncTheme ? user.color : (user.themeColor || "#2563eb");
  }, [user]);

  const isDarkMode = user?.darkMode || false;

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // --- Socket Effects ---

  useEffect(() => {
    if (calendarId) {
      socket.emit("join-calendar", calendarId);
      
      fetch("/api/data")
        .then(res => res.json())
        .then(async data => {
          let cData = data.calendars?.[calendarId];
          
          if (auth.currentUser) {
            const calendarDoc = await getDoc(doc(db, "calendars", calendarId));
            if (calendarDoc.exists()) {
              cData = calendarDoc.data() as CalendarData;
            }
          }

          if (cData) {
            setCalendarData(cData);
          }
        })
        .catch(err => {
          console.error("Error fetching data:", err);
        });
    }

    socket.on("calendar-updated", (updatedData: CalendarData) => {
      setCalendarData(updatedData);
    });

    let unsubscribeFirestore: (() => void) | null = null;
    if (calendarId && auth.currentUser) {
      unsubscribeFirestore = onSnapshot(doc(db, "calendars", calendarId), (doc) => {
        if (doc.exists()) {
          setCalendarData(doc.data() as CalendarData);
        }
      });
    }

    return () => {
      socket.off("calendar-updated");
      if (unsubscribeFirestore) unsubscribeFirestore();
    };
  }, [calendarId, firebaseUser]);

  const updateCalendar = useCallback(async (newData: CalendarData) => {
    setCalendarData(newData);
    socket.emit("update-calendar", { calendarId, calendarData: newData });

    if (auth.currentUser) {
      try {
        await setDoc(doc(db, "calendars", calendarId), newData);
      } catch (error) {
        console.error("Error syncing to Firestore:", error);
      }
    }
  }, [calendarId]);

  const handleLogin = useCallback((name: string, color: string) => {
    const newUser: User = { 
      id: Math.random().toString(36).substr(2, 9), 
      name, 
      color,
      syncTheme: true,
      themeColor: color,
      darkMode: false
    };
    setUser(newUser);
    localStorage.setItem("worksync_user", JSON.stringify(newUser));

    const updatedUsers = [...(calendarData.users || [])];
    const isMember = updatedUsers.find(u => u.id === newUser.id);

    if (!isMember) {
      updatedUsers.push({ id: newUser.id, name: newUser.name, color: newUser.color });
      updateCalendar({ ...calendarData, users: updatedUsers });
    }
  }, [calendarData, updateCalendar]);

  const handleUpdateUser = useCallback(async (updates: Partial<User>) => {
    if (!user) return;
    const updatedUser = { ...user, ...updates };
    setUser(updatedUser);
    localStorage.setItem("worksync_user", JSON.stringify(updatedUser));

    if (auth.currentUser) {
      try {
        await updateDoc(doc(db, "users", auth.currentUser.uid), updates);
      } catch (error) {
        console.error("Error updating user in Firestore:", error);
      }
    }

    if (updates.color || updates.name) {
      const updatedUsers = (calendarData.users || []).map(u => 
        u.id === user.id ? { ...u, name: updatedUser.name, color: updatedUser.color } : u
      );
      updateCalendar({ ...calendarData, users: updatedUsers });
    }
  }, [user, calendarData, updateCalendar]);

  const isMember = useMemo(() => (calendarData.users || []).some(u => u.id === user?.id), [calendarData.users, user?.id]);
  const isPending = useMemo(() => (calendarData.pendingUsers || []).some(u => u.id === user?.id), [calendarData.pendingUsers, user?.id]);
  const isAdmin = useMemo(() => calendarData.ownerId === user?.id, [calendarData.ownerId, user?.id]);
  
  const mainRef = useRef<HTMLElement>(null);
  useKineticScroll(mainRef as any);

  useEffect(() => {
    if (user && calendarId) {
      const users = calendarData.users || [];
      const pending = calendarData.pendingUsers || [];
      const isUserMember = users.some(u => u.id === user.id);
      const isUserPending = pending.some(u => u.id === user.id);

      if (!isUserMember && !isUserPending) {
        if (!calendarData.ownerId) {
          updateCalendar({
            ...calendarData,
            ownerId: user.id,
            users: [...users, { id: user.id, name: user.name, color: user.color }]
          });
        } else {
          updateCalendar({
            ...calendarData,
            pendingUsers: [...pending, { id: user.id, name: user.name, color: user.color }]
          });
        }
      }
    }
  }, [user, calendarId, calendarData.ownerId]);

  if (!user) {
    return (
      <LoginScreen 
        onLogin={handleLogin} 
        onSocialLogin={handleSocialLogin}
        onEmailLogin={handleEmailLogin}
        onPhoneLogin={handlePhoneLogin}
        onVerifyCode={handleVerifyCode}
        calendarUsers={calendarData.users || []} 
        t={t}
      />
    );
  }

  if (isPending) {
    return (
      <PendingScreen 
        user={user}
        isDarkMode={isDarkMode}
        primaryColor={primaryColor}
        onLogout={handleLogout}
        t={t}
      />
    );
  }

  return (
    <div className={cn(
      "min-h-screen transition-all duration-700 pb-24 selection:bg-blue-500/30",
      isDarkMode 
        ? "bg-[#050505] text-white selection:text-blue-200" 
        : "bg-[#FAFAFA] text-slate-900 selection:text-blue-900"
    )}>
      {/* Decorative Background Elements */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className={cn(
          "absolute -top-[20%] -left-[10%] w-[70%] h-[70%] rounded-full blur-[120px] opacity-20 transition-colors duration-1000",
          isDarkMode ? "bg-blue-900/40" : "bg-blue-100/60"
        )} />
        <div className={cn(
          "absolute -bottom-[10%] -right-[5%] w-[60%] h-[60%] rounded-full blur-[100px] opacity-10 transition-colors duration-1000",
          isDarkMode ? "bg-purple-900/30" : "bg-purple-100/40"
        )} />
      </div>

      {/* Header */}
      <header className={cn(
        "px-6 py-5 sticky top-0 z-40 flex justify-between items-center transition-all duration-300 backdrop-blur-2xl border-b",
        isDarkMode 
          ? "bg-black/60 border-white/[0.03] shadow-[0_4px_20px_-10px_rgba(0,0,0,0.5)]" 
          : "bg-white/70 border-slate-200/60 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.05)]"
      )}>
        <div className="flex flex-col group cursor-default">
          <h1 className="font-display font-black text-2xl tracking-tighter transition-all group-hover:tracking-normal duration-500">
            <span className={cn(
              "text-gradient bg-linear-to-br",
              isDarkMode ? "from-white via-slate-200 to-slate-400" : "from-slate-900 via-slate-700 to-slate-600"
            )}>WorkSync</span>
          </h1>
          <p className="tech-label mt-[-2px] tracking-[0.25em]">
            {calendarData.name}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => handleTabChange("calendar")}
            className={cn(
              "w-10 h-10 rounded-2xl flex items-center justify-center transition-all active:scale-90 hover:scale-105",
              isDarkMode 
                ? "bg-white/[0.03] text-slate-400 hover:text-white border border-white/[0.05] hover:bg-white/[0.08]" 
                : "bg-white text-slate-500 border border-slate-200/60 shadow-soft hover:bg-slate-50 hover:text-slate-900"
            )}
          >
            <CalendarDays size={18} strokeWidth={2} />
          </button>
          <button 
            onClick={() => handleTabChange("settings")}
            className="w-10 h-10 rounded-2xl flex items-center justify-center text-white text-sm font-black border shadow-lg transition-all active:scale-90 hover:scale-110 hover:rotate-3"
            style={{ 
              backgroundColor: user.color, 
              borderColor: isDarkMode ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.08)",
              boxShadow: `0 8px 16px -4px ${user.color}44`
            }}
          >
            {user.name.charAt(0).toUpperCase()}
          </button>
        </div>
      </header>

      <main ref={mainRef} className="w-full max-w-[420px] mx-auto px-4 relative z-10 overflow-y-auto no-scrollbar h-[calc(100vh-140px)]">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={activeTab}
            custom={direction}
            initial={{ opacity: 0, x: direction * 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -20 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.1}
            onDragEnd={(_, info) => {
              const threshold = 50;
              const allTabs: ("calendar" | "finance" | "goals" | "share" | "settings")[] = ["calendar", "finance", "goals", "share", "settings"];
              const availableTabs = allTabs.filter(t => t !== 'goals' || user.showGoals);
              const currentIndex = availableTabs.indexOf(activeTab as any);
              
              if (info.offset.x > threshold && currentIndex > 0) {
                handleTabChange(availableTabs[currentIndex - 1]);
              } else if (info.offset.x < -threshold && currentIndex < availableTabs.length - 1) {
                handleTabChange(availableTabs[currentIndex + 1]);
              }
            }}
            className="w-full"
          >
            {activeTab === "calendar" ? (
              <CalendarView 
                currentMonth={currentMonth}
                setCurrentMonth={setCurrentMonth}
                calendarData={calendarData}
                updateCalendar={updateCalendar}
                user={user}
                onDateClick={(date) => {
                  setSelectedDate(date);
                  setIsModalOpen(true);
                }}
                primaryColor={primaryColor}
                isDarkMode={isDarkMode}
                t={t}
                currentLocale={currentLocale}
                calendarMode={calendarMode}
                setCalendarMode={setCalendarMode}
              />
            ) : activeTab === "finance" ? (
              <FinanceView 
                calendarData={calendarData}
                updateCalendar={updateCalendar}
                primaryColor={primaryColor}
                isDarkMode={isDarkMode}
                t={t}
                currentLocale={currentLocale}
              />
            ) : activeTab === "goals" ? (
              <GoalsView 
                calendarData={calendarData}
                user={user}
                isDarkMode={isDarkMode}
                primaryColor={primaryColor}
                onUpdateUser={handleUpdateUser}
                t={t}
              />
            ) : activeTab === "share" ? (
              <ShareView 
                calendarId={calendarId}
                calendarData={calendarData}
                updateCalendar={updateCalendar}
                primaryColor={primaryColor}
                isDarkMode={isDarkMode}
                isAdmin={isAdmin}
                t={t}
              />
            ) : (
              <SettingsComponent 
                user={user}
                onUpdateUser={handleUpdateUser}
                onLogout={handleLogout}
                onLinkAccount={handleLinkAccount}
                onLinkEmail={handleLinkEmail}
                onLinkPhone={handleLinkPhone}
                onVerifyLinkCode={handleVerifyLinkCode}
                isDarkMode={isDarkMode}
                calendarUsers={calendarData.users || []}
                firebaseUser={firebaseUser}
                language={language}
                onUpdateLanguage={(lang) => {
                  setLanguage(lang);
                  handleUpdateUser({ language: lang });
                }}
                t={t}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Navigation Bar */}
      <nav className={cn(
        "fixed bottom-4 left-4 right-4 h-20 px-6 flex justify-around items-center z-50 transition-all duration-500 backdrop-blur-3xl rounded-[32px] border",
        isDarkMode 
          ? "bg-black/60 border-white/[0.05] shadow-[0_20px_40px_rgba(0,0,0,0.6)]" 
          : "bg-white/80 border-slate-200/60 shadow-[0_20px_40px_rgba(0,0,0,0.08)]"
      )}>
        {[
          { id: 'calendar', icon: CalendarDays, label: t('calendar') },
          { id: 'finance', icon: DollarSign, label: t('finance') },
          ...(user.showGoals ? [{ id: 'goals', icon: TrendingUp, label: t('meta_financeira') }] : []),
          ...(isMember ? [{ id: 'share', icon: Share2, label: t('share') }] : [])
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button 
              key={tab.id}
              onClick={() => handleTabChange(tab.id as any)}
              className={cn(
                "relative flex flex-col items-center justify-center gap-1 group transition-all duration-300",
                isActive ? "scale-110" : "opacity-40 hover:opacity-100"
              )}
            >
              <div className={cn(
                "p-3 rounded-2xl transition-all duration-500",
                isActive 
                  ? "bg-blue-500/10 text-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.2)]" 
                  : "text-slate-500"
              )} style={isActive ? { color: primaryColor, backgroundColor: `${primaryColor}15` } : {}}>
                <tab.icon size={22} strokeWidth={isActive ? 2.5 : 2} />
              </div>
              
              {isActive && (
                <motion.div 
                  layoutId="active-dot"
                  className="w-1 h-1 rounded-full absolute -bottom-2"
                  style={{ backgroundColor: primaryColor }}
                />
              )}

              {tab.id === 'share' && (calendarData.pendingUsers || []).length > 0 && (
                <div className="absolute top-1 right-1 w-4 h-4 bg-amber-500 rounded-full border-2 border-white dark:border-black flex items-center justify-center text-[8px] font-black text-white">
                  {(calendarData.pendingUsers || []).length}
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <AnimatePresence>
        {isModalOpen && selectedDate && (
          <DayModal 
            date={selectedDate}
            user={user}
            calendarData={calendarData}
            updateCalendar={updateCalendar}
            onClose={() => setIsModalOpen(false)}
            initialTab={calendarMode === 'expenses' ? 'expenses' : 'commitments'}
            onSave={(workDays, expenses) => {
              // Extract all dates affected by incoming workDays
              const affectedWorkDates = workDays.map(wd => format(parseISO(wd.date), "yyyy-MM-dd"));
              
              const updatedWorkDays = [...(calendarData.workDays || [])].filter(wd => {
                const wdDateStr = format(parseISO(wd.date), "yyyy-MM-dd");
                const isAffected = affectedWorkDates.includes(wdDateStr);
                
                // If it's an affected date, only keep entries for OTHER users 
                // OR entries of different types (if we don't want to overwrite EVERYTHING)
                // Actually, the requirement says "easy for users to quickly fill recurring work schedules".
                // So if I'm saving "Work", I should probably override existing "Work" on those days.
                if (isAffected && wd.userId === user.id) {
                  // Check if the incoming workDays has an entry of the same type for this date
                  const hasSameType = workDays.some(nwd => 
                    format(parseISO(nwd.date), "yyyy-MM-dd") === wdDateStr && 
                    (nwd.type === wd.type || (!nwd.type && wd.type === 'work') || (!wd.type && nwd.type === 'work'))
                  );
                  return !hasSameType;
                }
                return true;
              });

              // Expenses still only apply to the selected date as per requirements (mostly)
              const updatedExpenses = [...(calendarData.expenses || [])].filter(e => !isSameDay(parseISO(e.date), selectedDate));
              
              updateCalendar({
                ...calendarData,
                workDays: [...updatedWorkDays, ...workDays],
                expenses: [...updatedExpenses, ...expenses]
              });
              setIsModalOpen(false);
            }}
            primaryColor={primaryColor}
            isDarkMode={isDarkMode}
            t={t}
            currentLocale={currentLocale}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
