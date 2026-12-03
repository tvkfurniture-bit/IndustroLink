import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isBackendConfigured } from '../config/siteConfig';
import { apiClient, tokenStore } from '../services/apiClient';
import {
  AppNotification,
  AuthSessionData,
  Organization,
  SupplierProfile,
  User,
  Vertical
} from '../types';

export interface ToastMessage {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
}

interface AuthContextValue {
  user: User | null;
  organization: Organization | null;
  supplierProfile: SupplierProfile | null;
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  isAuthenticated: boolean;
  toasts: ToastMessage[];
  showToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  login: (email: string, password: string, requireAdmin?: boolean) => Promise<AuthSessionData>;
  register: (payload: {
    role: 'BUYER' | 'SUPPLIER';
    email: string;
    password: string;
    fullName: string;
    orgName: string;
    industryVertical: Vertical;
    country: string;
    city?: string;
    taxRegNo?: string;
    website?: string;
    factoryCapacityDesc?: string;
  }) => Promise<AuthSessionData>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  markNotificationRead: (notifId?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const REF_STORAGE_KEY = 'IND_REF_CODE';
const UTM_STORAGE_KEY = 'IND_UTM_CODE';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [supplierProfile, setSupplierProfile] = useState<SupplierProfile | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastMessage['type'] = 'info') => {
      const id = String(Date.now()) + '_' + Math.random().toString(36).slice(2, 6);
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast]
  );

  const refreshMe = useCallback(async () => {
    const token = tokenStore.get();
    if (!token || !isBackendConfigured()) {
      setUser(null);
      setOrganization(null);
      setSupplierProfile(null);
      setNotifications([]);
      setLoading(false);
      return;
    }

    try {
      const res = await apiClient.getMe();
      setUser(res.user);
      setOrganization(res.organization);
      setSupplierProfile(res.supplierProfile);
      setNotifications(res.notifications || []);
    } catch {
      tokenStore.clear();
      setUser(null);
      setOrganization(null);
      setSupplierProfile(null);
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Capture referral / UTM params from URL search or HashRouter query string
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const hashParts = window.location.hash.split('?');
      const hashParams = new URLSearchParams(hashParts[1] || '');
      const ref = (searchParams.get('ref') || hashParams.get('ref') || '').trim().toUpperCase();
      const utm = (
        searchParams.get('utm_campaign') ||
        searchParams.get('utm') ||
        hashParams.get('utm_campaign') ||
        hashParams.get('utm') ||
        ''
      ).trim();

      if (ref) window.sessionStorage.setItem(REF_STORAGE_KEY, ref);
      if (utm) window.sessionStorage.setItem(UTM_STORAGE_KEY, utm);

      if ((ref || utm) && isBackendConfigured()) {
        apiClient.trackGrowthClick(ref, utm).catch(() => undefined);
      }
    } catch {
      // Ignore URL parsing errors
    }

    refreshMe();
  }, [refreshMe]);

  const login = useCallback(
    async (email: string, password: string, requireAdmin = false) => {
      const data = await apiClient.login({ email, password, requireAdmin });
      tokenStore.set(data.token);
      setUser(data.user);
      setOrganization(data.organization);
      await refreshMe();
      return data;
    },
    [refreshMe]
  );

  const register = useCallback(
    async (payload: {
      role: 'BUYER' | 'SUPPLIER';
      email: string;
      password: string;
      fullName: string;
      orgName: string;
      industryVertical: Vertical;
      country: string;
      city?: string;
      taxRegNo?: string;
      website?: string;
      factoryCapacityDesc?: string;
    }) => {
      let referredByCode = '';
      let utmCode = '';
      try {
        referredByCode = window.sessionStorage.getItem(REF_STORAGE_KEY) || '';
        utmCode = window.sessionStorage.getItem(UTM_STORAGE_KEY) || '';
      } catch {
        // Ignore storage read error
      }

      const data = await apiClient.register({
        ...payload,
        referredByCode,
        utmCode
      });
      tokenStore.set(data.token);
      setUser(data.user);
      setOrganization(data.organization);
      await refreshMe();
      return data;
    },
    [refreshMe]
  );

  const logout = useCallback(async () => {
    try {
      if (tokenStore.get() && isBackendConfigured()) {
        await apiClient.logout();
      }
    } catch {
      // Proceed with local cleanup even if session already expired
    } finally {
      tokenStore.clear();
      setUser(null);
      setOrganization(null);
      setSupplierProfile(null);
      setNotifications([]);
    }
  }, []);

  const markNotificationRead = useCallback(async (notifId?: string) => {
    try {
      await apiClient.markNotificationsRead(notifId);
      setNotifications((prev) =>
        prev.map((n) => (!notifId || n.notifId === notifId ? { ...n, isRead: true } : n))
      );
    } catch {
      // Non-critical UI action
    }
  }, []);

  const unreadCount = notifications.filter((n) => n.isRead !== true && n.isRead !== 'true').length;

  return (
    <AuthContext.Provider
      value={{
        user,
        organization,
        supplierProfile,
        notifications,
        unreadCount,
        loading,
        isAuthenticated: Boolean(user),
        toasts,
        showToast,
        dismissToast,
        login,
        register,
        logout,
        refreshMe,
        markNotificationRead
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
