import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // 'login' or 'register'

  const fetchCurrentUser = async () => {
    const token = localStorage.getItem('as_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      if (res.data.success) {
        setUser(res.data.user);
      }
    } catch (err) {
      console.error('Auth verification failed:', err);
      localStorage.removeItem('as_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentUser();
  }, []);

  const login = async (email, password) => {
    try {
      const res = await api.post('/auth/login', { email, password });
      if (res.data.success) {
        localStorage.setItem('as_token', res.data.token);
        setUser(res.data.user);
        return res.data;
      }
      throw new Error(res.data.message || 'Login failed');
    } catch (err) {
      const error = new Error(err.response?.data?.message || err.message || 'Login failed');
      if (err.response?.data?.requires_verification) {
        error.requiresVerification = true;
        error.verificationEmail = err.response.data.email || email;
      }
      throw error;
    }
  };

  const register = async (emailOrPayload, password) => {
    try {
      const body =
        typeof emailOrPayload === 'object' && emailOrPayload !== null
          ? { ...emailOrPayload, role: 'SCHOLAR' }
          : { email: emailOrPayload, password, role: 'SCHOLAR' };

      const res = await api.post('/auth/register', body);
      if (res.data.success) {
        if (res.data.token) {
          localStorage.setItem('as_token', res.data.token);
          setUser(res.data.user);
        }
        return res.data;
      }
      throw new Error(res.data.message || 'Registration failed');
    } catch (err) {
      const error = new Error(err.response?.data?.message || err.message || 'Registration failed');
      if (err.response?.data?.requires_verification) {
        error.requiresVerification = true;
        error.verificationEmail = err.response.data.hint_email || '';
      }
      throw error;
    }
  };

  const completeVerification = (token, verifiedUser) => {
    if (token) {
      localStorage.setItem('as_token', token);
    }
    if (verifiedUser) {
      setUser(verifiedUser);
    } else {
      fetchCurrentUser();
    }
  };

  const logout = () => {
    localStorage.removeItem('as_token');
    setUser(null);
  };

  const openAuth = (mode = 'login') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  const closeAuth = () => {
    setAuthModalOpen(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        completeVerification,
        logout,
        fetchCurrentUser,
        authModalOpen,
        authMode,
        openAuth,
        closeAuth
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
