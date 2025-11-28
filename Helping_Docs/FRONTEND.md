# Frontend Development Guide

## Overview

Next.js 15 application with React 19, optimized for performance, SEO, and user experience. Server-side rendering for public pages, client-side interactivity for dashboards.

**Stack:** Next.js 15 + React 19 + TanStack Query + Zustand + Tailwind + Radix UI

---

## Architecture Principles

### Core Design Rules

1. **Server-First** - Use React Server Components by default
2. **Progressive Enhancement** - Works without JavaScript
3. **Performance Budget** - Lighthouse score >90
4. **Accessibility First** - WCAG 2.1 AA compliance
5. **Mobile-First** - Responsive design from smallest screen
6. **Type-Safe** - End-to-end TypeScript
7. **Component-Driven** - Storybook for all UI components

### Project Structure

```
apps/web/
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   ├── signup/
│   │   └── reset-password/
│   ├── (dashboard)/
│   │   ├── dashboard/
│   │   ├── profile/
│   │   ├── settings/
│   │   └── layout.tsx
│   ├── (public)/
│   │   ├── page.tsx              # Landing
│   │   ├── about/
│   │   ├── projects/
│   │   ├── events/
│   │   ├── leaderboard/
│   │   ├── community/
│   │   └── portfolio/[slug]/
│   ├── api/                       # Route handlers
│   ├── layout.tsx
│   └── globals.css
├── components/
│   ├── layout/                    # Header, Footer, Sidebar
│   ├── features/                  # Feature-specific components
│   └── ui/                        # Shared UI components
├── lib/
│   ├── api/                       # API client
│   ├── hooks/                     # Custom hooks
│   ├── stores/                    # Zustand stores
│   └── utils/
└── styles/
```

---

## Component Architecture

### Component Categories

```typescript
// 1. Server Components (default)
// - Fetch data directly
// - No interactivity
// - Better performance
export default async function ProjectList() {
  const projects = await getProjects();
  return <div>{projects.map(...)}</div>;
}

// 2. Client Components
// - Interactive
// - Use hooks
// - Marked with 'use client'
'use client';
export function ProjectCard() {
  const [liked, setLiked] = useState(false);
  return <button onClick={() => setLiked(!liked)}>...</button>;
}

// 3. Shared Components (packages/ui)
// - Design system
// - Reusable across apps
// - Documented in Storybook
export function Button({ variant, children }: ButtonProps) {
  return <button className={cn(variants[variant])}>{children}</button>;
}
```


---

## State Management Strategy

### Local State (useState)
```typescript
// Use for: Component-specific state
const [isOpen, setIsOpen] = useState(false);
```

### Server State (TanStack Query)
```typescript
// Use for: API data
const { data, isLoading } = useQuery({
  queryKey: ['projects', filters],
  queryFn: () => api.getProjects(filters),
});
```

### Global State (Zustand)
```typescript
// Use for: Cross-component state
interface AuthStore {
  user: User | null;
  setUser: (user: User) => void;
  logout: () => void;
}

const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  logout: () => set({ user: null }),
}));
```

### URL State (searchParams)
```typescript
// Use for: Shareable state
const searchParams = useSearchParams();
const page = searchParams.get('page') || '1';
```

---

## Data Fetching Patterns

### Server Components (Preferred)

```typescript
// app/projects/page.tsx
export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: { page?: string; filter?: string };
}) {
  const projects = await getProjects({
    page: Number(searchParams.page) || 1,
    filter: searchParams.filter,
  });

  return <ProjectList projects={projects} />;
}

// Parallel data fetching
const [projects, events] = await Promise.all([
  getProjects(),
  getEvents(),
]);
```

### Client Components (Interactive)

```typescript
'use client';

export function ProjectList() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['projects'],
    queryFn: api.getProjects,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  if (isLoading) return <Skeleton />;
  if (error) return <ErrorState />;
  
  return <div>{data.map(...)}</div>;
}
```

### Infinite Scroll

```typescript
const {
  data,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
} = useInfiniteQuery({
  queryKey: ['activities'],
  queryFn: ({ pageParam }) => api.getActivities({ cursor: pageParam }),
  getNextPageParam: (lastPage) => lastPage.pagination.nextCursor,
});
```

---

## Routing & Navigation

### App Router Structure

```typescript
// Static routes
/                          # Landing page
/about                     # About page
/projects                  # Projects list
/projects/[id]             # Project detail

// Dynamic routes
/portfolio/[username]      # User portfolio
/events/[slug]             # Event detail

// Route groups (no URL segment)
/(auth)/login              # /login
/(dashboard)/profile       # /profile

// Parallel routes
/@modal/(.)projects/[id]   # Modal overlay

// Intercepting routes
/feed/(..)photo/[id]       # Intercept navigation
```

### Navigation Patterns

```typescript
// Link component (prefetches)
import Link from 'next/link';
<Link href="/projects">Projects</Link>

// Programmatic navigation
import { useRouter } from 'next/navigation';
const router = useRouter();
router.push('/dashboard');
router.back();

// Search params
const params = new URLSearchParams(searchParams);
params.set('page', '2');
router.push(`/projects?${params.toString()}`);
```

