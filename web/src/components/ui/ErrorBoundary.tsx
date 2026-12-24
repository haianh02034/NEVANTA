import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught an error:', error, info);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-[320px] flex flex-col items-center justify-center p-8 text-center gap-4"
          role="alert"
        >
          <h2 className="text-lg font-semibold text-slate-900">Đã xảy ra lỗi hiển thị</h2>
          <p className="text-sm text-slate-600 max-w-md">
            Không thể hiển thị nội dung này lúc này. Vui lòng tải lại trang để tiếp tục làm việc.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1D5CE5] rounded hover:bg-[#1748B5] transition-colors"
          >
            Tải lại trang
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
