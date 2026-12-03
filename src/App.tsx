import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { randomAddress } from './core/address.ts';
import { defaultUniverse, getUniverse } from './core/palette.ts';
import type { Universe } from './core/types.ts';
import { embedPath, navigate, useRoute, viewPath } from './router.ts';
import { AboutPage } from './ui/AboutPage.tsx';
import { Footer, Header } from './ui/Chrome.tsx';
import { EmbedView } from './ui/EmbedView.tsx';
import { Explorer } from './ui/Explorer.tsx';
import { SearchPage } from './ui/SearchPage.tsx';
import { UniversesPage } from './ui/UniversesPage.tsx';
import { shortHex } from './ui/format.ts';

type Target =
  | { missing: true; raw: string }
  | { missing: false; universe: Universe; address: string; redirect: boolean };

export function App() {
  const route = useRoute();

  useEffect(() => {
    if (route.name === 'home') {
      const universe = defaultUniverse();
      navigate(viewPath(universe.id, randomAddress(universe)), true);
    }
  }, [route]);

  const target = useMemo<Target | null>(() => {
    if (route.name !== 'view' && route.name !== 'embed') return null;
    const universe = getUniverse(route.universe);
    if (!universe) return { missing: true, raw: route.universe };
    if (route.address === 'random') {
      return { missing: false, universe, address: randomAddress(universe), redirect: true };
    }
    return { missing: false, universe, address: route.address, redirect: false };
  }, [route]);

  useEffect(() => {
    if (target && !target.missing && target.redirect) {
      navigate(
        route.name === 'embed' ? embedPath(target.universe.id, target.address) : viewPath(target.universe.id, target.address),
        true,
      );
    }
  }, [target, route.name]);

  const lastRouteName = useRef(route.name);
  useEffect(() => {
    if (lastRouteName.current !== route.name) {
      lastRouteName.current = route.name;
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [route.name]);

  useEffect(() => {
    const base = 'Babel — thư viện ảnh vô hạn';
    if (target && !target.missing) {
      document.title = `${target.universe.name} · ${shortHex(target.address, 10, 8)} — Babel`;
      return;
    }
    if (route.name === 'search') document.title = 'Tìm vị trí ảnh — Babel';
    else if (route.name === 'universes') document.title = 'Các kệ — Babel';
    else if (route.name === 'about') document.title = 'Về thư viện — Babel';
    else document.title = base;
  }, [route, target]);

  let body: ReactNode;
  switch (route.name) {
    case 'home':
      body = (
        <div className="boot" aria-live="polite">
          <p className="boot__line">Đang mở một bảng…</p>
        </div>
      );
      break;
    case 'view':
      body =
        target && !target.missing ? (
          <Explorer key={target.universe.id} universe={target.universe} address={target.address} />
        ) : (
          <MissingUniverse raw={route.universe} />
        );
      break;
    case 'embed':
      body =
        target && !target.missing ? (
          <EmbedView universe={target.universe} address={target.address} />
        ) : (
          <div className="embed embed--error">
            <p>Không tìm thấy kệ “{route.universe}”.</p>
          </div>
        );
      break;
    case 'search':
      body = <SearchPage />;
      break;
    case 'universes':
      body = <UniversesPage />;
      break;
    case 'about':
      body = <AboutPage />;
      break;
    default:
      body = <NotFound raw={route.name === 'missing' ? route.raw : ''} />;
  }

  if (route.name === 'embed') {
    return <div className="app app--embed">{body}</div>;
  }

  return (
    <div className="app">
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Bỏ qua điều hướng
      </a>
      <Header route={route} />
      <main className="main" id="main" tabIndex={-1}>
        {body}
      </main>
      <Footer />
    </div>
  );
}

function MissingUniverse({ raw }: { raw: string }) {
  return (
    <div className="page page--narrow">
      <h1 className="page__title">Không có kệ này</h1>
      <p className="page__lead">
        Thư viện không có kệ tên <code>{raw}</code>. Các kệ hiện có: {['lumen', 'noir', 'silver', 'aurora', 'atlas', 'babel'].join(', ')}.
      </p>
      <div className="page__actions">
        <a className="btn btn--primary" href={viewPath(defaultUniverse().id, 'random')}>
          Mở kệ mặc định
        </a>
        <a className="btn btn--ghost" href="#/universes">
          Xem các kệ
        </a>
      </div>
    </div>
  );
}

function NotFound({ raw }: { raw: string }) {
  return (
    <div className="page page--narrow">
      <h1 className="page__title">Không có trang này</h1>
      <p className="page__lead">
        “{raw}” không phải một địa chỉ trong thư viện. Mỗi bảng cần một kệ và một địa chỉ hex hợp lệ.
      </p>
      <div className="page__actions">
        <a className="btn btn--primary" href={viewPath(defaultUniverse().id, 'random')}>
          Mở một bảng ngẫu nhiên
        </a>
        <a className="btn btn--ghost" href="#/about">
          Cách thư viện hoạt động
        </a>
      </div>
    </div>
  );
}