---

## Performance Optimization

### Code Splitting

```typescript
// Dynamic imports
const Chart = dynamic(() => import('@/components/Chart'), {
  loading: () => <Skeleton />,
  ssr: false, // Client-only
});

// Route-based splitting (automatic)
// Each page is a separate chunk
```

### Image Optimization

```typescript
import Image from 'next/image';

<Image
  src="/avatar.jpg"
  alt="User avatar"
  width={200}
  height={200}
  priority // Above fold
  placeholder="blur"
  blurDataURL="data:image/..."
/>

// Remote images
<Image
  src="https://cdn.example.com/image.jpg"
  alt="..."
  width={200}
  height={200}
  loader={({ src, width }) => `${src}?w=${width}`}
/>
```

### Font Optimization

```typescript
// app/layout.tsx
import { Inter, Fira_Code } from 'next/font/google';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const firaCode = Fira_Code({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-mono',
});

export default function RootLayout({ children }) {
  return (
    <html className={`${inter.variable} ${firaCode.variable}`}>
      <body>{children}</body>
    </html>
  );
}
```

### Caching Strategy

```typescript
// Static pages (build time)
export const dynamic = 'force-static';

// Dynamic pages (request time)
export const dynamic = 'force-dynamic';

// Revalidate every 60 seconds
export const revalidate = 60;

// Cache fetch requests
fetch('https://api.example.com/data', {
  next: { revalidate: 3600 }, // 1 hour
});

// No cache
fetch('https://api.example.com/data', {
  cache: 'no-store',
});
```

---

## UI Component Guidelines

### Design System (packages/ui)

```typescript
// Button component
export interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
  onClick?: () => void;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  disabled,
  children,
  onClick,
}: ButtonProps) {
  return (
    <button
      className={cn(
        'rounded-lg font-medium transition-colors',
        variants[variant],
        sizes[size],
        (loading || disabled) && 'opacity-50 cursor-not-allowed'
      )}
      disabled={loading || disabled}
      onClick={onClick}
    >
      {loading ? <Spinner /> : children}
    </button>
  );
}
```

### Accessibility Requirements

```typescript
// Semantic HTML
<nav aria-label="Main navigation">
  <ul>
    <li><a href="/">Home</a></li>
  </ul>
</nav>

// ARIA labels
<button aria-label="Close modal" onClick={onClose}>
  <X />
</button>

// Keyboard navigation
<div
  role="button"
  tabIndex={0}
  onKeyDown={(e) => e.key === 'Enter' && onClick()}
  onClick={onClick}
>
  Click me
</div>

// Focus management
const inputRef = useRef<HTMLInputElement>(null);
useEffect(() => {
  inputRef.current?.focus();
}, []);
```

---

## Form Handling

### React Hook Form + Zod

```typescript
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

type FormData = z.infer<typeof schema>;

export function LoginForm() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    await api.login(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <input {...register('email')} />
      {errors.email && <span>{errors.email.message}</span>}
      
      <input type="password" {...register('password')} />
      {errors.password && <span>{errors.password.message}</span>}
      
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Loading...' : 'Login'}
      </button>
    </form>
  );
}
```

---

## Real-time Features

### Pusher Integration

```typescript
'use client';

import Pusher from 'pusher-js';
import { useEffect } from 'react';

export function ActivityFeed() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
    });

    const channel = pusher.subscribe('activities');
    
    channel.bind('new-activity', (data: Activity) => {
      queryClient.setQueryData(['activities'], (old: any) => ({
        ...old,
        pages: [
          { data: [data, ...old.pages[0].data] },
          ...old.pages,
        ],
      }));
    });

    return () => {
      channel.unbind_all();
      channel.unsubscribe();
    };
  }, [queryClient]);

  // ... rest of component
}
```

---

## Authentication Flow

### Auth Context

```typescript
'use client';

import { createContext, useContext, useEffect, useState } from 'react';

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check for existing session
    api.getMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const { user, token } = await api.login({ email, password });
    localStorage.setItem('token', token);
    setUser(user);
  };

  const logout = async () => {
    await api.logout();
    localStorage.removeItem('token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
```

### Protected Routes

```typescript
// middleware.ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const token = request.cookies.get('token');
  const isAuthPage = request.nextUrl.pathname.startsWith('/login');
  const isProtectedPage = request.nextUrl.pathname.startsWith('/dashboard');

  if (isProtectedPage && !token) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (isAuthPage && token) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/login', '/signup'],
};
```

---

## Testing Strategy

### Component Tests (Vitest + Testing Library)

```typescript
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from './Button';

describe('Button', () => {
  it('renders children', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });

  it('calls onClick when clicked', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Click me</Button>);
    fireEvent.click(screen.getByText('Click me'));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('shows loading state', () => {
    render(<Button loading>Click me</Button>);
    expect(screen.getByRole('button')).toBeDisabled();
  });
});
```

