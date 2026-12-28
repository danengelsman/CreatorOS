import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';
import LoadingScreen from './components/LoadingScreen';

export interface MyRouterContext {
  auth: {
    user: any;
    isAuthenticated: boolean;
  };
}

export const router = createRouter({
  routeTree,
  // Leaf routes are lazy-loaded (see src/routes/*.lazy.tsx); show the same
  // loading screen used at boot while a route chunk is in flight instead of
  // a blank content area.
  defaultPendingComponent: LoadingScreen,
  defaultPendingMinMs: 0,
  context: {
    auth: {
      user: null,
      isAuthenticated: false,
    },
  },
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
