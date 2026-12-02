import { useMemo, useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { BrainCircuit, Eye, EyeOff, Loader2, Lock, Mail, User } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";

export default function AuthPage({ mode = "login" }) {
  const isRegister = mode === "register";
  const { login, register, isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [name, setName] = useState("");
  const [email, setEmail] = useState(() => location.state?.prefillEmail || "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [isEmailConflict, setIsEmailConflict] = useState(false);

  useDocumentTitle(isRegister ? "Create Account — ResearchMind" : "Sign In — ResearchMind");

  const redirectTo = location.state?.from?.pathname || "/";
  const pendingTopic = location.state?.pendingTopic;
  const pendingCutoffYear = location.state?.pendingCutoffYear;
  const preservedState = useMemo(
    () => (pendingTopic ? { pendingTopic, pendingCutoffYear } : undefined),
    [pendingTopic, pendingCutoffYear]
  );

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      navigate(redirectTo, { replace: true, state: preservedState });
    }
  }, [authLoading, isAuthenticated, navigate, redirectTo, preservedState]);

  useEffect(() => {
    setError(null);
    setIsEmailConflict(false);
    setPassword("");
    setConfirmPassword("");
    if (location.state?.prefillEmail) {
      setEmail(location.state.prefillEmail);
    }
  }, [mode, location.state?.prefillEmail]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setIsEmailConflict(false);

    const trimmedEmail = email.trim();
    if (isRegister && name.trim().length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (isRegister && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await register({ name: name.trim(), email: trimmedEmail, password });
      } else {
        await login({ email: trimmedEmail, password });
      }
      navigate(redirectTo, { replace: true, state: preservedState });
    } catch (err) {
      setIsEmailConflict(isRegister && err.response?.status === 409);
      setError(err.response?.data?.error || err.message || "Authentication failed.");
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-tr from-brand-700 to-indigo-500 shadow-xs">
            <BrainCircuit className="h-5 w-5 text-white" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900">
            {isRegister ? "Create your ResearchMind workspace" : "Sign in to ResearchMind"}
          </h1>
          <p className="mt-1.5 text-xs text-slate-500">
            {isRegister
              ? "Save your literature reviews, knowledge graphs, and ranked hypotheses privately."
              : "Access your saved research sessions and run new multi-agent analyses."}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
          >
            <p>{error}</p>
            {isEmailConflict && (
              <Link
                to="/login"
                state={{ ...(location.state || {}), prefillEmail: email.trim() }}
                className="mt-1.5 inline-block font-semibold text-brand-700 underline hover:text-brand-800"
              >
                Sign in with this email instead &rarr;
              </Link>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {isRegister && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700">
                Full name
              </label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Dr. Ada Lovelace"
                  disabled={submitting}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700">
              Email address
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="researcher@university.edu"
                disabled={submitting}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700">
              Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete={isRegister ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? "At least 8 characters" : "Enter your password"}
                disabled={submitting}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-10 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {isRegister && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="block text-xs font-semibold text-slate-700"
              >
                Confirm password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-confirm-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  disabled={submitting}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting
              ? isRegister
                ? "Creating account..."
                : "Signing in..."
              : isRegister
              ? "Create Account"
              : "Sign In"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          {isRegister ? (
            <>
              Already have an account?{" "}
              <Link
                to="/login"
                state={location.state}
                className="font-semibold text-brand-600 hover:text-brand-700"
              >
                Sign in
              </Link>
            </>
          ) : (
            <>
              Don&apos;t have an account yet?{" "}
              <Link
                to="/register"
                state={location.state}
                className="font-semibold text-brand-600 hover:text-brand-700"
              >
                Create one
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
