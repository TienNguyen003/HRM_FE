import { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames/bind';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';

import { useAuth } from '../../../untils/AuthContext';
import { hrmService, SALARY_PAGE_SIZE } from '../../../services/hrmService';
import {
    ColumnToggle,
    ConfirmDialog,
    EmptyState,
    ErrorState,
    LoadingState,
    Modal,
    PageHeader,
    PaginationBar,
    SearchField,
    StatusBadge,
    Tabs,
} from '../common/ui';
import styles from '../hrm-pages.module.scss';
import { formatVND } from '../common/ui';
import LibrarySelect from '../common/LibrarySelect.js';
import PayrollTableWorkspace from './PayrollTableWorkspace.js';

const cx = classNames.bind(styles);

const salaryTypeLabel = (t, value) => t(value === 'Fixed Salary' ? 'salaryTypes.fixed' : 'salaryTypes.monthly');

const emptyMonthly = { employeeId: '', month: '', categoryId: '', amount: 0 };
const emptyFixed = { employeeId: '', categoryId: '', amount: 0 };

const FORMULA_VARIABLES = [
    'basic',
    'allowances',
    'overtime',
    'advance',
    'unpaidLeave',
    'deductions',
    'overtimeHours',
    'leaveDays',
    'standardHours',
    'overtimeRate',
    'workingDays',
];
const FORMULA_FUNCTIONS = ['min', 'max', 'abs', 'round'];
const FORMULA_TOKEN_PATTERN = /[A-Za-z_][A-Za-z0-9_]*|\d+(?:\.\d+)?|[+\-*/(),]/g;

const validateFormulaExpression = (value) => {
    const expression = String(value || '').trim();
    if (!expression) return { key: 'empty' };
    const compact = expression.replace(/\s+/g, '');
    const tokens = compact.match(FORMULA_TOKEN_PATTERN) || [];
    if (tokens.join('') !== compact) return { key: 'characters' };
    let depth = 0;
    for (const token of tokens) {
        if (token === '(') depth += 1;
        else if (token === ')') {
            depth -= 1;
            if (depth < 0) return { key: 'parentheses' };
        } else if (/^[A-Za-z_]/.test(token) && !FORMULA_VARIABLES.includes(token) && !FORMULA_FUNCTIONS.includes(token)) {
            return { key: 'identifier', token };
        }
    }
    if (depth !== 0) return { key: 'parentheses' };
    return null;
};

const resolveTabFromPath = (pathname) => {
    if (pathname.includes('/salary/dynamic_values')) return 'monthly';
    if (pathname.includes('/salary/table')) return 'tables';
    if (pathname.includes('/salary/categories')) return 'categories';
    if (pathname.includes('/salary/formulas')) return 'formulas';
    return 'fixed'; // `/salary`, `/salary/create`, `/salary/edit/:name` — the Fixed salary workspace
};

export default function Payroll() {
    const { state, redirectLogin, checkRolePermission } = useAuth();
    const { t } = useTranslation(['payroll', 'translation']);
    const payrollTabs = [
        { id: 'monthly', label: t('tabs.monthly'), icon: 'fas fa-calendar-alt' },
        { id: 'fixed', label: t('tabs.fixed'), icon: 'fas fa-money-bill-wave' },
        { id: 'categories', label: t('tabs.categories'), icon: 'fas fa-tags' },
        { id: 'tables', label: t('tabs.tables'), icon: 'fas fa-table' },
        { id: 'formulas', label: t('tabs.formulas'), icon: 'fas fa-calculator' },
    ];
    const { pathname } = useLocation();
    const permissions = state.account?.role?.permissions || [];

    const [tab, setTab] = useState(() => resolveTabFromPath(pathname));
    const [monthlyItems, setMonthlyItems] = useState([]);
    const [fixedItems, setFixedItems] = useState([]);
    const [categories, setCategories] = useState([]);
    const [formulas, setFormulas] = useState([]);
    const [employees, setEmployees] = useState([]);

    const [monthlyPagination, setMonthlyPagination] = useState({ page: 1, totalPages: 1, total: 0, from: 0, to: 0, pageSize: SALARY_PAGE_SIZE });
    const [fixedPagination, setFixedPagination] = useState({ page: 1, totalPages: 1, total: 0, from: 0, to: 0, pageSize: SALARY_PAGE_SIZE });
    const [categoryPagination, setCategoryPagination] = useState({ page: 1, totalPages: 1, total: 0, from: 0, to: 0, pageSize: SALARY_PAGE_SIZE });
    const [formulaPagination, setFormulaPagination] = useState({ page: 1, totalPages: 1, total: 0, from: 0, to: 0, pageSize: SALARY_PAGE_SIZE });

    // Keys match the salary API filters (pageNumber is added by load()).
    const [monthlyFilters, setMonthlyFilters] = useState({ name: '', id: '', wageCategories: '', time: '' });
    const [fixedFilters, setFixedFilters] = useState({ name: '', id: '', wageCategories: '' });
    const [categoryFilters, setCategoryFilters] = useState({ name: '', salaryType: '' });

    const [monthlyPage, setMonthlyPage] = useState(1);
    const [fixedPage, setFixedPage] = useState(1);
    const [categoryPage, setCategoryPage] = useState(1);
    const [formulaPage, setFormulaPage] = useState(1);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [modalOpen, setModalOpen] = useState(false);
    const [modalType, setModalType] = useState('');
    const [editingItem, setEditingItem] = useState(null);
    const [form, setForm] = useState({});
    const [formErrors, setFormErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [confirmTarget, setConfirmTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const canManageMonthly = checkRolePermission(permissions, ['SAUP_ADD', 'SAUP_EDIT', 'SAUP_DELETE']);
    const canManageFixed = checkRolePermission(permissions, ['SAFI_ADD', 'SAFI_EDIT', 'SAFI_DELETE']);
    const canManageCategories = checkRolePermission(permissions, ['CATG_ADD', 'CATG_EDIT', 'CATG_DELETE']);
    const canManageFormulas = checkRolePermission(permissions, ['CALC_ADD', 'CALC_EDIT', 'CALC_DELETE']);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [directory, monthlyRes, fixedRes, catRes, formulaRes] = await Promise.all([
                hrmService.getEmployeeDirectory({ pageSize: 500 }),
                hrmService.getMonthlySalary({ ...monthlyFilters, pageNumber: monthlyPage }),
                hrmService.getFixedSalary({ ...fixedFilters, pageNumber: fixedPage }),
                hrmService.getSalaryCategories({ ...categoryFilters, pageNumber: categoryPage }),
                hrmService.getSalaryFormulas({ pageNumber: formulaPage }),
            ]);
            setEmployees(directory.items || []);
            setMonthlyItems(monthlyRes.items || []);
            setMonthlyPagination({
                page: monthlyRes.page,
                totalPages: monthlyRes.totalPages,
                total: monthlyRes.total,
                from: monthlyRes.from,
                to: monthlyRes.to,
                pageSize: monthlyRes.pageSize,
            });
            setFixedItems(fixedRes.items || []);
            setFixedPagination({
                page: fixedRes.page,
                totalPages: fixedRes.totalPages,
                total: fixedRes.total,
                from: fixedRes.from,
                to: fixedRes.to,
                pageSize: fixedRes.pageSize,
            });
            setCategories(catRes.items || []);
            setCategoryPagination({
                page: catRes.page,
                totalPages: catRes.totalPages,
                total: catRes.total,
                from: catRes.from,
                to: catRes.to,
                pageSize: catRes.pageSize,
            });
            setFormulas(formulaRes.items || []);
            setFormulaPagination({
                page: formulaRes.page,
                totalPages: formulaRes.totalPages,
                total: formulaRes.total,
                from: formulaRes.from,
                to: formulaRes.to,
                pageSize: formulaRes.pageSize,
            });
        } catch (loadError) {
            setError(t('errors.load'));
        } finally {
            setLoading(false);
        }
    }, [monthlyFilters, monthlyPage, fixedFilters, fixedPage, categoryFilters, categoryPage, formulaPage, t]);

    useEffect(() => {
        if (!state.isAuthenticated) {
            redirectLogin();
            return;
        }
        load();
    }, [load, redirectLogin, state.isAuthenticated]);

    const setFilter = (tabName, name, value) => {
        if (tabName === 'monthly') {
            setMonthlyFilters((current) => ({ ...current, [name]: value }));
            setMonthlyPage(1);
        } else if (tabName === 'fixed') {
            setFixedFilters((current) => ({ ...current, [name]: value }));
            setFixedPage(1);
        } else if (tabName === 'categories') {
            setCategoryFilters((current) => ({ ...current, [name]: value }));
            setCategoryPage(1);
        }
    };

    const resetFilters = (tabName) => {
        if (tabName === 'monthly') {
            setMonthlyFilters({ name: '', id: '', wageCategories: '', time: '' });
            setMonthlyPage(1);
        } else if (tabName === 'fixed') {
            setFixedFilters({ name: '', id: '', wageCategories: '' });
            setFixedPage(1);
        } else if (tabName === 'categories') {
            setCategoryFilters({ name: '', salaryType: '' });
            setCategoryPage(1);
        }
    };

    const activeMonthlyFilters = Object.values(monthlyFilters).filter(Boolean).length;
    const activeFixedFilters = Object.values(fixedFilters).filter(Boolean).length;
    const activeCategoryFilters = Object.values(categoryFilters).filter(Boolean).length;

    const openCreate = (type) => {
        setModalType(type);
        setEditingItem(null);
        if (type === 'monthly') setForm({ ...emptyMonthly, month: new Date().toISOString().slice(0, 7) });
        else if (type === 'fixed') setForm({ ...emptyFixed });
        else if (type === 'category') setForm({ name: '', symbol: '', type: 'Fixed Salary' });
        else if (type === 'formula') setForm({ name: '', expression: '', description: '' });
        setFormErrors({});
        setModalOpen(true);
    };

    const openEdit = (type, item) => {
        setModalType(type);
        setEditingItem(item);
        if (type === 'monthly') {
            setForm({ employeeId: item.employeeId, month: item.month, categoryId: item.categoryId, amount: item.amount });
        } else if (type === 'fixed') {
            setForm({ employeeId: item.employeeId, categoryId: item.categoryId, amount: item.amount });
        } else if (type === 'category') {
            setForm({ name: item.name, symbol: item.symbol, type: item.salaryType });
        } else if (type === 'formula') {
            setForm({ name: item.name, expression: item.expression || item.salaryFormula || '', description: item.description || '' });
        }
        setFormErrors({});
        setModalOpen(true);
    };

    const handleFormChange = (event) => {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
        setFormErrors((current) => ({ ...current, [name]: undefined }));
    };

    const closeModal = () => {
        if (submitting) return;
        setModalOpen(false);
        setEditingItem(null);
        setFormErrors({});
    };

    const validate = () => {
        const next = {};
        if (modalType === 'monthly') {
            if (!form.employeeId) next.employeeId = t('validation.selectEmployee');
            if (!form.month) next.month = t('validation.selectMonth');
            if (!form.categoryId) next.categoryId = t('validation.selectCategory');
            if (!form.amount || isNaN(Number(form.amount))) next.amount = t('validation.enterAmount');
        } else if (modalType === 'fixed') {
            if (!form.employeeId) next.employeeId = t('validation.selectEmployee');
            if (!form.categoryId) next.categoryId = t('validation.selectCategory');
            if (!form.amount || isNaN(Number(form.amount))) next.amount = t('validation.enterAmount');
        } else if (modalType === 'category') {
            if (!form.name.trim()) next.name = t('validation.categoryNameRequired');
            if (!form.symbol.trim()) next.symbol = t('validation.symbolRequired');
            if (!form.type) next.type = t('validation.selectSalaryType');
        } else if (modalType === 'formula') {
            if (!form.name.trim()) next.name = t('validation.formulaNameRequired');
            const formulaIssue = validateFormulaExpression(form.expression);
            if (formulaIssue) next.expression = t(`validation.formula_${formulaIssue.key}`, { token: formulaIssue.token || '' });
        }
        setFormErrors(next);
        return Object.keys(next).length === 0;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!validate()) return;
        setSubmitting(true);
        try {
            if (modalType === 'monthly') {
                if (editingItem) {
                    await hrmService.updateMonthlySalary(editingItem.id, form);
                    toast.success(t('toasts.monthlyUpdated'));
                } else {
                    await hrmService.createMonthlySalary(form);
                    toast.success(t('toasts.monthlyCreated'));
                }
            } else if (modalType === 'fixed') {
                if (editingItem) {
                    await hrmService.updateFixedSalary(editingItem.id, form);
                    toast.success(t('toasts.fixedUpdated'));
                } else {
                    await hrmService.createFixedSalary(form);
                    toast.success(t('toasts.fixedCreated'));
                }
            } else if (modalType === 'category') {
                if (editingItem) {
                    await hrmService.updateSalaryCategory(editingItem.id, form);
                    toast.success(t('toasts.categoryUpdated'));
                } else {
                    await hrmService.createSalaryCategory(form);
                    toast.success(t('toasts.categoryCreated'));
                }
            } else if (modalType === 'formula') {
                // The salary API expects `salaryFormula`, not the UI-only `expression`.
                const payload = {
                    name: form.name.trim(),
                    salaryFormula: String(form.expression || '').trim(),
                    description: form.description || '',
                };
                if (editingItem) {
                    await hrmService.updateSalaryFormula(editingItem.id, payload);
                    toast.success(t('toasts.formulaUpdated'));
                } else {
                    await hrmService.createSalaryFormula(payload);
                    toast.success(t('toasts.formulaCreated'));
                }
            }
            setModalOpen(false);
            setEditingItem(null);
            await load();
        } catch (submitError) {
            toast.error(t('toasts.saveFailed'));
        } finally {
            setSubmitting(false);
        }
    };

    const confirmDelete = async () => {
        if (!confirmTarget) return;
        setDeleting(true);
        try {
            if (modalType === 'monthly' || confirmTarget.type === 'monthly') {
                await hrmService.deleteMonthlySalary(confirmTarget.id);
            } else if (modalType === 'fixed' || confirmTarget.type === 'fixed') {
                await hrmService.deleteFixedSalary(confirmTarget.id);
            } else if (confirmTarget.type === 'category') {
                await hrmService.deleteSalaryCategory(confirmTarget.id);
            } else if (confirmTarget.type === 'formula') {
                await hrmService.deleteSalaryFormula(confirmTarget.id);
            }
            toast.success(t('toasts.deleted'));
            setConfirmTarget(null);
            setModalOpen(false);
            await load();
        } catch (deleteError) {
            toast.error(t('toasts.deleteFailed'));
        } finally {
            setDeleting(false);
        }
    };

    const monthlyColumns = [
        { id: 'employee', label: t('columns.employee'), locked: true },
        { id: 'month', label: t('columns.month') },
        { id: 'category', label: t('columns.category') },
        { id: 'amount', label: t('columns.amount') },
    ];
    const fixedColumns = [
        { id: 'employee', label: t('columns.employee'), locked: true },
        { id: 'category', label: t('columns.category') },
        { id: 'amount', label: t('columns.amount') },
    ];
    const categoryColumns = [
        { id: 'name', label: t('columns.name'), locked: true },
        { id: 'symbol', label: t('columns.symbol') },
        { id: 'type', label: t('columns.type') },
    ];
    const formulaColumns = [
        { id: 'name', label: t('columns.name'), locked: true },
        { id: 'expression', label: t('columns.expression') },
        { id: 'description', label: t('columns.description') },
    ];

    const [visibleMonthlyColumns, setVisibleMonthlyColumns] = useState(monthlyColumns.map((c) => c.id));
    const [visibleFixedColumns, setVisibleFixedColumns] = useState(fixedColumns.map((c) => c.id));
    const [visibleCategoryColumns, setVisibleCategoryColumns] = useState(categoryColumns.map((c) => c.id));
    const [visibleFormulaColumns, setVisibleFormulaColumns] = useState(formulaColumns.map((c) => c.id));

    const renderTabContent = () => {
        if (tab === 'monthly') {
            return (
                <>
                    <div className={cx('toolbar')}>
                        <div style={{ alignSelf: 'end' }}>
                            <SearchField value={monthlyFilters.name} onChange={(v) => setFilter('monthly', 'name', v)} placeholder={t('searchPlaceholder')} />
                        </div>
                        <label className={cx('selectField')}>
                            <span>{t('filters.employee')}</span>
                            <LibrarySelect value={monthlyFilters.id} onChange={(e) => setFilter('monthly', 'id', e.target.value)}>
                                <option value="">{t('filters.allEmployees')}</option>
                                {employees.map((emp) => (
                                    <option key={emp.id} value={emp.id}>
                                        {emp.name} ({emp.id})
                                    </option>
                                ))}
                            </LibrarySelect>
                        </label>
                        <label className={cx('selectField')}>
                            <span>{t('filters.category')}</span>
                            <LibrarySelect value={monthlyFilters.wageCategories} onChange={(e) => setFilter('monthly', 'wageCategories', e.target.value)}>
                                <option value="">{t('filters.allCategories')}</option>
                                {categories
                                    .filter((c) => c.salaryType === 'Monthly Salary')
                                    .map((cat) => (
                                        <option key={cat.id} value={cat.id}>
                                            {cat.name}
                                        </option>
                                    ))}
                            </LibrarySelect>
                        </label>
                        <label className={cx('selectField')}>
                            <span>{t('filters.month')}</span>
                            <input type="month" value={monthlyFilters.time} onChange={(e) => setFilter('monthly', 'time', e.target.value)} />
                        </label>
                        {activeMonthlyFilters > 0 && (
                            <div className={cx('toolbarActions')}>
                                <button type="button" className={cx('btnGhost')} onClick={() => resetFilters('monthly')}>
                                    <i className="fas fa-xmark" aria-hidden="true" />
                                    {t('actions.clearFilters')}
                                </button>
                            </div>
                        )}
                        {canManageMonthly && (
                            <ColumnToggle
                                columns={monthlyColumns}
                                visible={visibleMonthlyColumns}
                                onToggle={setVisibleMonthlyColumns}
                                onReset={() => setVisibleMonthlyColumns(monthlyColumns.map((c) => c.id))}
                            />
                        )}
                    </div>
                    {loading ? (
                        <LoadingState rows={6} />
                    ) : error ? (
                        <ErrorState title={t('states.errorTitle')} description={error} onRetry={load} />
                    ) : monthlyItems.length === 0 ? (
                        <EmptyState
                            title={t('states.monthlyEmptyTitle')}
                            description={t('states.monthlyEmptyDescription')}
                            icon="fas fa-calendar-alt"
                            action={
                                canManageMonthly && (
                                    <button type="button" className={cx('btnPrimary')} onClick={() => openCreate('monthly')}>
                                        <i className="fas fa-plus" />
                                        {t('actions.add')}
                                    </button>
                                )
                            }
                        />
                    ) : (
                        <>
                            <MonthlySalaryTable
                                items={monthlyItems}
                                visibleColumns={visibleMonthlyColumns}
                                onEdit={(item) => openEdit('monthly', item)}
                                onDelete={(item) => setConfirmTarget({ ...item, type: 'monthly' })}
                                canEdit={canManageMonthly}
                                canDelete={canManageMonthly}
                            />
                            <PaginationBar
                                page={monthlyPagination.page}
                                totalPages={monthlyPagination.totalPages}
                                total={monthlyPagination.total}
                                from={monthlyPagination.from}
                                to={monthlyPagination.to}
                                pageSize={monthlyPagination.pageSize}
                                onPageChange={setMonthlyPage}
                            />
                        </>
                    )}
                </>
            );
        }

        if (tab === 'fixed') {
            return (
                <>
                    <div className={cx('toolbar')}>
                        <div style={{ alignSelf: 'end' }}>
                            <SearchField value={fixedFilters.name} onChange={(v) => setFilter('fixed', 'name', v)} placeholder={t('searchPlaceholder')} />
                        </div>
                        <label className={cx('selectField')}>
                            <span>{t('filters.employee')}</span>
                            <LibrarySelect value={fixedFilters.id} onChange={(e) => setFilter('fixed', 'id', e.target.value)}>
                                <option value="">{t('filters.allEmployees')}</option>
                                {employees.map((emp) => (
                                    <option key={emp.id} value={emp.id}>
                                        {emp.name} ({emp.id})
                                    </option>
                                ))}
                            </LibrarySelect>
                        </label>
                        <label className={cx('selectField')}>
                            <span>{t('filters.category')}</span>
                            <LibrarySelect value={fixedFilters.wageCategories} onChange={(e) => setFilter('fixed', 'wageCategories', e.target.value)}>
                                <option value="">{t('filters.allCategories')}</option>
                                {categories
                                    .filter((c) => c.salaryType === 'Fixed Salary')
                                    .map((cat) => (
                                        <option key={cat.id} value={cat.id}>
                                            {cat.name}
                                        </option>
                                    ))}
                            </LibrarySelect>
                        </label>
                        {activeFixedFilters > 0 && (
                            <div className={cx('toolbarActions')}>
                                <button type="button" className={cx('btnGhost')} onClick={() => resetFilters('fixed')}>
                                    <i className="fas fa-xmark" aria-hidden="true" />
                                    {t('actions.clearFilters')}
                                </button>
                            </div>
                        )}
                        {canManageFixed && (
                            <ColumnToggle
                                columns={fixedColumns}
                                visible={visibleFixedColumns}
                                onToggle={setVisibleFixedColumns}
                                onReset={() => setVisibleFixedColumns(fixedColumns.map((c) => c.id))}
                            />
                        )}
                    </div>
                    {loading ? (
                        <LoadingState rows={6} />
                    ) : error ? (
                        <ErrorState title={t('states.errorTitle')} description={error} onRetry={load} />
                    ) : fixedItems.length === 0 ? (
                        <EmptyState
                            title={t('states.fixedEmptyTitle')}
                            description={t('states.fixedEmptyDescription')}
                            icon="fas fa-money-bill-wave"
                            action={
                                canManageFixed && (
                                    <button type="button" className={cx('btnPrimary')} onClick={() => openCreate('fixed')}>
                                        <i className="fas fa-plus" />
                                        {t('actions.add')}
                                    </button>
                                )
                            }
                        />
                    ) : (
                        <>
                            <FixedSalaryTable
                                items={fixedItems}
                                visibleColumns={visibleFixedColumns}
                                onEdit={(item) => openEdit('fixed', item)}
                                onDelete={(item) => setConfirmTarget({ ...item, type: 'fixed' })}
                                canEdit={canManageFixed}
                                canDelete={canManageFixed}
                            />
                            <PaginationBar
                                page={fixedPagination.page}
                                totalPages={fixedPagination.totalPages}
                                total={fixedPagination.total}
                                from={fixedPagination.from}
                                to={fixedPagination.to}
                                pageSize={fixedPagination.pageSize}
                                onPageChange={setFixedPage}
                            />
                        </>
                    )}
                </>
            );
        }

        if (tab === 'categories') {
            return (
                <>
                    <div className={cx('toolbar')}>
                        <div style={{ alignSelf: 'end' }}>
                            <SearchField
                                value={categoryFilters.name}
                                onChange={(v) => setFilter('categories', 'name', v)}
                                placeholder={t('searchCategoriesPlaceholder')}
                            />
                        </div>
                        <label className={cx('selectField')}>
                            <span>{t('filters.type')}</span>
                            <LibrarySelect value={categoryFilters.salaryType} onChange={(e) => setFilter('categories', 'salaryType', e.target.value)}>
                                <option value="">{t('filters.allTypes')}</option>
                                <option value="Fixed Salary">{t('salaryTypes.fixed')}</option>
                                <option value="Monthly Salary">{t('salaryTypes.monthly')}</option>
                            </LibrarySelect>
                        </label>
                        {activeCategoryFilters > 0 && (
                            <div className={cx('toolbarActions')}>
                                <button type="button" className={cx('btnGhost')} onClick={() => resetFilters('categories')}>
                                    <i className="fas fa-xmark" aria-hidden="true" />
                                    {t('actions.clearFilters')}
                                </button>
                            </div>
                        )}
                        {canManageCategories && (
                            <ColumnToggle
                                columns={categoryColumns}
                                visible={visibleCategoryColumns}
                                onToggle={setVisibleCategoryColumns}
                                onReset={() => setVisibleCategoryColumns(categoryColumns.map((c) => c.id))}
                            />
                        )}
                    </div>
                    {loading ? (
                        <LoadingState rows={6} />
                    ) : error ? (
                        <ErrorState title={t('states.errorTitle')} description={error} onRetry={load} />
                    ) : categories.length === 0 ? (
                        <EmptyState
                            title={t('states.categoriesEmptyTitle')}
                            description={t('states.categoriesEmptyDescription')}
                            icon="fas fa-tags"
                            action={
                                canManageCategories && (
                                    <button type="button" className={cx('btnPrimary')} onClick={() => openCreate('category')}>
                                        <i className="fas fa-plus" />
                                        {t('actions.add')}
                                    </button>
                                )
                            }
                        />
                    ) : (
                        <>
                            <CategoryTable
                                items={categories}
                                visibleColumns={visibleCategoryColumns}
                                onEdit={(item) => openEdit('category', item)}
                                onDelete={(item) => setConfirmTarget({ ...item, type: 'category' })}
                                canEdit={canManageCategories}
                                canDelete={canManageCategories}
                            />
                            <PaginationBar
                                page={categoryPagination.page}
                                totalPages={categoryPagination.totalPages}
                                total={categoryPagination.total}
                                from={categoryPagination.from}
                                to={categoryPagination.to}
                                pageSize={categoryPagination.pageSize}
                                onPageChange={setCategoryPage}
                            />
                        </>
                    )}
                </>
            );
        }

        if (tab === 'tables') {
            // `/api/salary_tables` is now only used for legacy salary records.
            // The Bảng lương tab reads computed rows from `/api/hrm/payroll-table`
            // and the payslips generated from approved payroll runs.
            return <PayrollTableWorkspace employees={employees} />;
        }

        if (tab === 'formulas') {
            return (
                <>
                    <div className={cx('toolbar')}>
                        {canManageFormulas && (
                            <ColumnToggle
                                columns={formulaColumns}
                                visible={visibleFormulaColumns}
                                onToggle={setVisibleFormulaColumns}
                                onReset={() => setVisibleFormulaColumns(formulaColumns.map((c) => c.id))}
                            />
                        )}
                    </div>
                    {loading ? (
                        <LoadingState rows={6} />
                    ) : error ? (
                        <ErrorState title={t('states.errorTitle')} description={error} onRetry={load} />
                    ) : formulas.length === 0 ? (
                        <EmptyState
                            title={t('states.formulasEmptyTitle')}
                            description={t('states.formulasEmptyDescription')}
                            icon="fas fa-calculator"
                            action={
                                canManageFormulas && (
                                    <button type="button" className={cx('btnPrimary')} onClick={() => openCreate('formula')}>
                                        <i className="fas fa-plus" />
                                        {t('actions.add')}
                                    </button>
                                )
                            }
                        />
                    ) : (
                        <>
                            <FormulaTable
                                items={formulas}
                                visibleColumns={visibleFormulaColumns}
                                onEdit={(item) => openEdit('formula', item)}
                                onDelete={(item) => setConfirmTarget({ ...item, type: 'formula' })}
                                canEdit={canManageFormulas}
                                canDelete={canManageFormulas}
                            />
                            <PaginationBar
                                page={formulaPagination.page}
                                totalPages={formulaPagination.totalPages}
                                total={formulaPagination.total}
                                from={formulaPagination.from}
                                to={formulaPagination.to}
                                pageSize={formulaPagination.pageSize}
                                onPageChange={setFormulaPage}
                            />
                        </>
                    )}
                </>
            );
        }

        return null;
    };

    const modalTitle = () => {
        if (modalType === 'monthly') return editingItem ? t('modals.monthly.edit') : t('modals.monthly.create');
        if (modalType === 'fixed') return editingItem ? t('modals.fixed.edit') : t('modals.fixed.create');
        if (modalType === 'category') return editingItem ? t('modals.category.edit') : t('modals.category.create');
        if (modalType === 'formula') return editingItem ? t('modals.formula.edit') : t('modals.formula.create');
        return '';
    };

    const modalDescription = () => {
        if (modalType === 'monthly') return t('modals.monthly.description');
        if (modalType === 'fixed') return t('modals.fixed.description');
        if (modalType === 'category') return t('modals.category.description');
        if (modalType === 'formula') return t('modals.formula.description');
        return '';
    };

    return (
        <div className={cx('hrmPage')}>
            <PageHeader eyebrow={t('eyebrow')} title={t('title')} description={t('description')} actions={null} />

            <section className={cx('section')}>
                <div className={cx('sectionHeader')}>
                    <div>
                        <h2>{t('workspace.title')}</h2>
                        <p>{t('workspace.description')}</p>
                    </div>
                    <Tabs
                        items={payrollTabs}
                        activeTab={tab}
                        onChange={(next) => {
                            setTab(next);
                            setMonthlyPage(1);
                            setFixedPage(1);
                            setCategoryPage(1);
                            setFormulaPage(1);
                        }}
                        label={t('tabs.ariaLabel')}
                    />
                </div>

                {renderTabContent()}
            </section>

            <Modal
                open={modalOpen}
                size={modalType === 'formula' ? 'lg' : 'md'}
                title={modalTitle()}
                description={modalDescription()}
                onClose={closeModal}
                footer={
                    <>
                        <button type="button" className={cx('btnSecondary')} onClick={closeModal} disabled={submitting}>
                            {t('actions.cancel')}
                        </button>
                        <button type="submit" form="payroll-form" className={cx('btnPrimary')} disabled={submitting}>
                            {submitting && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                            {editingItem ? t('actions.saveChanges') : t('actions.create')}
                        </button>
                    </>
                }
            >
                <form id="payroll-form" className={cx('formGrid')} onSubmit={handleSubmit} noValidate>
                    {modalType === 'monthly' && (
                        <>
                            <div className={cx('formField')}>
                                <span>{t('form.employee')}</span>
                                <LibrarySelect name="employeeId" value={form.employeeId} onChange={handleFormChange}>
                                    <option value="">{t('form.selectEmployee')}</option>
                                    {employees.map((emp) => (
                                        <option key={emp.id} value={emp.id}>
                                            {emp.name} ({emp.id})
                                        </option>
                                    ))}
                                </LibrarySelect>
                                {formErrors.employeeId && <small className={cx('formError')}>{formErrors.employeeId}</small>}
                            </div>
                            <div className={cx('formField')}>
                                <span>{t('form.month')}</span>
                                <input type="month" name="month" value={form.month} onChange={handleFormChange} />
                                {formErrors.month && <small className={cx('formError')}>{formErrors.month}</small>}
                            </div>
                            <div className={cx('formField')}>
                                <span>{t('form.category')}</span>
                                <LibrarySelect name="categoryId" value={form.categoryId} onChange={handleFormChange}>
                                    <option value="">{t('form.selectCategory')}</option>
                                    {categories
                                        .filter((c) => c.salaryType === 'Monthly Salary')
                                        .map((cat) => (
                                            <option key={cat.id} value={cat.id}>
                                                {cat.name}
                                            </option>
                                        ))}
                                </LibrarySelect>
                                {formErrors.categoryId && <small className={cx('formError')}>{formErrors.categoryId}</small>}
                            </div>
                            <div className={cx('formField')}>
                                <span>{t('form.amount')}</span>
                                <input type="number" name="amount" value={form.amount} onChange={handleFormChange} placeholder="0" min="0" step="1000" />
                                {formErrors.amount && <small className={cx('formError')}>{formErrors.amount}</small>}
                            </div>
                        </>
                    )}

                    {modalType === 'fixed' && (
                        <>
                            <div className={cx('formField')}>
                                <span>{t('form.employee')}</span>
                                <LibrarySelect name="employeeId" value={form.employeeId} onChange={handleFormChange}>
                                    <option value="">{t('form.selectEmployee')}</option>
                                    {employees.map((emp) => (
                                        <option key={emp.id} value={emp.id}>
                                            {emp.name} ({emp.id})
                                        </option>
                                    ))}
                                </LibrarySelect>
                                {formErrors.employeeId && <small className={cx('formError')}>{formErrors.employeeId}</small>}
                            </div>
                            <div className={cx('formField')}>
                                <span>{t('form.category')}</span>
                                <LibrarySelect name="categoryId" value={form.categoryId} onChange={handleFormChange}>
                                    <option value="">{t('form.selectCategory')}</option>
                                    {categories
                                        .filter((c) => c.salaryType === 'Fixed Salary')
                                        .map((cat) => (
                                            <option key={cat.id} value={cat.id}>
                                                {cat.name}
                                            </option>
                                        ))}
                                </LibrarySelect>
                                {formErrors.categoryId && <small className={cx('formError')}>{formErrors.categoryId}</small>}
                            </div>
                            <div className={cx('formField')}>
                                <span>{t('form.amount')}</span>
                                <input type="number" name="amount" value={form.amount} onChange={handleFormChange} placeholder="0" min="0" step="1000" />
                                {formErrors.amount && <small className={cx('formError')}>{formErrors.amount}</small>}
                            </div>
                        </>
                    )}

                    {modalType === 'category' && (
                        <>
                            <div className={cx('formField')}>
                                <span>{t('form.name')}</span>
                                <input name="name" value={form.name} onChange={handleFormChange} placeholder={t('form.namePlaceholder')} />
                                {formErrors.name && <small className={cx('formError')}>{formErrors.name}</small>}
                            </div>
                            <div className={cx('formField')}>
                                <span>{t('form.symbol')}</span>
                                <input name="symbol" value={form.symbol} onChange={handleFormChange} placeholder={t('form.symbolPlaceholder')} />
                                {formErrors.symbol && <small className={cx('formError')}>{formErrors.symbol}</small>}
                            </div>
                            <div className={cx('formField')}>
                                <span>{t('form.type')}</span>
                                <LibrarySelect name="type" value={form.type} onChange={handleFormChange}>
                                    <option value="Fixed Salary">{t('salaryTypes.fixed')}</option>
                                    <option value="Monthly Salary">{t('salaryTypes.monthly')}</option>
                                </LibrarySelect>
                                {formErrors.type && <small className={cx('formError')}>{formErrors.type}</small>}
                            </div>
                        </>
                    )}

                    {modalType === 'formula' && (
                        <>
                            <div className={cx('formField', 'formFieldFull')}>
                                <span>{t('form.name')}</span>
                                <input name="name" value={form.name} onChange={handleFormChange} placeholder={t('form.formulaNamePlaceholder')} />
                                {formErrors.name && <small className={cx('formError')}>{formErrors.name}</small>}
                            </div>
                            <div className={cx('formField', 'formFieldFull')}>
                                <span>{t('form.expression')}</span>
                                <textarea
                                    name="expression"
                                    rows={4}
                                    value={form.expression}
                                    onChange={handleFormChange}
                                    placeholder={t('form.expressionPlaceholder')}
                                />
                                {formErrors.expression && <small className={cx('formError')}>{formErrors.expression}</small>}
                                <small className={cx('formHint')}>{t('form.expressionHint')}</small>
                                <small className={cx('formHint')}>{t('form.formulaVariables')}</small>
                                <small className={cx('formHint')}>{t('form.formulaFunctions')}</small>
                            </div>
                            <div className={cx('formField', 'formFieldFull')}>
                                <span>{t('form.description')}</span>
                                <textarea
                                    name="description"
                                    rows={3}
                                    value={form.description}
                                    onChange={handleFormChange}
                                    placeholder={t('form.descriptionPlaceholder')}
                                />
                            </div>
                        </>
                    )}
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(confirmTarget)}
                title={
                    confirmTarget?.type === 'category'
                        ? t('confirm.deleteCategory')
                        : confirmTarget?.type === 'formula'
                          ? t('confirm.deleteFormula')
                          : t('confirm.deleteRecord')
                }
                message={confirmTarget ? t('confirm.message', { type: t(`confirm.types.${confirmTarget.type}`) }) : ''}
                confirmLabel={t('actions.delete')}
                tone="danger"
                loading={deleting}
                onConfirm={confirmDelete}
                onClose={() => setConfirmTarget(null)}
            />
        </div>
    );
}

