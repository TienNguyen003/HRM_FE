import React from 'react';
import classNames from 'classnames/bind';

import styles from './status.module.scss';

const cx = classNames.bind(styles);

export function Status({ id, isStatus, handleChange, label }) {
    return (
        <div className={cx('onoffswitch')}>
            <input
                type="checkbox"
                className={cx('onoffswitch-checkbox')}
                id={id}
                defaultChecked={isStatus}
                onChange={handleChange}
                aria-label={label || 'Bật/tắt trạng thái'}
            />
            <label className={cx('onoffswitch-label')} htmlFor={id} aria-hidden="true">
                <span className={cx('onoffswitch-inner')} />
                <span className={cx('onoffswitch-switch')} />
            </label>
        </div>
    );
}
