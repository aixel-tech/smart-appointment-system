import { Component } from 'react';

// Top-level error boundary (FE §4): catches render-time crashes and shows a
// friendly recovery screen instead of a blank page.
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
          <div className="bg-white rounded-xl shadow-sm p-8 text-center max-w-md">
            <div className="text-4xl">😵</div>
            <h1 className="mt-4 text-xl font-semibold text-slate-900">Something went wrong</h1>
            <p className="mt-2 text-sm text-slate-500">Please reload the page and try again.</p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="mt-6 rounded-lg bg-primary text-white px-4 py-2 text-sm font-medium hover:bg-primary-dark"
            >
              Back to home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
