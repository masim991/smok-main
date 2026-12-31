import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '@supabase/supabase-js';
import React, { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { eraseAccountData } from '@/lib/accountStorage';
import { errorMessage } from '@/lib/errorMessage';
import i18n from 'i18next';
import { SESSION_KEY, supabase } from '@/lib/supabase';

// 인증된 사용자 최소 정보 모델
type AuthUser = {
  id: string;
  email?: string | null;
  nickname?: string | null;
};

// The account signed in on this phone, read without the server: `getSession` waits for it once the hour-long token has run out.
const storedUser = async (): Promise<User | null> => {
  try {
    return JSON.parse(await AsyncStorage.getItem(SESSION_KEY) ?? 'null')?.user ?? null;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
};

const toAuthUser = (u: User | null | undefined): AuthUser | null =>
  u ? { id: u.id, email: u.email, nickname: u.user_metadata?.nickname ?? null } : null;

// Auth 전역 컨텍스트가 제공하는 기능의 타입 정의
interface AuthContextType {
  isAuthenticated: boolean;
  user: AuthUser | null;
  loading: boolean;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<{ error?: string }>; // 이메일/비밀번호 로그인
  signUp: (email: string, password: string, nickname?: string) => Promise<{ error?: string; emailSent?: boolean }>; // 회원가입
  sendResetCode: (email: string) => Promise<{ error?: string }>;
  // With the code from the e-mail. `signedIn` tells that the code was accepted, so only the password has to be tried again.
  resetPassword: (email: string, code: string | null, password: string) => Promise<{ error?: string; signedIn: boolean }>;
  signOut: () => Promise<void>; // 로그아웃
  updateNickname: (nickname: string) => Promise<{ error?: string }>; // 닉네임 업데이트
  deleteAccount: () => Promise<{ error?: string }>; // 계정 삭제
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  // Set while the user signs out or deletes the account. Any other sign-out is an expired one, and the login page says so.
  const leaving = useRef(false);

  // 앱 시작/세션 변경 시 현재 로그인 사용자 상태 동기화
  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const stored = await storedUser();
        if (mounted) setUser(toAuthUser(stored));
      } catch (error) {
        if (mounted) setAuthError(errorMessage(error));
      } finally {
        if (mounted) setLoading(false);
      }
    };
    init();

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      // The library starts without a session when it cannot reach the server; a refused one comes as SIGNED_OUT.
      if (!session && event === 'INITIAL_SESSION') return;
      setAuthError(session || leaving.current ? null : i18n.t('auth.expired'));
      setUser(toAuthUser(session?.user));
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // 이메일/비밀번호 로그인
  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: errorMessage(error) };
      return {};
    } catch (e: any) {
      return { error: errorMessage(e) };
    }
  };

  // 회원가입: user_metadata에 닉네임 저장
  const signUp = async (
    email: string,
    password: string,
    nickname?: string
  ): Promise<{ error?: string; emailSent?: boolean }> => {
    setLoading(true);
    try {
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            nickname: nickname ?? null,
            avatar_url: '', // 나중에 프로필 이미지 업로드용
            updated_at: new Date().toISOString(),
          },
        },
      });

      if (signUpError) {
        return { error: errorMessage(signUpError) };
      }

      // The database trigger handle_new_user creates the profile row. Before e-mail confirmation there is no session to write it with.
      return { emailSent: true };
    } catch (e: any) {
      console.error('회원가입 오류:', e);
      return { error: errorMessage(e) };
    } finally {
      setLoading(false);
    }
  };

  const sendResetCode = async (email: string) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email);
      return error ? { error: errorMessage(error) } : {};
    } catch (e) {
      return { error: errorMessage(e) };
    }
  };

  const resetPassword = async (email: string, code: string | null, password: string) => {
    let signedIn = code === null;
    try {
      if (code !== null) {
        const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'recovery' });
        if (error) return { error: errorMessage(error), signedIn };
        signedIn = true;
      }
      const { error } = await supabase.auth.updateUser({ password });
      if (error) return { error: errorMessage(error), signedIn };
      // Whoever knew the old password must not stay signed in. The new password already holds, so a failure here is only logged.
      const others = await supabase.auth.signOut({ scope: 'others' });
      if (others.error) console.warn('[auth] other devices stay signed in', others.error.message);
      return { signedIn };
    } catch (e) {
      return { error: errorMessage(e), signedIn };
    }
  };

  // 로그아웃
  const signOut = async () => {
    // The default signs the account out on every device, and each of them then drops its reminders and stay place.
    leaving.current = true;
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
    } finally {
      leaving.current = false;
    }
  };

  // 닉네임 업데이트: auth.user_metadata 갱신 후 로컬 상태 동기화
  const updateNickname = async (nickname: string) => {
    try {
      const { error, data } = await supabase.auth.updateUser({ data: { nickname } });
      if (error) return { error: errorMessage(error) };
      setUser(toAuthUser(data.user));
      return {};
    } catch (e: any) {
      return { error: errorMessage(e) };
    }
  };

  // Only the server function can confirm complete account deletion.
  const deleteAccount = async (): Promise<{ error?: string }> => {
    try {
      const { data, error: getUserError } = await supabase.auth.getUser();
      // An earlier try deleted the account but its answer was lost: only the phone is left to clean.
      const alreadyGone = getUserError?.code === 'user_not_found';
      if (getUserError && !alreadyGone) return { error: errorMessage(getUserError) };
      const uid = alreadyGone ? user?.id : data.user?.id;
      if (!uid) return { error: i18n.t('auth.errors.session') };
      if (!alreadyGone) {
        const result = await supabase.functions.invoke('delete-user', { body: {} });
        if (result.error) {
          console.warn('[auth] account not deleted', result.error);
          return { error: i18n.t('settings.deleteFailed') };
        }
        if (result.data?.deleted !== true || result.data?.userId !== uid) {
          return { error: i18n.t('settings.deleteFailed') };
        }
      }
      // The account is gone, so signing out must go on even if the phone cannot remove its records.
      const erased = await eraseAccountData(AsyncStorage, uid).then(() => true, e => { console.error('[auth] records stay on the phone', e); return false; });
      leaving.current = true;
      const signOutResult = await supabase.auth.signOut().finally(() => { leaving.current = false; });
      if (signOutResult.error) return { error: i18n.t('settings.deletedNotSignedOut') };
      setUser(null);
      return erased ? {} : { error: i18n.t('settings.deletedNotPhone') };
    } catch (e: any) {
      return { error: errorMessage(e) };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated: !!user,
        user,
        loading,
        authError,
        signIn,
        signUp,
        sendResetCode,
        resetPassword,
        signOut,
        updateNickname,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
