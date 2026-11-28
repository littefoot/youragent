import React, { useState } from "react";
import { Lock, Unlock, Eye, EyeOff, AlertCircle, KeyRound } from "lucide-react";
import { getApiUrl } from "../App";

interface LockScreenProps {
  onUnlock: (validToken: string) => void;
  baseUrl: string;
}

export const LockScreen: React.FC<LockScreenProps> = ({ onUnlock, baseUrl }) => {
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [isShaking, setIsShaking] = useState(false);

  // Trigger error feedback animation
  const triggerError = (msg: string) => {
    setErrorMsg(msg);
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 500);
  };

  // Attempt verification against the backend
  const handleVerify = async (candidatePin?: string) => {
    const pinToTest = (candidatePin !== undefined ? candidatePin : pin).trim();
    if (!pinToTest) {
      triggerError("Please enter your Master PIN or Passphrase.");
      return;
    }

    setIsVerifying(true);
    setErrorMsg(null);

    try {
      const url = getApiUrl("/api/auth/verify", baseUrl);
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: pinToTest }),
      });

      if (res.ok) {
        if (rememberDevice) {
          localStorage.setItem("kairos_token", pinToTest);
        } else {
          sessionStorage.setItem("kairos_token", pinToTest);
          localStorage.removeItem("kairos_token");
        }
        onUnlock(pinToTest);
      } else if (res.status === 429) {
        triggerError("Rate limit exceeded (5 attempts). Please wait 15 minutes before retrying.");
      } else {
        triggerError("Access Denied: Incorrect Master PIN or Passphrase.");
        setPin("");
      }
    } catch {
      // Offline fallback: if service worker is active and user has previously verified
      const cachedToken = localStorage.getItem("kairos_token");
      if (cachedToken && cachedToken === pinToTest) {
        onUnlock(pinToTest);
      } else {
        triggerError("Cannot reach sovereign node. Verify host machine is online.");
      }
    } finally {
      setIsVerifying(false);
    }
  };

  // 1-Tap Numeric Touch Pad (Mobile Optimized)
  const handleNumClick = (digit: string) => {
    if (pin.length < 32) {
      const next = pin + digit;
      setPin(next);
      setErrorMsg(null);
    }
  };

  const handleBackspace = () => {
    setPin((prev: string) => prev.slice(0, -1));
    setErrorMsg(null);
  };

  const handleClear = () => {
    setPin("");
    setErrorMsg(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#f5f5f5] text-stone-800 select-none overflow-y-auto antialiased">
      {/* Subtle Architectural Dot Pattern */}
      <div
        className="fixed inset-0 pointer-events-none opacity-40"
        style={{
          backgroundImage: "radial-gradient(#d1d5db 1px, transparent 1px)",
          backgroundSize: "24px 24px"
        }}
      />

      {/* Main Protoss Light Card */}
      <div
        className={`w-full max-w-sm sm:max-w-md bg-white border border-stone-200/90 rounded-2xl sm:rounded-3xl p-6 sm:p-8 shadow-xl shadow-stone-200/60 relative transition-transform ${
          isShaking ? "animate-[shake_0.5s_ease-in-out]" : ""
        }`}
      >
        {/* Canonical Protoss Technical Eyebrow */}
        <div className="flex items-center justify-between gap-2 mb-6 pb-4 border-b border-stone-100">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-stone-700">
              PROTOSS SOVEREIGN NODE
            </span>
          </div>
          <span className="rounded-[6px] border border-stone-200 bg-stone-50 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-stone-600">
            LOCKED
          </span>
        </div>

        {/* Brand Lockup & Title */}
        <div className="text-center mb-6">
          <div className="mx-auto w-12 h-12 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-800 shadow-2xs mb-3">
            <Lock size={22} className="text-stone-800" />
          </div>
          <h1 className="text-sm font-bold uppercase tracking-[0.2em] text-stone-900">
            PROTOSS <span className="font-mono text-stone-400 font-normal">/</span> KAIROS
          </h1>
          <p className="text-xs text-stone-500 mt-1 max-w-xs mx-auto">
            Protected endpoint for <span className="font-mono font-medium text-stone-700">kairos.protoss.ca</span>. Enter your Master PIN to unlock.
          </p>
        </div>

        {/* PIN Entry Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleVerify();
          }}
          className="space-y-4"
        >
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
              <KeyRound size={16} />
            </div>
            <input
              type={showPin ? "text" : "password"}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="Enter Master PIN"
              autoFocus
              autoComplete="current-password"
              className="w-full pl-10 pr-10 py-3 bg-stone-50 border border-stone-200 rounded-xl text-center text-base sm:text-lg font-mono text-stone-900 placeholder-stone-400 focus:outline-none focus:bg-white focus:border-stone-900 focus:ring-1 focus:ring-stone-900/10 transition-all tracking-widest"
            />
            <button
              type="button"
              onClick={() => setShowPin(!showPin)}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-stone-400 hover:text-stone-700 transition-colors"
              title={showPin ? "Hide" : "Show"}
            >
              {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-medium">
              <AlertCircle size={15} className="shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Clean Tactile Numeric Pad */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleNumClick(num.toString())}
                className="py-3 bg-stone-50 hover:bg-stone-100 active:bg-stone-200 active:scale-[0.98] rounded-xl text-base font-mono font-bold text-stone-800 border border-stone-200/80 transition-all shadow-2xs"
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              onClick={handleClear}
              className="py-3 bg-stone-50 hover:bg-stone-100 active:bg-stone-200 rounded-xl text-xs font-mono font-bold text-stone-500 border border-stone-200/80 transition-all"
            >
              CLR
            </button>
            <button
              type="button"
              onClick={() => handleNumClick("0")}
              className="py-3 bg-stone-50 hover:bg-stone-100 active:bg-stone-200 active:scale-[0.98] rounded-xl text-base font-mono font-bold text-stone-800 border border-stone-200/80 transition-all shadow-2xs"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              className="py-3 bg-stone-50 hover:bg-stone-100 active:bg-stone-200 rounded-xl text-xs font-mono font-bold text-stone-500 border border-stone-200/80 transition-all"
            >
              ⌫
            </button>
          </div>

          {/* Remember Device Toggle */}
          <div className="flex items-center justify-between text-xs text-stone-500 pt-1 px-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
                className="rounded border-stone-300 text-stone-900 focus:ring-0 focus:ring-offset-0"
              />
              <span className="font-medium text-stone-600">Remember this device</span>
            </label>
            <span className="text-[11px] text-stone-400 font-mono">100% On-Prem</span>
          </div>

          {/* Submit Action Button */}
          <button
            type="submit"
            disabled={isVerifying}
            className="w-full py-3.5 bg-stone-900 hover:bg-stone-800 active:bg-black active:scale-[0.99] text-white font-semibold rounded-xl text-xs sm:text-sm tracking-wider uppercase transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isVerifying ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Verifying...</span>
              </>
            ) : (
              <>
                <Unlock size={16} />
                <span>Unlock Terminal</span>
              </>
            )}
          </button>
        </form>

        {/* Security Micro-Proof Footer */}
        <div className="mt-6 pt-4 border-t border-stone-100 flex items-center justify-between text-[10px] font-mono text-stone-400">
          <span>AIR-GAPPED AUTH</span>
          <span>BRUTE-FORCE GUARDED</span>
        </div>
      </div>
    </div>
  );
};
