import React, { createContext, useContext, useState, useEffect } from 'react';
import { getItem, setItem, removeItem } from '../api/storage';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({
    isLoading: true,
    isSignedIn: false,
    user: null,
    userRole: null,
  });

  useEffect(() => {
    restoreToken();
  }, []);

  async function restoreToken() {
    try {
      const access = await getItem('access_token');
      const userStr = await getItem('user');
      if (access && userStr) {
        const user = JSON.parse(userStr);
        setState({ isLoading: false, isSignedIn: true, user, userRole: user.role });
      } else {
        setState({ isLoading: false, isSignedIn: false, user: null, userRole: null });
      }
    } catch {
      setState({ isLoading: false, isSignedIn: false, user: null, userRole: null });
    }
  }

  async function signIn(email, password) {
    const data = await api.post('/core/login/', { email, password });
    const user = {
      first_name: data.first_name,
      last_name: data.last_name,
      email: data.email,
      role: data.role,
      company_id: data.company_id,
    };
    await setItem('access_token', data.access);
    await setItem('refresh_token', data.refresh);
    await setItem('user', JSON.stringify(user));
    await setItem('user_role', data.role);
    setState({
      isLoading: false,
      isSignedIn: true,
      user,
      userRole: data.role,
    });
    return data;
  }

  async function signOut() {
    await removeItem('access_token');
    await removeItem('refresh_token');
    await removeItem('user');
    await removeItem('user_role');
    setState({
      isLoading: false,
      isSignedIn: false,
      user: null,
      userRole: null,
    });
  }

  return (
    <AuthContext.Provider value={{ ...state, signIn, signOut, restoreToken }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
