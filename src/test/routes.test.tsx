import { renderRouter, screen } from 'expo-router/testing-library';
import path from 'path';

// The native databases are not available in Jest; the gate just renders its children here.
jest.mock('@/db/DatabaseGate', () => ({
  DatabaseGate: ({ children }: { children: unknown }) => children,
}));

// Every route in the navigation map renders (placeholders for now).
const appDir = path.join(__dirname, '..', 'app');

const routes = [
  '/characters',
  '/combat',
  '/dice',
  '/compendium',
  '/more',
  '/more/journal',
  '/more/homebrew',
  '/more/backup',
  '/more/settings',
  '/more/about',
  '/more/licenses',
];

describe('route shell', () => {
  it.each(routes)('renders %s', async (route) => {
    await renderRouter(appDir, { initialUrl: route });
    expect(screen).toHavePathname(route);
  });
});
