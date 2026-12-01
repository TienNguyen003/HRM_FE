import React, { useEffect } from 'react';
import classNames from 'classnames/bind';
import i18next from 'i18next';

import styles from '../../create.module.scss';
import Load from '../../../globalstyle/Loading/load';
import { BASE_URL } from '../../../../config/config';
import { tooglePass, changePassword, clickAutoPassword, handleAlert } from '../../ingredient';
import { useAuth } from '../../../../untils/AuthContext';

const cx = classNames.bind(styles);

export default function ChangePass() {
    const { state, redirectLogin, logout } = useAuth();

    const handleChangePass = async (id, new_pass, old_pass) => {
        const load = document.querySelector('#load');
        load.classList.remove('hidden');
        try {
            const response = await fetch(`${BASE_URL}users/change-pass`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${state.user}`,
                },
                body: JSON.stringify({
                    id,
                    new_pass,
                    old_pass,
                }),
            });

            const data = await response.json();
            if (data.code === 303) {
                load.classList.add('hidden');
                handleAlert('alert-success', i18next.t('legacy:common.created'));
                logout();
            } else handleAlert('alert-danger', data.message);
        } catch (error) {
            console.error('Error fetching roles:', error.message);
        }
    };

    const changePass = () => {
        const old_pass = document.querySelector('#old_pass').value;
        const password = document.querySelector('#password').value;
        const comfirm_pass = document.querySelector('#comfirm_pass').value;

        if (old_pass === '') handleAlert('alert-danger', i18next.t('legacy:password.oldRequired'));
        else if (password === '') handleAlert('alert-danger', i18next.t('legacy:password.newRequired'));
        else if (old_pass === password) handleAlert('alert-danger', i18next.t('legacy:password.sameAsOld'));
        else if (password.length < 6) handleAlert('alert-danger', i18next.t('legacy:password.newTooShort'));
        else if (comfirm_pass === '') handleAlert('alert-danger', i18next.t('legacy:password.confirmRequired'));
        else if (comfirm_pass.length < 6) handleAlert('alert-danger', i18next.t('legacy:password.confirmTooShort'));
        else if (comfirm_pass !== password) handleAlert('alert-danger', i18next.t('legacy:password.mismatch'));
        else handleChangePass(state.account.id, password, old_pass);
    };

    //đóng alert
    const clickClose = () => {
        const alert = document.querySelector(`.${cx('alert')}`);
        alert.classList.add(`${cx('hidden')}`);
    };

    useEffect(() => {
        if (!state.isAuthenticated) redirectLogin();
    }, [state.isAuthenticated, state.loading]);

    return (
        <>
            <Load className={cx('hidden')} id="load" />
            <div className={cx('content-wrapper')}>
                <section className={cx('content')}>
                    <div className={cx('container-fluid')}>
                        <section className={cx('content-header')}>
                            <h1>{i18next.t('legacy:password.change')}</h1>
                        </section>
                        <div className={cx('row', 'no-gutters')}>
                            <div className={cx('pc-12')}>
                                <div className={cx('card')}>
                                    <div className={cx('card-header')}>
                                        <p className={cx('card-title')}>
                                            {i18next.t('legacy:common.requiredFieldsPrefix')}
                                            <span className={cx('text-red')}>*</span>
                                            {i18next.t('legacy:common.requiredFieldsSuffix')}
                                        </p>
                                    </div>
                                    <div className={cx('card-body')}>
                                        <div className={cx('form-group', 'row', 'no-gutters')}>
                                            <label className={cx('pc-2', 'control-label')}>
                                                {i18next.t('legacy:password.oldPassword')}
                                                <span className={cx('text-red')}> *</span>
                                            </label>
                                            <div className={cx('pc-8')}>
                                                <input className={cx('form-control')} type="password" id="old_pass" />
                                            </div>
                                        </div>
                                        <div className={cx('form-group', 'row', 'no-gutters')}>
                                            <label className={cx('pc-2', 'control-label')}>
                                                {i18next.t('legacy:password.newPassword')}
                                                <span className={cx('text-red')}> *</span>
                                            </label>
                                            <div className={cx('pc-8')}>
                                                <div className={cx('input-group', 'row', 'no-gutters')}>
                                                    <div className={cx('pc-10', 'password-field')}>
                                                        <input
                                                            type="password"
                                                            className={cx('form-control', 'pc-11', 'input-10', 'password-input')}
                                                            id="password"
                                                            placeholder={i18next.t('legacy:password.enterPasswordPlaceholder')}
                                                            onChange={(e) => changePassword(e)}
                                                        />
                                                        <i className={cx('fa-solid fa-eye', 'pc-1')} id="iconShow" onClick={() => tooglePass(true)}></i>
                                                        <i
                                                            className={cx('fa-solid fa-eye-slash', 'pc-1', 'hidden')}
                                                            id="iconHidden"
                                                            onClick={() => tooglePass(false)}
                                                        ></i>
                                                    </div>
                                                    <span className={cx('input-group-btn', 'pc-2')}>
                                                        <button onClick={clickAutoPassword} className={cx('btn', 'btn-primary', 'button-2')}>
                                                            {i18next.t('legacy:password.autoGenerate')}
                                                        </button>
                                                    </span>
                                                </div>
                                                <div id="strength">
                                                    <span className={cx('result')}></span>
                                                    <span className={cx('str-box')}>
                                                        <div className={cx('strong-pass')}></div>
                                                    </span>
                                                    <span className={cx('str-box')}>
                                                        <div className={cx('strong-pass')}></div>
                                                    </span>
                                                    <span className={cx('str-box')}>
                                                        <div className={cx('strong-pass')}></div>
                                                    </span>
                                                    <span className={cx('str-box')}>
                                                        <div className={cx('strong-pass')}></div>
                                                    </span>
                                                    <span className={cx('str-box')}>
                                                        <div className={cx('strong-pass')}></div>
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className={cx('form-group', 'row', 'no-gutters')}>
                                            <label className={cx('pc-2', 'control-label')}>
                                                {i18next.t('legacy:password.confirmPassword')}
                                                <span className={cx('text-red')}> *</span>
                                            </label>
                                            <div className={cx('pc-8')}>
                                                <input className={cx('form-control')} type="password" id="comfirm_pass" />
                                            </div>
                                        </div>
                                        <div className={cx('alert')}>
                                            <ul className={cx('pc-11', 't-11', 'm-11')}>
                                                <li className={cx('alert-content')}></li>
                                            </ul>
                                            <button type="button" className={cx('close', 'pc-1')} onClick={clickClose}>
                                                ×
                                            </button>
                                        </div>
                                        <div className={cx('box-footer', 'text-center')}>
                                            <button type="submit" className={cx('btn', 'btn-success')} onClick={changePass}>
                                                {i18next.t('legacy:password.update')}
                                            </button>
                                            &nbsp;
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </div>
        </>
    );
}
