import classNames from 'classnames/bind';

import { SearchField } from '../common/ui';
import styles from '../hrm-pages.module.scss';
import { useTranslation } from 'react-i18next';
import LibrarySelect from '../common/LibrarySelect.js';

const cx = classNames.bind(styles);

/**
 * Toolbar for the employee directory: free-text search, filter selects and the
 * primary action. Extracted from the 524-line page component so it can be
 * reasoned about (and reused) on its own.
 */
export default function EmployeeFilters({
    filters,
    onFilterChange,
    onReset,
    activeCount,
    showAdvanced,
    onToggleAdvanced,
    options,
    canCreate,
    onCreate,
    children,
}) {
    const { t } = useTranslation(['employeeFilters', 'translation']);
    return (
        <>
            <div className={cx('toolbar')}>
                <SearchField
                    value={filters.search}
                    onChange={(value) => onFilterChange('search', value)}
                    placeholder={t('searchPlaceholder')}
                    label={t('searchLabel')}
                />

                <label className={cx('selectField')}>
                    <span>{t('departmentLabel')}</span>
                    <LibrarySelect value={filters.department} onChange={(event) => onFilterChange('department', event.target.value)}>
                        <option value="">{t('allDepartments')}</option>
                        {(options.departments || []).map((option) => (
                            <option key={option} value={option}>
                                {option}
                            </option>
                        ))}
                    </LibrarySelect>
                </label>

                <label className={cx('selectField')}>
                    <span>{t('statusLabel')}</span>
                    <LibrarySelect value={filters.status} onChange={(event) => onFilterChange('status', event.target.value)}>
                        <option value="">{t('allStatuses')}</option>
                        {(options.statuses || []).map((option) => (
                            <option key={option} value={option}>
                                {option}
                            </option>
                        ))}
                    </LibrarySelect>
                </label>

                <div className={cx('toolbarActions')}>
                    <button
                        type="button"
                        className={cx('btnSecondary')}
                        onClick={onToggleAdvanced}
                        aria-expanded={showAdvanced}
                        aria-controls="employee-advanced-filters"
                    >
                        <i className="fas fa-sliders" aria-hidden="true" />
                        {t('moreFilters')}
                        {activeCount > 0 && <span className={cx('filterCount')}>{activeCount}</span>}
                    </button>

                    {activeCount > 0 && (
                        <button type="button" className={cx('btnGhost')} onClick={onReset}>
                            <i className="fas fa-rotate-left" aria-hidden="true" /> {t('reset')}
                        </button>
                    )}

                    {children}

                    {canCreate && (
                        <button type="button" className={cx('btnPrimary')} onClick={onCreate}>
                            <i className="fas fa-user-plus" aria-hidden="true" /> {t('addEmployee')}
                        </button>
                    )}
                </div>
            </div>

            {showAdvanced && (
                <div className={cx('advancedFilters')} id="employee-advanced-filters">
                    <label className={cx('selectField')}>
                        <span>{t('positionLabel')}</span>
                        <LibrarySelect value={filters.position} onChange={(event) => onFilterChange('position', event.target.value)}>
                            <option value="">{t('allPositions')}</option>
                            {(options.positions || []).map((option) => (
                                <option key={option} value={option}>
                                    {option}
                                </option>
                            ))}
                        </LibrarySelect>
                    </label>

                    <label className={cx('selectField')}>
                        <span>{t('employmentTypeLabel')}</span>
                        <LibrarySelect value={filters.employmentType} onChange={(event) => onFilterChange('employmentType', event.target.value)}>
                            <option value="">{t('allTypes')}</option>
                            {(options.employmentTypes || []).map((option) => (
                                <option key={option} value={option}>
                                    {option}
                                </option>
                            ))}
                        </LibrarySelect>
                    </label>

                    <label className={cx('selectField')}>
                        <span>{t('workLocationLabel')}</span>
                        <LibrarySelect value={filters.location} onChange={(event) => onFilterChange('location', event.target.value)}>
                            <option value="">{t('allLocations')}</option>
                            {(options.locations || []).map((option) => (
                                <option key={option} value={option}>
                                    {option}
                                </option>
                            ))}
                        </LibrarySelect>
                    </label>
                </div>
            )}
        </>
    );
}
