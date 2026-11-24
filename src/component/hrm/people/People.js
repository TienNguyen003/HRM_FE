import { useCallback, useEffect, useMemo, useState } from 'react';
import classNames from 'classnames/bind';

import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import routes from '../../../config/routes';
import { useAuth } from '../../../untils/AuthContext';
import { hrmService } from '../../../services/hrmService';
import { MetricCard, PageHeader, StatusBadge, EmptyState, LoadingState, PaginationBar } from '../common/ui';
import styles from '../hrm-pages.module.scss';

const cx = classNames.bind(styles);

const defaultUserFilters = { search: '', department: '', position: '', status: '' };