import { useCallback, useEffect, useState } from 'react';
import { EmptyInvitationState } from './components/EmptyInvitationState.tsx';
import { hasWeddingContent } from './data/defaultContent.ts';
import { UI_TRANSLATIONS } from './data/i18n.ts';
import { AdminDashboard } from './pages/AdminDashboard.tsx';
import { AdminLogin } from './pages/AdminLogin.tsx';
import { WeddingPage } from './pages/WeddingPage.tsx';
import {
  clearAdminSession,
  fetchPublishedWeddingContent,
  getAdminSession,
  restoreAdminSession,
  subscribeAdminAuthChanges,
  subscribePublishEvents,
} from './services/contentService.ts';
import type { Language, WeddingContent } from './types/wedding.ts';

function getRouteFromPath(): 'public' | 'admin' {
  return window.location.pathname.startsWith('/admin') ? 'admin' : 'public';
}

export default function App() {
  const [route, setRoute] = useState<'public' | 'admin'>(getRouteFromPath);
  const [publicLang, setPublicLang] = useState<Language>('ta');
  const [publishedContent, setPublishedContent] = useState<WeddingContent | null>(null);
  const [loadingPublic, setLoadingPublic] = useState(true);
  const [adminEmail, setAdminEmail] = useState<string | null>(() => getAdminSession().email);
  const [authChecking, setAuthChecking] = useState(true);
  const [authRestoreError, setAuthRestoreError] = useState<string | null>(null);

  const navigate = useCallback((target: 'public' | 'admin') => {
    const nextPath = target === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(target);
    window.scrollTo({ top: 0 });
  }, []);

  const loadPublished = useCallback(async () => {
    try {
      const res = await fetchPublishedWeddingContent();
      setPublishedContent(res.isPublished && res.content ? res.content : null);
    } catch {
      setPublishedContent(null);
    } finally {
      setLoadingPublic(false);
    }
  }, []);

  const verifyAdminSession = useCallback(async () => {
    setAuthChecking(true);
    setAuthRestoreError(null);
    try {
      const res = await restoreAdminSession();
      if (res.authenticated && res.email) {
        setAdminEmail(res.email);
      } else {
        setAdminEmail(null);
        if (res.error) {
          setAuthRestoreError(res.error);
        }
      }
    } catch (err: unknown) {
      setAdminEmail(null);
      setAuthRestoreError(err instanceof Error ? err.message : 'Unable to restore session.');
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribeAuth = () => {};

    void (async () => {
      await verifyAdminSession();
      if (!active) return;
      unsubscribeAuth = subscribeAdminAuthChanges((nextEmail) => {
        if (!active) return;
        setAdminEmail(nextEmail);
        if (nextEmail) {
          setAuthRestoreError(null);
        }
      });
    })();

    void loadPublished();
    const unsubscribePublish = subscribePublishEvents(() => {
      void loadPublished();
    });
    const onPopState = () => setRoute(getRouteFromPath());
    window.addEventListener('popstate', onPopState);
    return () => {
      active = false;
      unsubscribeAuth();
      unsubscribePublish();
      window.removeEventListener('popstate', onPopState);
    };
  }, [loadPublished, verifyAdminSession]);

  useEffect(() => {
    if (route === 'public' && (!publishedContent || !hasWeddingContent(publishedContent))) {
      document.title = UI_TRANSLATIONS[publicLang].defaultPageTitle;
      document.documentElement.lang = publicLang;
    }
  }, [route, publishedContent, publicLang]);

  if (route === 'admin') {
    if (authChecking) {
      return (
        <div className="font-admin-ui flex min-h-screen flex-col items-center justify-center bg-[#F6F5F3] px-4 text-center text-slate-800">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
          <p className="mt-4 text-xs font-medium text-slate-600">
            Restoring administrator session...
          </p>
        </div>
      );
    }
    if (!adminEmail || !getAdminSession().token) {
      return (
        <AdminLogin
          sessionError={authRestoreError}
          onRetrySession={() => void verifyAdminSession()}
          onAuthenticated={(email) => {
            setAuthRestoreError(null);
            setAdminEmail(email);
          }}
          onBackToSite={() => navigate('public')}
        />
      );
    }
    return (
      <AdminDashboard
        adminEmail={adminEmail}
        onAdminEmailChange={setAdminEmail}
        onLogout={() => {
          void clearAdminSession().finally(() => {
            setAdminEmail(null);
          });
        }}
        onViewLiveSite={() => {
          void loadPublished();
          navigate('public');
        }}
        onPublishedRefresh={() => {
          void loadPublished();
        }}
      />
    );
  }

  if (loadingPublic) {
    return (
      <div
        data-lang={publicLang}
        className="flex min-h-screen flex-col items-center justify-center bg-[#E8D5EC] px-6 text-center"
      >
        <div className="h-14 w-14 animate-pulse rounded-full border-2 border-white/70 bg-white/30" />
        <p className="font-wedding-heading mt-4 text-sm text-purple-950/80">
          {UI_TRANSLATIONS[publicLang].preparingInvitation}
        </p>
      </div>
    );
  }

  if (!publishedContent || !hasWeddingContent(publishedContent)) {
    return (
      <EmptyInvitationState
        language={publicLang}
        onLanguageChange={setPublicLang}
        onNavigateAdmin={() => navigate('admin')}
      />
    );
  }

  return (
    <WeddingPage
      content={publishedContent}
      language={publicLang}
      onLanguageChange={setPublicLang}
      onNavigateAdmin={() => navigate('admin')}
    />
  );
}
