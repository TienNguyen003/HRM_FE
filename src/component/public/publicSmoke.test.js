import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import HomePage from './HomePage';
import CareersPage from './CareersPage';
import AboutPage from './AboutPage';
import ContactPage from './ContactPage';
import JobDetailPage from './JobDetailPage';
import ApplyPage from './ApplyPage';
import PublicShell from './PublicShell';

// The backend may be unavailable in CI; publicApiService falls back to its
// bundled demo data, so these pages must still render without a server.

jest.mock('../../untils/AuthContext', () => {
    const auth = { state: { isAuthenticated: false, account: null }, logout: jest.fn() };
    return { useAuth: () => auth, __auth: auth };
});

const mockAuth = require('../../untils/AuthContext').__auth;

jest.mock('../../services/publicApiService', () => ({
    publicApiService: {
        getFeaturedJobs: jest.fn(),
        getJobs: jest.fn(),
        getJobBySlug: jest.fn(),
        getStats: jest.fn(),
        getTestimonials: jest.fn(),
        apply: jest.fn(),
    },
}));

const mockJob = {
    id: 'POS-1', slug: 'frontend-engineer', title: 'Frontend Engineer', department: 'Engineering',
    location: 'Ho Chi Minh City', type: 'Full-time', experience: '2-4 years', salary: '20M',
    deadline: '2027-12-31', postedAt: '2026-11-01', openings: 1, status: 'Open', published: true,
    featured: true, description: 'Build great UI', responsibilities: ['Build'], requirements: ['React'], benefits: ['Health'],
};

beforeEach(() => {
    window.scrollTo = jest.fn();
    mockAuth.state = { isAuthenticated: false, account: null };
    mockAuth.logout.mockClear();
    const { publicApiService } = require('../../services/publicApiService');
    publicApiService.getFeaturedJobs.mockResolvedValue([mockJob]);
    publicApiService.getJobs.mockResolvedValue({ items: [mockJob], total: 1, departments: ['Engineering'], locations: ['Ho Chi Minh City'], employmentTypes: ['Full-time'], experienceLevels: ['2-4 years'] });
    publicApiService.getJobBySlug.mockResolvedValue(mockJob);
    publicApiService.getStats.mockResolvedValue({ openJobs: 1, totalCandidates: 10, departments: 1, locations: 1, hiredThisYear: 2 });
    publicApiService.getTestimonials.mockResolvedValue([{ id: 1, name: 'A', role: 'Dev', quote: 'Great', initials: 'A' }]);
    publicApiService.apply.mockResolvedValue({ id: 'APP-1' });
});

const wrap = (ui, path = '/', pattern = '*') => render(
    <MemoryRouter initialEntries={[path]}>
        <Routes><Route path={pattern} element={ui} /></Routes>
    </MemoryRouter>,
);

describe('public website pages', () => {
    it('renders homepage sections and featured jobs', async () => {
        wrap(<HomePage />);
        expect(screen.getByText(/Xây sự nghiệp/)).toBeInTheDocument();
        await waitFor(() => expect(screen.getAllByText('Frontend Engineer').length).toBeGreaterThan(0));
        expect(screen.getByText(/Việc làm nổi bật/)).toBeInTheDocument();
    });

    it('renders careers with filters', async () => {
        wrap(<CareersPage />);
        expect(screen.getByText(/Cơ hội nghề nghiệp/)).toBeInTheDocument();
        await waitFor(() => expect(screen.getAllByText('Frontend Engineer').length).toBeGreaterThan(0));
        expect(screen.getByText(/1 vị trí/)).toBeInTheDocument();
    });

    it('renders about and contact', () => {
        const { unmount } = wrap(<AboutPage />);
        expect(screen.getByText('Về Northstar')).toBeInTheDocument();
        unmount();
        wrap(<ContactPage />);
        expect(screen.getByText('Liên hệ với chúng tôi')).toBeInTheDocument();
    });

    it('renders job detail and apply form', async () => {
        const { unmount } = wrap(<JobDetailPage />, '/careers/frontend-engineer', '/careers/:slug');
        await waitFor(() => expect(screen.getByText('Trách nhiệm công việc')).toBeInTheDocument());
        unmount();
        wrap(<ApplyPage />, '/apply/frontend-engineer', '/apply/:slug');
        await waitFor(() => expect(screen.getByText(/Ứng tuyển: Frontend Engineer/)).toBeInTheDocument());
        expect(screen.getByText(/CV \/ Resume/)).toBeInTheDocument();
    });

    it('renders public shell navigation and footer', () => {
        wrap(<PublicShell><div>child</div></PublicShell>);
        expect(screen.getAllByRole('link', { name: 'Tuyển dụng' }).length).toBeGreaterThan(0);
        expect(screen.getByText(/All rights reserved/)).toBeInTheDocument();
    });

    it('shows the login button for anonymous visitors', () => {
        wrap(<PublicShell><div>child</div></PublicShell>);
        expect(screen.getAllByText('Đăng nhập').length).toBeGreaterThan(0);
        expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
    });

    it('shows a Dashboard shortcut and account menu when authenticated', async () => {
        mockAuth.state = {
            isAuthenticated: true,
            account: { username: 'admin', role: { name: 'Administrator' }, employee: { name: 'Nguyen Van Admin' } },
        };
        wrap(<PublicShell><div>child</div></PublicShell>);
        expect(screen.getAllByText('Dashboard').length).toBeGreaterThan(0);
        expect(screen.queryByText('Đăng nhập')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Menu tài khoản' }));
        expect(screen.getByRole('menuitem', { name: /Đăng xuất/ })).toBeInTheDocument();
        expect(screen.getByText('Nguyen Van Admin')).toBeInTheDocument();
    });
});
