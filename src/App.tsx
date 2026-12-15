import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_WEDDING_CONTENT } from './data/defaultContent.ts';
import { AdminDashboard } from './pages/AdminDashboard.tsx';
import { AdminLogin } from './pages/AdminLogin.tsx';
import { WeddingPage } from './pages/WeddingPage.tsx';
import {
  fetchPublishedWeddingContent,
  getAdminSession,
  subscribePublishEvents,
} from './services/contentService.ts';
import type { WeddingContent } from './types/wedding.ts';

function getRouteFromPath(): 'public' | 'admin' {
  return window.location.pathname.startsWith('/admin') ? 'admin' : 'public';
}

export default function App() {
  const [route, setRoute] = useState<'public' | 'admin'>(getRouteFromPath);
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
      setPublishedContent(res.content);
    } catch {
      setPublishedContent((prev) => prev ?? DEFAULT_WEDDING_CONTENT);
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

  if (loadingPublic || !publishedContent) {
    return (
      <div
        data-lang="ta"
        className="flex min-h-screen flex-col items-center justify-center bg-[#E8D5EC] px-6 text-center"
      >
        <div className="h-14 w-14 animate-pulse rounded-full border-2 border-white/70 bg-white/30" />
        <p className="font-wedding-heading mt-4 text-sm text-purple-950/80">
          திருமண அழைப்பிதழ் தயாராகிறது
        </p>
      </div>
    );
  }

  return (
    <WeddingPage
      content={publishedContent}
      onNavigateAdmin={() => navigate('admin')}
    />
  );
}
