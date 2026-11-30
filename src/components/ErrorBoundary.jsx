import { Component } from 'react';
import { PageError } from './States';

/**
 * Catches a crash while rendering a page and shows a friendly error instead of a blank screen.
 * Give it a `resetKey` (the current path) so moving to another page clears the error.
 * @extends {Component<{ resetKey?: string, children: import('react').ReactNode }, { error: Error | null, key?: string }>}
 */
export class ErrorBoundary extends Component {
  state = { error: null, key: this.props.resetKey };

  /** @param {Error} error */
  static getDerivedStateFromError(error) {
    return { error };
  }

  /**
   * @param {{ resetKey?: string }} props
   * @param {{ error: Error | null, key?: string }} state
   */
  static getDerivedStateFromProps(props, state) {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null;
  }

  /** @param {Error} error */
  componentDidCatch(error) {
    console.error(error);
  }

  render() {
    if (this.state.error)
      return (
        <PageError title="Something went wrong" retry>
          This page hit an error. Reloading usually fixes it; if it keeps happening, tell us what you were doing.
        </PageError>
      );
    return this.props.children;
  }
}
