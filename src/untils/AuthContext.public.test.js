import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';

jest.mock('../component/globalstyle/checkToken', () => ({
    introspect: jest.fn(),
    getMyInfo: jest.fn(),
    refreshToken: jest.fn(),
}));

jest.mock('./WebSocketService', () => ({ WebSocketService: jest.fn(() => () => {}) }));

const { introspect } = require('../component/globalstyle/checkToken');

function Probe() {
    const { state } = useAuth();
    return <div data-testid="state">{state.isAuthenticated ? 'auth' : 'guest'}</div>;
}

describe('AuthProvider on public website routes', () => {
    beforeEach(() => {
        localStorage.clear();
        window.history.pushState({}, '', '/');
        introspect.mockReset();
    });

    it('renders public visitors immediately without a token', async () => {
        render(<AuthProvider><MemoryRouter><Probe /></MemoryRouter></AuthProvider>);
        expect(screen.getByTestId('state')).toBeInTheDocument();
        await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('guest'));
    });

    it('clears a stale token without redirecting away from a public page', async () => {
        localStorage.setItem('authorizationData', 'stale-token');
        introspect.mockRejectedValueOnce(new Error('invalid'));
        render(<AuthProvider><MemoryRouter><Probe /></MemoryRouter></AuthProvider>);

        await waitFor(() => expect(screen.getByTestId('state').textContent).toBe('guest'));
        expect(localStorage.getItem('authorizationData')).toBeNull();
        // A public visitor must stay on the public page, not be bounced.
        expect(window.location.pathname).toBe('/');
    });
});
