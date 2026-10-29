import { Component } from 'react';
import classNames from 'classnames/bind';

import routesConfig from '../../config/routes';
import styles from './errorBoundary.module.scss';

const cx = classNames.bind(styles);

/**
 * Top-level error boundary.
 *
 * Previously a single render-time throw anywhere in the tree replaced the whole
 * application with a blank white page, with no way back. This catches it and
 * offers a recovery path.
 */
export default class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { error: null };
    }

    static getDerivedStateFromError(error) {
        return { error };
    }

    componentDidCatch(error, info) {
        // Keep the detail in the console for developers without exposing it in
        // the UI — the message shown to users stays generic.
        console.error('Unhandled UI error:', error, info?.componentStack);
    }

    handleReload = () => {
        this.setState({ error: null });
        window.location.assign(routesConfig.home);
    };

    render() {
        const { error } = this.state;
        const { children } = this.props;

        if (!error) return children;

        return (
            <div className={cx('wrapper')} role="alert">
                <div className={cx('card')}>
                    <span className={cx('icon')} aria-hidden="true">
                        <i className="fas fa-triangle-exclamation" />
                    </span>
                    <h1>Something went wrong</h1>
                    <p>The page could not be displayed because of an unexpected error. Reloading usually resolves it.</p>
                    <div className={cx('actions')}>
                        <button type="button" className={cx('primary')} onClick={() => window.location.reload()}>
                            <i className="fas fa-rotate" aria-hidden="true" /> Reload page
                        </button>
                        <button type="button" className={cx('secondary')} onClick={this.handleReload}>
                            <i className="fas fa-house" aria-hidden="true" /> Go to dashboard
                        </button>
                    </div>
                </div>
            </div>
        );
    }
}
