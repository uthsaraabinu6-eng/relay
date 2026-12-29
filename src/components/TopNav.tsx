import { useState, useRef, useEffect } from 'react';
import {
  Bell,
  Gamepad2,
  Home,
  LogOut,
  MessageCircle,
  Search,
  Store,
  Tv,
  Users,
} from 'lucide-react';
import type { AppTab, SocialNotification, YouthUser } from '../types';
import { formatRelativeTime } from '../lib/format';
import { Avatar } from './Avatar';

interface TopNavProps {
  user: YouthUser;
  activeTab: AppTab;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectTab: (tab: AppTab) => void;
  onOpenMyProfile: () => void;
  notifications: SocialNotification[];
  unreadNotifications: number;
  unreadMessages: number;
  onMarkNotificationsRead: () => void;
  onNotificationClick: (n: SocialNotification) => void;
  onLogout: () => void;
}

export function TopNav({
  user,
  activeTab,
  searchQuery,
  onSearchChange,
  onSelectTab,
  onOpenMyProfile,
  notifications,
  unreadNotifications,
  unreadMessages,
  onMarkNotificationsRead,
  onNotificationClick,
  onLogout,
}: TopNavProps) {
  const [showNotifs, setShowNotifs] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifs(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const navItems: { id: AppTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'watch', label: 'Watch', icon: Tv },
    { id: 'marketplace', label: 'Marketplace', icon: Store },
    { id: 'groups', label: 'Groups', icon: Users },
    { id: 'gaming', label: 'Gaming', icon: Gamepad2 },
  ];

  const handleToggleNotifs = () => {
    const next = !showNotifs;
    setShowNotifs(next);
    if (next && unreadNotifications > 0) {
      onMarkNotificationsRead();
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white fb-header-shadow">
      {/* Desktop Header */}
      <div className="hidden md:flex h-14 items-center justify-between px-4 gap-4">
        {/* Left: Blue round Y logo + grey round search box */}
        <div className="flex items-center gap-2 min-w-0 w-[280px] shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1877f2] text-[25px] font-bold leading-none text-white hover:bg-[#166fe5] transition-colors cursor-pointer"
            aria-label="Youth Chat home"
          >
            Y
          </button>
          <div className="relative flex-1 max-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#65676b]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search Youth Chat"
              className="h-10 w-full rounded-full bg-[#f0f2f5] pl-9 pr-3 text-[15px] text-[#050505] placeholder:text-[#65676b] focus:outline-none focus:ring-1 focus:ring-[#1877f2]"
            />
          </div>
        </div>

        {/* Center: Facebook navigation icons with blue underline */}
        <nav className="flex h-full flex-1 max-w-[600px] items-center justify-center gap-1" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                title={item.label}
                aria-label={item.label}
                className={`relative flex h-full flex-1 max-w-[112px] items-center justify-center transition-colors cursor-pointer ${
                  active ? 'text-[#1877f2]' : 'text-[#65676b] hover:bg-[#f0f2f5] rounded-lg my-1 h-[calc(100%-8px)]'
                }`}
              >
                <Icon className="h-[25px] w-[25px]" strokeWidth={active ? 2.4 : 1.9} />
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-t bg-[#1877f2]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Round profile pic, Messenger, Bell, Log out */}
        <div className="flex items-center justify-end gap-2 w-[280px] shrink-0" ref={notifRef}>
          <button
            type="button"
            onClick={onOpenMyProfile}
            className={`inline-flex items-center gap-2 rounded-full p-1 pr-2.5 transition-colors cursor-pointer ${
              activeTab === 'profile' ? 'bg-[#e7f3ff] text-[#1877f2]' : 'hover:bg-[#f0f2f5] text-[#050505]'
            }`}
            title="Your profile"
          >
            <Avatar name={user.name} src={user.avatarUrl} color={user.avatarColor} size="sm" />
            <span className="max-w-[92px] truncate text-[14px] font-semibold">
              {user.name.split(' ')[0]}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('messenger')}
            className={`relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
              activeTab === 'messenger'
                ? 'bg-[#e7f3ff] text-[#1877f2]'
                : 'bg-[#e4e6eb] text-[#050505] hover:bg-[#d8dadf]'
            }`}
            title="Messenger"
            aria-label="Messenger inbox"
          >
            <MessageCircle className="h-5 w-5" fill={activeTab === 'messenger' ? 'currentColor' : 'none'} />
            {unreadMessages > 0 && (
              <span className="absolute -right-0.5 -top-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#e41e3f] px-1 text-[11px] font-bold text-white tabular-nums">
                {unreadMessages}
              </span>
            )}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={handleToggleNotifs}
              className={`relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
                showNotifs
                  ? 'bg-[#e7f3ff] text-[#1877f2]'
                  : 'bg-[#e4e6eb] text-[#050505] hover:bg-[#d8dadf]'
              }`}
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" fill={showNotifs ? 'currentColor' : 'none'} />
              {unreadNotifications > 0 && (
                <span className="absolute -right-0.5 -top-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#e41e3f] px-1 text-[11px] font-bold text-white tabular-nums">
                  {unreadNotifications}
                </span>
              )}
            </button>

            {showNotifs && (
              <div className="absolute right-0 top-12 z-50 w-[340px] max-h-[440px] overflow-y-auto yc-scroll rounded-[8px] bg-white p-2 fb-login-card-shadow">
                <div className="flex items-center justify-between px-2 py-2">
                  <h2 className="text-[20px] font-bold text-[#050505]">Notifications</h2>
                </div>
                {notifications.length === 0 ? (
                  <p className="px-3 py-8 text-center text-[14px] text-[#65676b]">
                    No notifications yet.
                  </p>
                ) : (
                  <div className="space-y-0.5">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          onNotificationClick(n);
                          setShowNotifs(false);
                        }}
                        className={`flex w-full items-start gap-3 rounded-[8px] p-2 text-left transition-colors hover:bg-[#f0f2f5] cursor-pointer ${
                          n.isRead ? '' : 'bg-[#e7f3ff]/50'
                        }`}
                      >
                        <Avatar
                          name={n.actorName}
                          src={n.actorAvatarUrl}
                          color={n.actorColor}
                          size="lg"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] leading-snug text-[#050505]">{n.message}</p>
                          <p className="mt-0.5 text-[12px] font-semibold text-[#1877f2]">
                            {formatRelativeTime(n.createdAt)}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e4e6eb] text-[#050505] hover:bg-[#d8dadf] transition-colors cursor-pointer"
            title="Log out"
            aria-label="Log out"
          >
            <LogOut className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>

      {/* Mobile Header (Facebook mobile app style) */}
      <div className="md:hidden">
        <div className="flex h-12 items-center justify-between px-3">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-1.5"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#1877f2] text-lg font-bold text-white leading-none">
              Y
            </span>
            <span className="text-[22px] font-bold tracking-[-0.02em] text-[#1877f2]">
              Youth Chat
            </span>
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowMobileSearch((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#e4e6eb] text-[#050505]"
              aria-label="Search"
            >
              <Search className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('messenger')}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#e4e6eb] text-[#050505]"
              aria-label="Messenger"
            >
              <MessageCircle className="h-[18px] w-[18px]" />
              {unreadMessages > 0 && (
                <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e41e3f] px-1 text-[10px] font-bold text-white">
                  {unreadMessages}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#e4e6eb] text-[#050505]"
              aria-label="Log out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {showMobileSearch && (
          <div className="px-3 pb-2">
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search Youth Chat"
              className="h-9 w-full rounded-full bg-[#f0f2f5] px-4 text-[14px] text-[#050505] placeholder:text-[#65676b] focus:outline-none"
            />
          </div>
        )}

        <div className="flex h-11 items-center border-t border-[#e4e6eb]">
          {[
            { id: 'home' as AppTab, icon: Home, label: 'Home' },
            { id: 'watch' as AppTab, icon: Tv, label: 'Watch' },
            { id: 'marketplace' as AppTab, icon: Store, label: 'Marketplace' },
            { id: 'groups' as AppTab, icon: Users, label: 'Groups' },
            { id: 'profile' as AppTab, icon: Bell, label: 'Profile' },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => (t.id === 'profile' ? onOpenMyProfile() : onSelectTab(t.id))}
                aria-label={t.label}
                className={`relative flex h-full flex-1 items-center justify-center ${
                  active ? 'text-[#1877f2]' : 'text-[#65676b]'
                }`}
              >
                {t.id === 'profile' ? (
                  <Avatar name={user.name} src={user.avatarUrl} color={user.avatarColor} size="xs" />
                ) : (
                  <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.4 : 1.9} />
                )}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[#1877f2]" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
