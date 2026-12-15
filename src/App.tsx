import { useCallback, useEffect, useState } from 'react';
import { EmptyInvitationState } from './components/EmptyInvitationState.tsx';
import { hasWeddingContent } from './data/defaultContent.ts';
import { UI_TRANSLATIONS } from './data/i18n.ts';
import { AdminDashboard } from './pages/AdminDashboard.tsx';
import { AdminLogin } from './pages/AdminLogin.tsx';
import { WeddingPage } from './pages/WeddingPage.tsx';
import {
  fetchPublishedWeddingContent,
  getAdminSession,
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

  useEffect(() => {
    void loadPublished();
    const unsubscribe = subscribePublishEvents(() => {
      void loadPublished();
    });
    const onPopState = () => setRoute(getRouteFromPath());
    window.addEventListener('popstate', onPopState);
    return () => {
      unsubscribe();
      window.removeEventListener('popstate', onPopState);
    };
  }, [loadPublished]);

  useEffect(() => {
    if (route === 'public' && (!publishedContent || !hasWeddingContent(publishedContent))) {
      document.title = UI_TRANSLATIONS[publicLang].defaultPageTitle;
      document.documentElement.lang = publicLang;
    }
  }, [route, publishedContent, publicLang]);

  if (route === 'admin') {
    if (!adminEmail || !getAdminSession().token) {
      return (
        <AdminLogin
          onAuthenticated={(email) => setAdminEmail(email)}
          onBackToSite={() => navigate('public')}
        />
      );
    }
    return (
      <AdminDashboard
        adminEmail={adminEmail}
        onAdminEmailChange={setAdminEmail}
        onLogout={() => setAdminEmail(null)}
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
