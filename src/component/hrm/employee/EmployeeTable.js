import classNames from 'classnames/bind';

import { Avatar, EmptyState, SortableHeader, StatusBadge } from '../common/ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

const initialsOf = (employee) => employee.initials || employee.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase();

/**
 * Desktop table + mobile card list for the employee directory.
 *
 * Both presentations render the SAME data from `items`, so they can never
 * drift apart. Below 768px CSS swaps `.desktopOnly` for `.mobileOnly`.
 */
export default function EmployeeTable({ items, visibleColumns, sort, sortDirection, onSort, onView, onEdit, onDelete, canEdit, canDelete }) {
    const isVisible = (id) => visibleColumns.includes(id);

    if (items.length === 0) {
        return (
            <EmptyState
                title="No employees found"
                description="There are no employees matching your current search and filters. Try broadening the search or clearing a filter."
            />
        );
    }

    return (
        <>
            {/* ------------------------------ desktop table ------------------- */}
            <div className={cx('dataTableWrap', 'desktopOnly')}>
                <table className={cx('dataTable')}>
                    <caption className={cx('srOnlyTableCaption')}>Employee directory, {items.length} records</caption>
                    <thead>
                        <tr>
                            {isVisible('employee') && (
                                <SortableHeader label="Employee" field="name" sort={sort} sortDirection={sortDirection} onSort={onSort} />
                            )}
                            {isVisible('position') && <SortableHeader label="Position" field="position" sort={sort} sortDirection={sortDirection} onSort={onSort} />}
                            {isVisible('department') && <SortableHeader label="Department" field="department" sort={sort} sortDirection={sortDirection} onSort={onSort} />}
                            {isVisible('contact') && <th scope="col">Contact</th>}
                            {isVisible('status') && <th scope="col">Status</th>}
                            {isVisible('joined') && <SortableHeader label="Joined" field="joined" sort={sort} sortDirection={sortDirection} onSort={onSort} />}
                            <th scope="col" className={cx('actionsHead')}>
                                Actions
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {items.map((employee) => (
                            <tr key={employee.id}>
                                {isVisible('employee') && (
                                    <td>
                                        <div className={cx('personCell')}>
                                            <Avatar initials={initialsOf(employee)} name={employee.name} size="sm" tone="primary" />
                                            <div className={cx('personName')}>
                                                <strong>{employee.name}</strong>
                                                <span>{employee.id}</span>
                                            </div>
                                        </div>
                                    </td>
                                )}
                                {isVisible('position') && <td>{employee.position}</td>}
                                {isVisible('department') && <td>{employee.department}</td>}
                                {isVisible('contact') && (
                                    <td>
                                        <div className={cx('personName')}>
                                            <span>{employee.email}</span>
                                            <span>{employee.phone}</span>
                                        </div>
                                    </td>
                                )}
                                {isVisible('status') && (
                                    <td>
                                        <StatusBadge status={employee.status} />
                                    </td>
                                )}
                                {isVisible('joined') && <td>{employee.joinedDate}</td>}
                                <td>
                                    <div className={cx('tableActions')}>
                                        <button type="button" className={cx('tableAction')} onClick={() => onView(employee)} aria-label={`View ${employee.name}`} title="View profile">
                                            <i className="fas fa-eye" aria-hidden="true" />
                                        </button>
                                        {canEdit && (
                                            <button type="button" className={cx('tableAction')} onClick={() => onEdit(employee)} aria-label={`Edit ${employee.name}`} title="Edit employee">
                                                <i className="fas fa-pen" aria-hidden="true" />
                                            </button>
                                        )}
                                        {canDelete && (
                                            <button type="button" className={cx('tableAction', 'dangerAction')} onClick={() => onDelete(employee)} aria-label={`Delete ${employee.name}`} title="Delete employee">
                                                <i className="fas fa-trash" aria-hidden="true" />
                                            </button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* ------------------------------ mobile cards -------------------- */}
            <div className={cx('cardList', 'mobileOnly')}>
                {items.map((employee) => (
                    <article className={cx('entityCard')} key={employee.id}>
                        <div className={cx('entityCardTop')}>
                            <Avatar initials={initialsOf(employee)} name={employee.name} size="md" tone="primary" />
                            <div className={cx('entityCardText')}>
                                <strong>{employee.name}</strong>
                                <span>
                                    {employee.position} &middot; {employee.department}
                                </span>
                            </div>
                            <StatusBadge status={employee.status} />
                        </div>
                        <dl className={cx('entityCardMeta')}>
                            <div>
                                <dt>Employee ID</dt>
                                <dd>{employee.id}</dd>
                            </div>
                            <div>
                                <dt>Joined</dt>
                                <dd>{employee.joinedDate}</dd>
                            </div>
                            <div>
                                <dt>Email</dt>
                                <dd className={cx('breakAll')}>{employee.email}</dd>
                            </div>
                            <div>
                                <dt>Phone</dt>
                                <dd>{employee.phone}</dd>
                            </div>
                        </dl>
                        <div className={cx('entityCardActions')}>
                            <button type="button" className={cx('btnSecondary')} onClick={() => onView(employee)}>
                                <i className="fas fa-eye" aria-hidden="true" /> View profile
                            </button>
                            {canEdit && (
                                <button type="button" className={cx('btnSecondary')} onClick={() => onEdit(employee)}>
                                    <i className="fas fa-pen" aria-hidden="true" /> Edit
                                </button>
                            )}
                            {canDelete && (
                                <button type="button" className={cx('btnDanger')} onClick={() => onDelete(employee)}>
                                    <i className="fas fa-trash" aria-hidden="true" /> Delete
                                </button>
                            )}
                        </div>
                    </article>
                ))}
            </div>
        </>
    );
}

