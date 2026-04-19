import * as React from "react";
import { useState, useMemo, memo } from "react";
import { 
  Calendar as CalendarIcon, 
  X, 
  Mail, 
  Smartphone, 
  Lock, 
  ChevronRight, 
  ChevronLeft 
} from "lucide-react";
import { motion } from "motion/react";
import { RecaptchaVerifier } from "firebase/auth";
import { auth, googleProvider, facebookProvider } from "../firebase";
import { cn, USER_COLORS } from "../lib/utils";

interface LoginScreenProps {
  onLogin: (name: string, color: string) => void;
  onSocialLogin: (provider: any) => void;
  onEmailLogin: (email: string, pass: string, isSignUp: boolean) => void;
  onPhoneLogin: (phone: string, verifier: any) => Promise<any>;
  onVerifyCode: (result: any, code: string) => void;
  calendarUsers: any[];
  t: (key: string) => string;
}

export const LoginScreen = memo(({ 
  onLogin, 
  onSocialLogin, 
  onEmailLogin,
  onPhoneLogin,
  onVerifyCode,
  calendarUsers,
  t
}: LoginScreenProps) => {
  const [name, setName] = useState("");
  const [color, setColor] = useState("");
  const [authMode, setAuthMode] = useState<"initial" | "email" | "phone" | "verify">("initial");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [confirmationResult, setConfirmationResult] = useState<any>(null);

  const takenColors = useMemo(() => calendarUsers.map(u => u.color), [calendarUsers]);

  const handlePhoneSubmit = async () => {
    if (!phone) return;
    const verifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
      size: 'invisible'
    });
    const result = await onPhoneLogin(phone, verifier);
    if (result) {
      setConfirmationResult(result);
      setAuthMode("verify");
    }
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-8 overflow-y-auto">
      <div id="recaptcha-container"></div>
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-sm bg-[#111111] p-8 rounded-[32px] shadow-2xl border border-white/5 my-8"
      >
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-20 h-20 bg-white/5 rounded-[28px] flex items-center justify-center text-white mb-6 shadow-2xl border border-white/10 rotate-3">
            <CalendarIcon size={40} />
          </div>
          <h1 className="text-4xl font-black text-white mb-2 tracking-tight">WorkSync</h1>
          <p className="text-slate-400 font-medium text-sm">{t('app_description')}</p>
        </div>
        
        <div className="space-y-6">
          {authMode === "initial" ? (
            <>
              <div className="space-y-3">
                <button 
                  onClick={() => onSocialLogin(googleProvider)}
                  className="w-full bg-white/5 hover:bg-white/10 text-white font-bold py-4 rounded-2xl border border-white/10 transition-all flex items-center justify-center gap-3"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                  {t('login_google')}
                </button>
                <button 
                  onClick={() => onSocialLogin(facebookProvider)}
                  className="w-full bg-[#1877F2] hover:bg-[#1877F2]/90 text-white font-bold py-4 rounded-2xl transition-all flex items-center justify-center gap-3"
                >
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                  {t('login_facebook')}
                </button>
                <div className="grid grid-cols-2 gap-3">
                  <button 
                    onClick={() => setAuthMode("email")}
                    className="w-full bg-white/5 hover:bg-white/10 text-white font-bold py-3 rounded-2xl border border-white/10 transition-all flex items-center justify-center gap-2 text-xs"
                  >
                    <Mail size={16} />
                    {t('email')}
                  </button>
                  <button 
                    onClick={() => setAuthMode("phone")}
                    className="w-full bg-white/5 hover:bg-white/10 text-white font-bold py-3 rounded-2xl border border-white/10 transition-all flex items-center justify-center gap-2 text-xs"
                  >
                    <Smartphone size={16} />
                    {t('phone')}
                  </button>
                </div>
              </div>

              <div className="relative flex items-center py-2">
                <div className="flex-grow border-t border-white/5"></div>
                <span className="flex-shrink mx-4 text-[10px] font-black text-slate-600 uppercase tracking-widest">{t('or_use_locally')}</span>
                <div className="flex-grow border-t border-white/5"></div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">{t('your_name')}</label>
                <input 
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('name_placeholder')}
                  className="w-full px-5 py-4 bg-black border border-white/10 rounded-2xl focus:outline-none focus:ring-4 focus:ring-white/5 transition-all text-white font-bold placeholder:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">{t('your_color')}</label>
                <div className="grid grid-cols-4 gap-3">
                  {USER_COLORS.map((c) => {
                    const isTaken = takenColors.includes(c);
                    return (
                      <button
                        key={c}
                        onClick={() => !isTaken && setColor(c)}
                        disabled={isTaken}
                        className={cn(
                          "w-full aspect-square rounded-2xl border-4 transition-all shadow-sm relative",
                          color === c ? "border-white scale-110 rotate-6" : "border-transparent",
                          isTaken && "opacity-20 cursor-not-allowed grayscale"
                        )}
                        style={{ backgroundColor: c }}
                      >
                        {isTaken && <X size={12} className="absolute inset-0 m-auto text-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button 
                onClick={() => name && color && onLogin(name, color)}
                disabled={!name || !color}
                className="w-full bg-white text-black font-black py-5 rounded-2xl shadow-xl active:scale-95 transition-all disabled:opacity-30 flex items-center justify-center gap-3"
              >
                {t('enter_calendar')}
                <ChevronRight size={20} />
              </button>
            </>
          ) : authMode === "email" ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <button onClick={() => setAuthMode("initial")} className="p-2 text-slate-400 hover:text-white transition-colors">
                  <ChevronLeft size={20} />
                </button>
                <h2 className="text-lg font-bold text-white">{isSignUp ? t('create_account') : t('login_email')}</h2>
              </div>
              <div className="space-y-3">
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                  <input 
                    type="email" 
                    placeholder={t('email')}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-12 pr-5 py-4 bg-black border border-white/10 rounded-2xl focus:outline-none text-white font-bold"
                  />
                </div>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                  <input 
                    type="password" 
                    placeholder={t('password')}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-12 pr-5 py-4 bg-black border border-white/10 rounded-2xl focus:outline-none text-white font-bold"
                  />
                </div>
              </div>
              <button 
                onClick={() => onEmailLogin(email, password, isSignUp)}
                className="w-full bg-white text-black font-black py-4 rounded-2xl shadow-xl active:scale-95 transition-all"
              >
                {isSignUp ? t('sign_up') : t('sign_in')}
              </button>
              <button 
                onClick={() => setIsSignUp(!isSignUp)}
                className="w-full text-xs font-bold text-slate-400 uppercase tracking-widest hover:text-white transition-colors"
              >
                {isSignUp ? t('already_have_account') : t('dont_have_account')}
              </button>
            </div>
          ) : authMode === "phone" ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <button onClick={() => setAuthMode("initial")} className="p-2 text-slate-400 hover:text-white transition-colors">
                  <ChevronLeft size={20} />
                </button>
                <h2 className="text-lg font-bold text-white">Entrar com Telefone</h2>
              </div>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Use formato internacional: +55 11 99999-9999</p>
              <div className="relative">
                <Smartphone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                <input 
                  type="tel" 
                  placeholder="+55..."
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-12 pr-5 py-4 bg-black border border-white/10 rounded-2xl focus:outline-none text-white font-bold"
                />
              </div>
              <button 
                onClick={handlePhoneSubmit}
                className="w-full bg-white text-black font-black py-4 rounded-2xl shadow-xl active:scale-95 transition-all"
              >
                Enviar Código
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <button onClick={() => setAuthMode("phone")} className="p-2 text-slate-400 hover:text-white transition-colors">
                  <ChevronLeft size={20} />
                </button>
                <h2 className="text-lg font-bold text-white">{t('verify_code')}</h2>
              </div>
              <input 
                type="text" 
                placeholder={t('verify_code')}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full px-5 py-4 bg-black border border-white/10 rounded-2xl focus:outline-none text-white font-bold text-center tracking-[1em]"
              />
              <button 
                onClick={() => onVerifyCode(confirmationResult, code)}
                className="w-full bg-white text-black font-black py-4 rounded-2xl shadow-xl active:scale-95 transition-all"
              >
                Confirmar
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
});
