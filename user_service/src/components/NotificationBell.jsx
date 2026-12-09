import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Award, Users, Megaphone, Bell, FileCheck2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const formatRelativeTime = (isoDate) => {
  if (!isoDate) return '';
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const NotificationBell = ({ onNavigate }) => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);

  const fetchNotifications = useCallback(async ({ silent = true } = {}) => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/notifications');
      if (res.data?.success) {
        setNotifications(res.data.notifications || []);
        setUnreadCount(res.data.unreadCount || 0);
      }
    } catch (err) {
      console.error('Failed to load notifications:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      setIsOpen(false);
      return undefined;
    }

    fetchNotifications();

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchNotifications();
      }
    }, 60000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchNotifications();
      }
    };

    const handleUpdate = () => fetchNotifications();

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('notifications-updated', handleUpdate);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('notifications-updated', handleUpdate);
    };
  }, [user, fetchNotifications]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!user) return null;

  const handleToggle = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      fetchNotifications({ silent: notifications.length > 0 });
    }
  };

  const handleItemClick = async (item) => {
    const { id, is_read: isRead, link } = item;
    if (!isRead) {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
      try {
        await api.put(`/notifications/${id}/read`);
      } catch (err) {
        console.error('Error marking notification as read:', err);
        fetchNotifications();
      }
    }

    setIsOpen(false);
    if (link) {
      if (onNavigate) {
        onNavigate(link);
      } else {
        window.location.assign(link);
      }
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    const prevList = notifications;
    const prevCount = unreadCount;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
    try {
      await api.post('/notifications/read-all');
    } catch (err) {
      console.error('Error marking all notifications as read:', err);
      setNotifications(prevList);
      setUnreadCount(prevCount);
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'AWARD':
        return { icon: <Award className="w-4 h-4" />, cls: 'bg-amber-50 text-amber-600 border-amber-200' };
      case 'REFEREE':
        return { icon: <Users className="w-4 h-4" />, cls: 'bg-emerald-50 text-emerald-600 border-emerald-200' };
      case 'SUBMISSION':
      case 'REVIEW':
        return { icon: <FileCheck2 className="w-4 h-4" />, cls: 'bg-blue-50 text-blue-600 border-blue-200' };
      case 'SPONSOR':
        return { icon: <Megaphone className="w-4 h-4" />, cls: 'bg-purple-50 text-purple-600 border-purple-200' };
      default:
        return { icon: <Bell className="w-4 h-4" />, cls: 'bg-slate-100 text-slate-600 border-slate-200' };
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={handleToggle}
        className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition focus:outline-hidden focus-visible:ring-2 focus-visible:ring-coral-500"
        title="Notifications"
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={isOpen}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-coral-600 text-white font-bold text-[10px] leading-none flex items-center justify-center ring-2 ring-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-slate-900">Notifications</span>
              {unreadCount > 0 && (
                <span className="text-xs font-semibold text-coral-600">
                  {unreadCount} unread
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 transition"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs">
                You&apos;re all caught up. No notifications yet.
              </div>
            ) : (
              notifications.map((item) => {
                const style = getTypeIcon(item.type);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`w-full text-left p-3.5 hover:bg-slate-50 transition flex gap-3 items-start ${
                      !item.is_read ? 'bg-slate-50/70' : ''
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${style.cls}`}>
                      {style.icon}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs truncate ${!item.is_read ? 'font-bold text-slate-900' : 'font-semibold text-slate-700'}`}>
                          {item.title}
                        </span>
                        {!item.is_read && (
                          <span className="w-2 h-2 rounded-full bg-coral-500 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2 mt-0.5 leading-relaxed">
                        {item.message}
                      </p>
                      <span className="text-[11px] text-slate-400 mt-1 block">
                        {formatRelativeTime(item.createdAt || item.created_at)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
