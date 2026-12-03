import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/** A library that cannot fail gracefully is not a library. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Surface the failure in the console for reporting; never send it anywhere.
    console.error('Babel crashed:', error, info.componentStack);
  }

  componentDidMount(): void {
    // navigating is a recovery path: a new location should never require a reload
    window.addEventListener('hashchange', this.reset);
  }

  componentWillUnmount(): void {
    window.removeEventListener('hashchange', this.reset);
  }

  private reset = (): void => {
    if (this.state.error) this.setState({ error: null });
  };

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page page--narrow">
        <h1 className="page__title">Một bảng bị lỗi</h1>
        <p className="page__lead">
          Phép tính của bảng này không chạy được. Thư viện không thể mất dữ liệu (nó không có dữ liệu), nên chỉ cần tải lại
          trang là mọi thứ trở lại.
        </p>
        <pre className="code-block">
          <code>{this.state.error.message}</code>
        </pre>
        <div className="page__actions">
          <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
            Tải lại trang
          </button>
          <a className="btn btn--ghost" href="#/">
            Về đầu thư viện
          </a>
        </div>
      </div>
    );
  }
}
