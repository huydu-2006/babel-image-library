import { hrefFor, type Route } from '../router.ts';
import { defaultUniverse } from '../core/palette.ts';

interface HeaderProps {
  route: Route;
}

export function Header({ route }: HeaderProps) {
  const exploreHref = hrefFor({ name: 'view', universe: defaultUniverse().id, address: 'random' });
  const links: { label: string; href: string; active: boolean }[] = [
    { label: 'Xem', href: exploreHref, active: route.name === 'view' || route.name === 'home' },
    { label: 'Tìm vị trí', href: hrefFor({ name: 'search' }), active: route.name === 'search' },
    { label: 'Các kệ', href: hrefFor({ name: 'universes' }), active: route.name === 'universes' },
    { label: 'Về thư viện', href: hrefFor({ name: 'about' }), active: route.name === 'about' },
  ];

  return (
    <header className="masthead">
      <a className="brand" href={exploreHref} aria-label="Babel — mở một bảng ngẫu nhiên">
        <span className="brand__mark">BABEL</span>
        <span className="brand__sub">thư viện ảnh</span>
      </a>
      <nav className="nav" aria-label="Điều hướng chính">
        {links.map((link) => (
          <a
            key={link.label}
            className={`nav__link${link.active ? ' nav__link--active' : ''}`}
            href={link.href}
            aria-current={link.active ? 'page' : undefined}
          >
            {link.label}
          </a>
        ))}
      </nav>
      <p className="masthead__note">không máy chủ · không lưu trữ</p>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="colophon">
      <p className="colophon__line">
        Mọi bức ảnh trong thư viện là một phép tính từ địa chỉ của nó. Mọi địa chỉ là một chuỗi hex. Không có tệp nào được
        tải lên, không có gì được lưu trên máy chủ — vì không có máy chủ.
      </p>
      <p className="colophon__meta">
        <span>Babel Image Library · engine 1.0.0</span>
        <span aria-hidden="true">·</span>
        <a className="text-link" href={hrefFor({ name: 'about' })}>
          Cách hoạt động
        </a>
        <span aria-hidden="true">·</span>
        <a className="text-link" href="https://babelia.libraryofbabel.info/" target="_blank" rel="noreferrer noopener">
          Nguồn cảm hứng
        </a>
      </p>
    </footer>
  );
}
