import type { Session, User } from "@supabase/supabase-js";
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type PropsWithChildren,
} from "react";
import {
    isSupabaseConfigured,
    supabase,
    supabaseConfigError,
} from "../services/supabase";

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  authLoading: boolean;
  signUp: (email: string, password: string) => Promise<string | null>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<string | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    let mounted = true;

    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) console.error("Gagal memuat sesi:", error.message);
      setSession(data.session);
      setLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) setSession(nextSession);
    });

    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    setAuthLoading(true);
    try {
      if (!isSupabaseConfigured || !supabase) return supabaseConfigError;
      const { error } = await supabase.auth.signUp({ email, password });
      return error?.message ?? null;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setAuthLoading(true);
    try {
      if (!isSupabaseConfigured || !supabase) return supabaseConfigError;

      const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
});

console.log("LOGIN ERROR:", error);
console.log("LOGIN SESSION:", data.session);

      if (!error) {
        const activeSession = data.session;
        setSession(activeSession);

        if (!activeSession) {
          const { data: sessionData, error: sessionError } =
            await supabase.auth.getSession();

          if (sessionError) return sessionError.message;
          setSession(sessionData.session);

          if (!sessionData.session) {
            return "Login berhasil, tetapi sesi belum aktif. Konfirmasi email akun lalu coba lagi.";
          }
        }

        return null;
      }

      if (error.message) {
        const message = error.message.toLowerCase();

        if (message.includes("email not confirmed") || message.includes("email_not_confirmed")) {
          return "Email belum dikonfirmasi. Konfirmasi email melalui Supabase Dashboard atau buka tautan verifikasi.";
        }

        if (message.includes("invalid login credentials")) {
          return "Email atau password salah. Pastikan email dan password sesuai akun yang sudah didaftarkan.";
        }

        return error.message;
      }

      return null;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthLoading(true);
    try {
      if (!isSupabaseConfigured || !supabase) return supabaseConfigError;
      const { error } = await supabase.auth.signOut();
      return error?.message ?? null;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      authLoading,
      signUp,
      signIn,
      signOut,
    }),
    [session, loading, authLoading, signUp, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth harus digunakan di dalam AuthProvider");
  return value;
}