function MonthlySalaryTable({ items, visibleColumns, onEdit, onDelete, canEdit, canDelete }) {
    const { t } = useTranslation(['payroll', 'translation']);
    const isVisible = (id) => visibleColumns.includes(id);

    return (
        <>
            <div className={cx('dataTableWrap', 'desktopOnly')}>
                <table className={cx('dataTable')}>
                    <caption className={cx('srOnlyTableCaption')}>{t('tables.monthlyCaption', { count: items.length })}</caption>
                    <thead>
                        <tr>
                            {isVisible('employee') && <th scope="col">{t('columns.employee')}</th>}
                            {isVisible('month') && <th scope="col">{t('columns.month')}</th>}
                            {isVisible('category') && <th scope="col">{t('columns.category')}</th>}
                            {isVisible('amount') && (
                                <th scope="col" className={cx('actionsHead')}>
                                    {t('columns.amount')}
                                </th>
                            )}
                            {(canEdit || canDelete) && (
                                <th scope="col" className={cx('actionsHead')}>
                                    {t('columns.actions')}
                                </th>
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {items.map((item) => (
                            <tr key={item.id}>
                                {isVisible('employee') && (
                                    <td>
                                        <div className={cx('personCell')}>
                                            {item.image ? (
                                                <img className={cx('avatarImage')} src={item.image} alt={item.employeeName} />
                                            ) : (
                                                <span className={cx('avatar', 'avatar-sm', 'avatar-primary')} title={item.employeeName} aria-hidden="true">
                                                    {item.employeeName
                                                        ?.split(' ')
                                                        .map((p) => p[0])
                                                        .join('')
                                                        .toUpperCase() || 'NA'}
                                                </span>
                                            )}
                                            <div className={cx('personName')}>
                                                <strong>{item.employeeName}</strong>
                                                <span>{item.employeeId}</span>
                                            </div>
                                        </div>
                                    </td>
                                )}
                                {isVisible('month') && <td>{item.month}</td>}
                                {isVisible('category') && <td>{item.categoryName}</td>}
                                {isVisible('amount') && (
                                    <td className={cx('text-right')}>
                                        <strong>{formatVND(item.amount)}</strong>
                                    </td>
                                )}
                                {(canEdit || canDelete) && (
                                    <td>
                                        <div className={cx('tableActions')}>
                                            {canEdit && (
                                                <button
                                                    type="button"
                                                    className={cx('tableAction')}
                                                    onClick={() => onEdit(item)}
                                                    aria-label={t('aria.edit', { name: item.employeeName })}
                                                    title={t('actions.edit')}
                                                >
                                                    <i className="fas fa-pen" aria-hidden="true" />
                                                </button>
                                            )}
                                            {canDelete && (
                                                <button
                                                    type="button"
                                                    className={cx('tableAction', 'dangerAction')}
                                                    onClick={() => onDelete(item)}
                                                    aria-label={t('aria.delete', { name: item.employeeName })}
                                                    title={t('actions.delete')}
                                                >
                                                    <i className="fas fa-trash" aria-hidden="true" />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div className={cx('cardList', 'mobileOnly')}>
                {items.map((item) => (
                    <article className={cx('entityCard')} key={item.id}>
                        <div className={cx('entityCardTop')}>
                            <div className={cx('entityCardText')}>
                                <strong>{item.employeeName}</strong>
                                <span>
                                    {item.month} · {item.categoryName}
                                </span>
                            </div>
                            <strong className={cx('text-success')}>{formatVND(item.amount)}</strong>
                        </div>
                        <dl className={cx('entityCardMeta')}>
                            <div>
                                <dt>{t('labels.employeeId')}</dt>
                                <dd>{item.employeeId}</dd>
                            </div>
                            <div>
                                <dt>{t('columns.month')}</dt>
                                <dd>{item.month}</dd>
                            </div>
                            <div>
                                <dt>{t('columns.category')}</dt>
                                <dd>{item.categoryName}</dd>
                            </div>
                            <div>
                                <dt>{t('columns.amount')}</dt>
                                <dd>{formatVND(item.amount)}</dd>
                            </div>
                        </dl>
                        <div className={cx('entityCardActions')}>
                            {canEdit && (
                                <button type="button" className={cx('btnSecondary')} onClick={() => onEdit(item)}>
                                    <i className="fas fa-pen" />
                                    {t('actions.edit')}
                                </button>
                            )}
                            {canDelete && (
                                <button type="button" className={cx('btnDanger')} onClick={() => onDelete(item)}>
                                    <i className="fas fa-trash" />
                                    {t('actions.delete')}
                                </button>
                            )}
                        </div>
                    </article>
                ))}
            </div>
        </>
    );
}

function FixedSalaryTable({ items, visibleColumns, onEdit, onDelete, canEdit, canDelete }) {
    const { t } = useTranslation(['payroll', 'translation']);
    const isVisible = (id) => visibleColumns.includes(id);

    return (
        <>
            <div className={cx('dataTableWrap', 'desktopOnly')}>
                <table className={cx('dataTable')}>
                    <caption className={cx('srOnlyTableCaption')}>{t('tables.fixedCaption', { count: items.length })}</caption>
                    <thead>
                        <tr>
                            {isVisible('employee') && <th scope="col">{t('columns.employee')}</th>}
                            {isVisible('category') && <th scope="col">{t('columns.category')}</th>}
                            {isVisible('amount') && (
                                <th scope="col" className={cx('actionsHead')}>
                                    {t('columns.amount')}
                                </th>
                            )}
                            {(canEdit || canDelete) && (
                                <th scope="col" className={cx('actionsHead')}>
                                    {t('columns.actions')}
                                </th>
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {items.map((item) => (
                            <tr key={item.id}>
                                {isVisible('employee') && (
                                    <td>
                                        <div className={cx('personCell')}>
                                            {item.image ? (
                                                <img className={cx('avatarImage')} src={item.image} alt={item.employeeName} />
                                            ) : (
                                                <span className={cx('avatar', 'avatar-sm', 'avatar-primary')} title={item.employeeName} aria-hidden="true">
                                                    {item.employeeName
                                                        ?.split(' ')
                                                        .map((p) => p[0])
                                                        .join('')
                                                        .toUpperCase() || 'NA'}
                                                </span>
                                            )}
                                            <div className={cx('personName')}>
                                                <strong>{item.employeeName}</strong>
                                                <span>{item.employeeId}</span>
                                            </div>
                                        </div>
                                    </td>
                                )}
                                {isVisible('category') && <td>{item.categoryName}</td>}
                                {isVisible('amount') && (
                                    <td className={cx('text-right')}>
                                        <strong>{formatVND(item.amount)}</strong>
                                    </td>
                                )}
                                {(canEdit || canDelete) && (
                                    <td>
                                        <div className={cx('tableActions')}>
                                            {canEdit && (
                                                <button
                                                    type="button"
                                                    className={cx('tableAction')}
                                                    onClick={() => onEdit(item)}
                                                    aria-label={t('aria.edit', { name: item.employeeName })}
                                                    title={t('actions.edit')}
                                                >
                                                    <i className="fas fa-pen" aria-hidden="true" />
                                                </button>
                                            )}
                                            {canDelete && (
                                                <button
                                                    type="button"
                                                    className={cx('tableAction', 'dangerAction')}
                                                    onClick={() => onDelete(item)}
                                                    aria-label={t('aria.delete', { name: item.employeeName })}
                                                    title={t('actions.delete')}
                                                >
                                                    <i className="fas fa-trash" aria-hidden="true" />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div className={cx('cardList', 'mobileOnly')}>
                {items.map((item) => (
                    <article className={cx('entityCard')} key={item.id}>
                        <div className={cx('entityCardTop')}>
                            <div className={cx('entityCardText')}>
                                <strong>{item.employeeName}</strong>
                                <span>{item.categoryName}</span>
                            </div>
                            <strong className={cx('text-success')}>{formatVND(item.amount)}</strong>
                        </div>
                        <dl className={cx('entityCardMeta')}>
                            <div>
                                <dt>{t('labels.employeeId')}</dt>
                                <dd>{item.employeeId}</dd>
                            </div>
                            <div>
                                <dt>{t('columns.category')}</dt>
                                <dd>{item.categoryName}</dd>
                            </div>
                            <div>
                                <dt>{t('columns.amount')}</dt>
                                <dd>{formatVND(item.amount)}</dd>
                            </div>
                        </dl>
                        <div className={cx('entityCardActions')}>
                            {canEdit && (
                                <button type="button" className={cx('btnSecondary')} onClick={() => onEdit(item)}>
                                    <i className="fas fa-pen" />
                                    {t('actions.edit')}
                                </button>
                            )}
                            {canDelete && (
                                <button type="button" className={cx('btnDanger')} onClick={() => onDelete(item)}>
                                    <i className="fas fa-trash" />
                                    {t('actions.delete')}
                                </button>
                            )}
                        </div>
                    </article>
                ))}
            </div>
        </>
    );
}

function CategoryTable({ items, visibleColumns, onEdit, onDelete, canEdit, canDelete }) {
    const { t } = useTranslation(['payroll', 'translation']);
    const isVisible = (id) => visibleColumns.includes(id);

    return (
        <>
            <div className={cx('dataTableWrap', 'desktopOnly')}>
                <table className={cx('dataTable')}>
                    <caption className={cx('srOnlyTableCaption')}>{t('tables.categoriesCaption', { count: items.length })}</caption>
                    <thead>
                        <tr>
                            {isVisible('name') && <th scope="col">{t('columns.name')}</th>}
                            {isVisible('symbol') && <th scope="col">{t('columns.symbol')}</th>}
                            {isVisible('type') && <th scope="col">{t('columns.type')}</th>}
                            {(canEdit || canDelete) && (
                                <th scope="col" className={cx('actionsHead')}>
                                    {t('columns.actions')}
                                </th>
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {items.map((item) => (
                            <tr key={item.id}>
                                {isVisible('name') && (
                                    <td>
                                        <strong>{item.name}</strong>
                                    </td>
                                )}
                                {isVisible('symbol') && (
                                    <td>
                                        <code>{item.symbol}</code>
                                    </td>
                                )}
                                {isVisible('type') && (
                                    <td>
                                        <StatusBadge status={item.salaryType}>{salaryTypeLabel(t, item.salaryType)}</StatusBadge>{' '}
                                    </td>
                                )}
                                {(canEdit || canDelete) && (
                                    <td>
                                        <div className={cx('tableActions')}>
                                            {canEdit && (
                                                <button
                                                    type="button"
                                                    className={cx('tableAction')}
                                                    onClick={() => onEdit(item)}
                                                    aria-label={t('aria.edit', { name: item.name })}
                                                    title={t('actions.edit')}
                                                >
                                                    <i className="fas fa-pen" aria-hidden="true" />
                                                </button>
                                            )}
                                            {canDelete && (
                                                <button
                                                    type="button"
                                                    className={cx('tableAction', 'dangerAction')}
                                                    onClick={() => onDelete(item)}
                                                    aria-label={t('aria.delete', { name: item.name })}
                                                    title={t('actions.delete')}
                                                >
                                                    <i className="fas fa-trash" aria-hidden="true" />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div className={cx('cardList', 'mobileOnly')}>
                {items.map((item) => (
                    <article className={cx('entityCard')} key={item.id}>
                        <div className={cx('entityCardTop')}>
                            <div className={cx('entityCardText')}>
                                <strong>{item.name}</strong>
                                <span>
                                    {item.symbol} · {salaryTypeLabel(t, item.salaryType)}
                                </span>
                            </div>
                            <StatusBadge status={item.salaryType}>{salaryTypeLabel(t, item.salaryType)}</StatusBadge>
                        </div>
                        <dl className={cx('entityCardMeta')}>
                            <div>
                                <dt>{t('columns.name')}</dt>
                                <dd>{item.name}</dd>
                            </div>
                            <div>
                                <dt>{t('columns.symbol')}</dt>
                                <dd>
                                    <code>{item.symbol}</code>
                                </dd>
                            </div>
                            <div>
                                <dt>{t('columns.type')}</dt>
                                <dd>{salaryTypeLabel(t, item.salaryType)}</dd>
                            </div>
                        </dl>
                        <div className={cx('entityCardActions')}>
                            {canEdit && (
                                <button type="button" className={cx('btnSecondary')} onClick={() => onEdit(item)}>
                                    <i className="fas fa-pen" />
                                    {t('actions.edit')}
                                </button>
                            )}
                            {canDelete && (
                                <button type="button" className={cx('btnDanger')} onClick={() => onDelete(item)}>
                                    <i className="fas fa-trash" />
                                    {t('actions.delete')}
                                </button>
                            )}
                        </div>
                    </article>
                ))}
            </div>
        </>
    );
}

function FormulaTable({ items, visibleColumns, onEdit, onDelete, canEdit, canDelete }) {
    const { t } = useTranslation(['payroll', 'translation']);
    const isVisible = (id) => visibleColumns.includes(id);

    return (
        <>
            <div className={cx('dataTableWrap', 'desktopOnly')}>
                <table className={cx('dataTable')}>
                    <caption className={cx('srOnlyTableCaption')}>{t('tables.formulasCaption', { count: items.length })}</caption>
                    <thead>
                        <tr>
                            {isVisible('name') && <th scope="col">{t('columns.name')}</th>}
                            {isVisible('expression') && <th scope="col">{t('columns.expression')}</th>}
                            {isVisible('description') && <th scope="col">{t('columns.description')}</th>}
                            {(canEdit || canDelete) && (
                                <th scope="col" className={cx('actionsHead')}>
                                    {t('columns.actions')}
                                </th>
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {items.map((item) => (
                            <tr key={item.id}>
                                {isVisible('name') && (
                                    <td>
                                        <strong>{item.name}</strong>
                                    </td>
                                )}
                                {isVisible('expression') && (
                                    <td>
                                        <code>{item.expression}</code>
                                    </td>
                                )}
                                {isVisible('description') && <td>{item.description || '—'}</td>}
                                {(canEdit || canDelete) && (
                                    <td>
                                        <div className={cx('tableActions')}>
                                            {canEdit && (
                                                <button
                                                    type="button"
                                                    className={cx('tableAction')}
                                                    onClick={() => onEdit(item)}
                                                    aria-label={t('aria.edit', { name: item.name })}
                                                    title={t('actions.edit')}
                                                >
                                                    <i className="fas fa-pen" aria-hidden="true" />
                                                </button>
                                            )}
                                            {canDelete && (
                                                <button
                                                    type="button"
                                                    className={cx('tableAction', 'dangerAction')}
                                                    onClick={() => onDelete(item)}
                                                    aria-label={t('aria.delete', { name: item.name })}
                                                    title={t('actions.delete')}
                                                >
                                                    <i className="fas fa-trash" aria-hidden="true" />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                )}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div className={cx('cardList', 'mobileOnly')}>
                {items.map((item) => (
                    <article className={cx('entityCard')} key={item.id}>
                        <div className={cx('entityCardTop')}>
                            <div className={cx('entityCardText')}>
                                <strong>{item.name}</strong>
                                <span>{t('labels.formula')}</span>
                            </div>
                        </div>
                        <dl className={cx('entityCardMeta')}>
                            <div>
                                <dt>{t('columns.expression')}</dt>
                                <dd>
                                    <code>{item.expression}</code>
                                </dd>
                            </div>
                            <div>
                                <dt>{t('columns.description')}</dt>
                                <dd>{item.description || '—'}</dd>
                            </div>
                        </dl>
                        <div className={cx('entityCardActions')}>
                            {canEdit && (
                                <button type="button" className={cx('btnSecondary')} onClick={() => onEdit(item)}>
                                    <i className="fas fa-pen" />
                                    {t('actions.edit')}
                                </button>
                            )}
                            {canDelete && (
                                <button type="button" className={cx('btnDanger')} onClick={() => onDelete(item)}>
                                    <i className="fas fa-trash" />
                                    {t('actions.delete')}
                                </button>
                            )}
                        </div>
                    </article>
                ))}
            </div>
        </>
    );
}