### E2E Tests (Playwright)

```typescript
import { test, expect } from '@playwright/test';

test('user can login', async ({ page }) => {
  await page.goto('/login');
  
  await page.fill('input[name="email"]', 'test@example.com');
  await page.fill('input[name="password"]', 'password123');
  await page.click('button[type="submit"]');
  
  await expect(page).toHaveURL('/dashboard');
  await expect(page.locator('h1')).toContainText('Dashboard');
});

test('user can create project', async ({ page }) => {
  // Login first
  await page.goto('/login');
  // ... login steps
  
  await page.goto('/projects/new');
  await page.fill('input[name="name"]', 'My Project');
  await page.fill('textarea[name="description"]', 'Description');
  await page.click('button[type="submit"]');
  
  await expect(page).toHaveURL(/\/projects\/\w+/);
});
```

---

## Styling Guidelines

### Tailwind CSS

```typescript
// Use utility classes
<div className="flex items-center gap-4 p-6 bg-white rounded-lg shadow-md">
  <Avatar />
  <div className="flex-1">
    <h3 className="text-lg font-semibold">John Doe</h3>
    <p className="text-sm text-gray-600">Software Engineer</p>
  </div>
</div>

// Custom utilities (tailwind.config.js)
module.exports = {
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f9ff',
          // ... rest of scale
          900: '#0c4a6e',
        },
      },
      spacing: {
        '128': '32rem',
      },
    },
  },
};

// Use cn() for conditional classes
import { cn } from '@/lib/utils';

<button
  className={cn(
    'px-4 py-2 rounded',
    variant === 'primary' && 'bg-blue-500 text-white',
    variant === 'secondary' && 'bg-gray-200 text-gray-900',
    disabled && 'opacity-50 cursor-not-allowed'
  )}
>
  Click me
</button>
```

### Dark Mode

```typescript
// tailwind.config.js
module.exports = {
  darkMode: 'class',
  // ...
};

// Toggle dark mode
'use client';

export function ThemeToggle() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
  }, [theme]);

  return (
    <button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
      {theme === 'light' ? <Moon /> : <Sun />}
    </button>
  );
}

// Use dark mode classes
<div className="bg-white dark:bg-gray-900 text-gray-900 dark:text-white">
  Content
</div>
```

---

## SEO Optimization

### Metadata

```typescript
// app/layout.tsx
export const metadata: Metadata = {
  title: {
    default: 'UFC Platform',
    template: '%s | UFC Platform',
  },
  description: 'Developer community and hiring platform',
  keywords: ['developers', 'hiring', 'github', 'leetcode'],
  authors: [{ name: 'UFC Team' }],
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://ufc.example.com',
    siteName: 'UFC Platform',
  },
  twitter: {
    card: 'summary_large_image',
    site: '@ufc',
  },
};

// app/projects/[id]/page.tsx
export async function generateMetadata({ params }): Promise<Metadata> {
  const project = await getProject(params.id);
  
  return {
    title: project.name,
    description: project.description,
    openGraph: {
      images: [project.thumbnail],
    },
  };
}
```

### Structured Data

```typescript
export default function ProjectPage({ project }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: project.name,
    description: project.description,
    codeRepository: project.repoUrl,
    programmingLanguage: project.language,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* ... rest of page */}
    </>
  );
}
```

---

## Error Handling

### Error Boundaries

```typescript
'use client';

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 text-center">
          <h2>Something went wrong</h2>
          <button onClick={() => this.setState({ hasError: false })}>
            Try again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
```

### Error Pages

```typescript
// app/error.tsx
'use client';

export default function Error({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div>
      <h2>Something went wrong!</h2>
      <button onClick={reset}>Try again</button>
    </div>
  );
}

// app/not-found.tsx
export default function NotFound() {
  return (
    <div>
      <h2>404 - Page Not Found</h2>
      <Link href="/">Go home</Link>
    </div>
  );
}
```

---

## Milestones & Timeline

### Week 1-2: Setup & Design System
- [ ] Next.js project setup
- [ ] Tailwind configuration
- [ ] Design system components (packages/ui)
- [ ] Storybook setup
- [ ] Authentication UI

### Week 3-4: Public Pages
- [ ] Landing page
- [ ] Projects list/detail
- [ ] Events list/detail
- [ ] Leaderboard
- [ ] Community feed

### Week 5-6: Dashboard
- [ ] Dashboard overview
- [ ] Profile page
- [ ] Settings page
- [ ] Portfolio builder
- [ ] Notifications

### Week 7-8: Advanced Features
- [ ] Real-time updates
- [ ] Infinite scroll
- [ ] Search UI
- [ ] Filters
- [ ] Modals & overlays

### Week 9-10: Polish
- [ ] Performance optimization
- [ ] SEO optimization
- [ ] Accessibility audit
- [ ] E2E tests
- [ ] Documentation

---

## Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [React Documentation](https://react.dev)
- [TanStack Query](https://tanstack.com/query)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [Radix UI](https://www.radix-ui.com)
