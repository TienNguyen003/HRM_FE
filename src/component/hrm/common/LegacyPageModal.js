import { useEffect, useRef, useState } from 'react';
import classNames from 'classnames/bind';

import { Modal } from './ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

/**
 * Opens one of the legacy create/edit pages inside a modal instead of
 * navigating to it.
 *
 * Those pages read their mode/id straight from `window.location.pathname`, so
 * while the modal is open we temporarily push the same path they would have
 * had. React Router's location does not change on a raw `pushState`, so the
 * list page stays mounted underneath. Children are mounted only after the path
 * has been pushed, otherwise the form would read the wrong mode on first render.
 */
export default function LegacyPageModal({ open, path, title, children, onClose, keepUrl = false }) {
    const originalUrlRef = useRef(null);
    const onCloseRef = useRef(onClose);
    const [ready, setReady] = useState(false);
    onCloseRef.current = onClose;

    useEffect(() => {
        if (!open) {
            setReady(false);
            return undefined;
        }
        // `keepUrl` is used when the legacy form receives its mode/id as props,
        // so it does not need the fake /create or /edit URL any more.
        if (keepUrl) {
            setReady(true);
            return undefined;
        }
        originalUrlRef.current = `${window.location.pathname}${window.location.search}`;
        window.history.pushState({ legacyPageModal: true }, '', path);
        setReady(true);
        const handlePopState = () => onCloseRef.current?.();
        window.addEventListener('popstate', handlePopState);
        return () => {
            window.removeEventListener('popstate', handlePopState);
            if (originalUrlRef.current) window.history.replaceState({}, '', originalUrlRef.current);
        };
    }, [open, path, keepUrl]);

    return (
        <Modal open={open} size="lg" title={title} onClose={onClose}>
            {open && ready ? (
                <div
                    className={cx('legacyPageModalBody')}
                    onClickCapture={(event) => {
                        // The old form pages end with an "Exit" link to the list.
                        // Inside a modal that should just close the dialog.
                        const anchor = event.target.closest?.('a[href^="/"]');
                        if (anchor) {
                            event.preventDefault();
                            onCloseRef.current?.();
                        }
                    }}
                >
                    {children}
                </div>
            ) : null}
        </Modal>
    );
}
