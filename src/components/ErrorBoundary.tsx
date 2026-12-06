import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('QUEUELESS ErrorBoundary caught:', error, info);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      let displayDetail = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && parsed.error && parsed.operationType) {
          displayDetail = `${parsed.operationType.toUpperCase()} on ${parsed.path || 'database'}: ${parsed.error}`;
        }
      } catch {
        // Non-JSON error message
      }

      return (
        <div className="min-h-screen bg-[#0B1220] text-[#F4F8FC] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#192638] border border-[#26394D] rounded-2xl p-8">
            <div className="flex items-center gap-3 mb-4 text-[#00C9E8]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-xl font-semibold">Application Recovery Required</h2>
            </div>
            <p className="text-sm text-[#9BAEC2] leading-relaxed mb-5">
              A data or permission error interrupted the current view. Review the details below or reset to recover cleanly.
            </p>
            <div className="bg-[#0B1220] border border-[#26394D] rounded-xl p-3 text-xs font-mono-tabular text-[#9BAEC2] break-words mb-6">
              {displayDetail}
            </div>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.hash = '';
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#007BFF] hover:bg-[#0069D9] text-white text-sm font-medium transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Return to Safe View
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
