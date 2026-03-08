export const APP_ROUTE_META = [
    {
        id: 'landing',
        path: '/',
        label: 'Landing',
        componentName: 'Landing',
        requiresAuth: false,
        showGlobalNavigation: true
    },
    {
        id: 'landing-home',
        path: '/home',
        label: 'Home',
        redirectTo: '/#home',
        requiresAuth: false,
        showGlobalNavigation: true
    },
    {
        id: 'landing-features',
        path: '/features',
        label: 'Features',
        redirectTo: '/#features',
        requiresAuth: false,
        showGlobalNavigation: true
    },
    {
        id: 'landing-about',
        path: '/about',
        label: 'About',
        redirectTo: '/#about',
        requiresAuth: false,
        showGlobalNavigation: true
    },
    {
        id: 'login',
        path: '/login',
        label: 'Login',
        componentName: 'Login',
        requiresAuth: false,
        showGlobalNavigation: true
    },
    {
        id: 'signup',
        path: '/signup',
        label: 'Signup',
        componentName: 'Signup',
        requiresAuth: false,
        showGlobalNavigation: true
    },
    {
        id: 'dashboard',
        path: '/dashboard',
        label: 'Dashboard',
        componentName: 'Dashboard',
        requiresAuth: true,
        showGlobalNavigation: true
    },
    {
        id: 'ai-mentor',
        path: '/ai-mentor',
        label: 'AI Mentor',
        componentName: 'AIMentor',
        requiresAuth: true,
        showGlobalNavigation: true
    },
    {
        id: 'code-studio',
        path: '/ai-mentor/code-studio',
        label: 'Code Studio',
        componentName: 'CodeStudio',
        requiresAuth: true,
        showGlobalNavigation: true
    },
    {
        id: 'note-studio',
        path: '/notes/studio',
        label: 'Note Studio',
        componentName: 'NoteStudio',
        requiresAuth: true,
        showGlobalNavigation: true
    },
    {
        id: 'shared-chat',
        path: '/shared/:token',
        label: 'Shared Chat',
        componentName: 'SharedChat',
        requiresAuth: false,
        showGlobalNavigation: true
    }
];
