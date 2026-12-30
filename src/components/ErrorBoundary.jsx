import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred while rendering this file.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="card error-card" role="alert">
          <h1 className="error-title">Something went wrong</h1>
          <p className="error-message">{this.state.message}</p>
          {this.props.onReset && (
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                this.props.onReset();
              }}
            >
              Back to sample company
            </button>
          )}
        </section>
      );
    }

    return this.props.children;
  }
}
