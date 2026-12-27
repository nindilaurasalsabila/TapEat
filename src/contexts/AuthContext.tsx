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

type UserRole = "admin" | "buyer" | null;

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  role: UserRole;
  roleLoading: boolean;
  loading: boolean;
  authLoading: boolean;
  signUp: (email: string, password: string) => Promise<string | null>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<string | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<UserRole>(null);

  const [loading, setLoading] = useState(true);
  const [roleLoading, setRoleLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);

  // Mengambil session Supabase
  useEffect(() => {
    let mounted = true;

    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      setRoleLoading(false);
      return;
    }

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;

        if (error) {
          console.error("Gagal memuat sesi:", error.message);
        }

        setSession(data.session);
        setLoading(false);
      })
      .catch((error) => {
        if (!mounted) return;

        console.error("Gagal memuat sesi:", error);
        setLoading(false);
      });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        setSession(nextSession);

        if (!nextSession) {
          setRole(null);
          setRoleLoading(false);
        }
      }
    });

    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  // Mengambil role pengguna dari tapeat_profiles
  useEffect(() => {
    let mounted = true;

    async function fetchRole() {
      if (!session?.user?.id || !isSupabaseConfigured || !supabase) {
        setRole(null);
        setRoleLoading(false);
        return;
      }

      setRoleLoading(true);

      const { data, error } = await supabase
        .from("tapeat_profiles")
        .select("role")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (!mounted) return;

      if (error) {
        console.error("Gagal mengambil role:", error.message);
        setRole(null);
      } else if (data?.role === "admin" || data?.role === "buyer") {
        setRole(data.role);
      } else {
        setRole(null);
      }

      setRoleLoading(false);
    }

    fetchRole();

    return () => {
      mounted = false;
    };
  }, [session?.user?.id]);

  // Registrasi pembeli
  const signUp = useCallback(async (email: string, password: string) => {
    setAuthLoading(true);

    try {
      if (!isSupabaseConfigured || !supabase) {
        return supabaseConfigError;
      }

      const { error } = await supabase.auth.signUp({
        email,
        password,
      });

      return error?.message ?? null;
    } catch (error) {
      console.error("Gagal registrasi:", error);
      return error instanceof Error
        ? error.message
        : "Registrasi gagal. Silakan coba lagi.";
    } finally {
      setAuthLoading(false);
    }
  }, []);

  // Login pembeli atau admin
  const signIn = useCallback(async (email: string, password: string) => {
    setAuthLoading(true);

    try {
      if (!isSupabaseConfigured || !supabase) {
        return supabaseConfigError;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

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

      const message = error.message.toLowerCase();

      if (
        message.includes("email not confirmed") ||
        message.includes("email_not_confirmed")
      ) {
        return "Email belum dikonfirmasi. Konfirmasi email melalui Supabase Dashboard atau buka tautan verifikasi.";
      }

      if (message.includes("invalid login credentials")) {
        return "Email atau password salah. Pastikan email dan password sesuai akun yang sudah didaftarkan.";
      }

      return error.message;
    } catch (error) {
      console.error("Gagal login:", error);
      return error instanceof Error
        ? error.message
        : "Login gagal. Silakan coba lagi.";
    } finally {
      setAuthLoading(false);
    }
  }, []);

  // Logout
  const signOut = useCallback(async () => {
    setAuthLoading(true);

    try {
      if (!isSupabaseConfigured || !supabase) {
        return supabaseConfigError;
      }

      const { error } = await supabase.auth.signOut();

      if (error) {
        console.error("Gagal logout:", error.message);
        return error.message;
      }

      // Bersihkan session dan role setelah logout berhasil
      setSession(null);
      setRole(null);
      setRoleLoading(false);

      return null;
    } catch (error) {
      console.error("Gagal logout:", error);

      return error instanceof Error
        ? error.message
        : "Tidak dapat keluar dari akun.";
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      role,
      roleLoading,
      loading,
      authLoading,
      signUp,
      signIn,
      signOut,
    }),
    [session, role, roleLoading, loading, authLoading, signUp, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);

  if (!value) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider");
  }

  return value;
}
