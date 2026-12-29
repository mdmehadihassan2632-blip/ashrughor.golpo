import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error): void {
    console.error('Uncaught application error:', error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen clay-canvas text-[#1B2936] flex items-center justify-center p-6">
          <div className="max-w-lg w-full clay-cream p-8 rounded-3xl">
            <h1 className="font-editorial-display text-2xl font-bold text-[#1B2936] mb-2">
              Something went wrong
            </h1>
            <p className="text-sm text-[#526576] mb-6 leading-relaxed">
              We ran into an unexpected error while loading this view. Please reload the page to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="clay-btn-teal px-5 py-2.5 text-sm font-semibold rounded-full"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
