# Component Usage & Customization Guide

Complete guide for using and customizing Opsilia UI components.

## Auth Page Components

### Login Form Example

```tsx
import { Form, FormField, Input, Button, Separator, toast } from "@repo/ui";

export function LoginForm() {
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Handle login
    toast({
      variant: "success",
      title: "Welcome back!",
      description: "You've successfully logged in.",
    });
  };

  return (
    <Form onSubmit={handleSubmit}>
      <FormField label="Email" required>
        <Input
          type="email"
          placeholder="john@example.com"
          leftIcon={<MailIcon />}
        />
      </FormField>

      <FormField label="Password" required>
        <Input type="password" placeholder="••••••••" leftIcon={<LockIcon />} />
      </FormField>

      <Button type="submit" className="w-full">
        Sign In
      </Button>

      <Separator />

      <Button variant="outline" className="w-full">
        <GitHubIcon />
        Continue with GitHub
      </Button>
    </Form>
  );
}
```

### Signup Form Example

```tsx
import { Form, FormField, Input, Select, Button } from "@repo/ui";

export function SignupForm() {
  return (
    <Form>
      <FormField label="Full Name" required>
        <Input placeholder="John Doe" />
      </FormField>

      <FormField label="Company Name" required>
        <Input placeholder="Acme Inc." />
      </FormField>

      <FormField label="Business Email" required>
        <Input type="email" placeholder="john@acme.com" />
      </FormField>

      <FormField label="Hiring Preferences" required>
        <Select>
          <SelectTrigger>
            <SelectValue placeholder="Select preference" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="full-time">Full-time</SelectItem>
            <SelectItem value="contract">Contract</SelectItem>
            <SelectItem value="both">Both</SelectItem>
          </SelectContent>
        </Select>
      </FormField>

      <Button type="submit" className="w-full">
        Create Account
      </Button>
    </Form>
  );
}
```

### Role Selection Cards

```tsx
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@repo/ui";

export function RoleSelector() {
  return (
    <div className="grid grid-cols-2 gap-4">
      <Card className="cursor-pointer hover:border-primary-500 transition-colors">
        <CardHeader>
          <CardTitle>Join as Developer</CardTitle>
          <CardDescription>
            Showcase your projects and get discovered
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" className="w-full">
            <GitHubIcon />
            Sign up with GitHub
          </Button>
        </CardContent>
      </Card>

      <Card className="cursor-pointer hover:border-primary-500 transition-colors">
        <CardHeader>
          <CardTitle>Join as Recruiter</CardTitle>
          <CardDescription>Find and hire top developers</CardDescription>
        </CardHeader>
        <CardContent>{/* Form fields here */}</CardContent>
      </Card>
    </div>
  );
}
```

## Common Patterns

### Loading States

```tsx
<Button loading={isSubmitting}>
  {isSubmitting ? "Signing in..." : "Sign In"}
</Button>

<Skeleton className="w-full h-[20px]" />

<Progress value={progress} />
```

### Error Handling

```tsx
<FormField label="Email" required error={errors.email?.message}>
  <Input type="email" />
</FormField>
```

### Form Controls

```tsx
<div className="flex items-center space-x-2">
  <Checkbox id="terms" />
  <Label htmlFor="terms">Accept terms</Label>
</div>

<RadioGroup defaultValue="option-one">
  <div className="flex items-center space-x-2">
    <RadioGroupItem value="option-one" id="r1" />
    <Label htmlFor="r1">Option One</Label>
  </div>
</RadioGroup>

<div className="flex items-center space-x-2">
  <Switch id="notifications" />
  <Label htmlFor="notifications">Enable notifications</Label>
</div>
```

### Dialogs and Modals

```tsx
<Dialog>
  <DialogTrigger asChild>
    <Button>Open Dialog</Button>
  </DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Confirm Action</DialogTitle>
      <DialogDescription>Are you sure you want to proceed?</DialogDescription>
    </DialogHeader>
    <DialogFooter>
      <Button variant="outline">Cancel</Button>
      <Button>Confirm</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
```

### Tooltips and Popovers

```tsx
<TooltipProvider>
  <Tooltip>
    <TooltipTrigger asChild>
      <Button variant="ghost" size="icon">
        <InfoIcon />
      </Button>
    </TooltipTrigger>
    <TooltipContent>
      <p>Additional information</p>
    </TooltipContent>
  </Tooltip>
</TooltipProvider>

<Popover>
  <PopoverTrigger asChild>
    <Button variant="outline">Settings</Button>
  </PopoverTrigger>
  <PopoverContent>
    <div className="grid gap-4">
      <h4 className="font-medium">Settings</h4>
      {/* Settings content */}
    </div>
  </PopoverContent>
</Popover>
```

### Navigation Components

```tsx
<Tabs defaultValue="account">
  <TabsList>
    <TabsTrigger value="account">Account</TabsTrigger>
    <TabsTrigger value="password">Password</TabsTrigger>
  </TabsList>
  <TabsContent value="account">
    Account settings
  </TabsContent>
  <TabsContent value="password">
    Password settings
  </TabsContent>
</Tabs>

<Breadcrumb>
  <BreadcrumbList>
    <BreadcrumbItem>
      <BreadcrumbLink href="/">Home</BreadcrumbLink>
    </BreadcrumbItem>
    <BreadcrumbSeparator />
    <BreadcrumbItem>
      <BreadcrumbLink href="/docs">Docs</BreadcrumbLink>
    </BreadcrumbItem>
    <BreadcrumbSeparator />
    <BreadcrumbItem>
      <BreadcrumbPage>Components</BreadcrumbPage>
    </BreadcrumbItem>
  </BreadcrumbList>
</Breadcrumb>

<DropdownMenu>
  <DropdownMenuTrigger asChild>
    <Button variant="outline">Menu</Button>
  </DropdownMenuTrigger>
  <DropdownMenuContent>
    <DropdownMenuLabel>My Account</DropdownMenuLabel>
    <DropdownMenuSeparator />
    <DropdownMenuItem>Profile</DropdownMenuItem>
    <DropdownMenuItem>Settings</DropdownMenuItem>
    <DropdownMenuItem>Logout</DropdownMenuItem>
  </DropdownMenuContent>
</DropdownMenu>
```

### Display Components

```tsx
<Avatar>
  <AvatarImage src="/avatar.jpg" alt="User" />
  <AvatarFallback>JD</AvatarFallback>
</Avatar>

<Badge variant="default">New</Badge>
<Badge variant="secondary">Updated</Badge>
<Badge variant="destructive">Error</Badge>

<Progress value={60} className="w-full" />

<Skeleton className="w-[200px] h-[20px]" />
```

### Toast Notifications

```tsx
// Success
toast({
  variant: "success",
  title: "Account created!",
  description: "Check your email to verify your account.",
});

// Error
toast({
  variant: "error",
  title: "Login failed",
  description: "Invalid email or password.",
});

// Warning
toast({
  variant: "warning",
  title: "Session expiring",
  description: "Please save your work.",
});
```

### Icon Buttons

```tsx
<Button size="icon" variant="ghost">
  <XIcon />
</Button>
```

### Button with Icons

```tsx
<Button
  leftIcon={<GitHubIcon />}
  variant="outline"
>
  Continue with GitHub
</Button>

<Button
  rightIcon={<ArrowRightIcon />}
  variant="primary"
>
  Next Step
</Button>
```

### Input with Icons

```tsx
<Input
  type="email"
  placeholder="Search..."
  leftIcon={<SearchIcon />}
  rightIcon={<XIcon />}
/>
```

### Disabled States

```tsx
<Button disabled>
  Disabled Button
</Button>

<Input disabled placeholder="Disabled input" />
```

### Card Layouts

```tsx
// Simple card
<Card>
  <CardContent className="p-6">
    Content
  </CardContent>
</Card>

// Full card
<Card>
  <CardHeader>
    <CardTitle>Title</CardTitle>
    <CardDescription>Description</CardDescription>
  </CardHeader>
  <CardContent>
    Content
  </CardContent>
  <CardFooter>
    <Button>Action</Button>
  </CardFooter>
</Card>
```

### Form Validation

```tsx
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

const schema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(8, "Must be at least 8 characters"),
});

type FormData = z.infer<typeof schema>;

export function MyForm() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  return (
    <Form onSubmit={handleSubmit(onSubmit)}>
      <FormField label="Email" required error={errors.email?.message}>
        <Input {...register("email")} type="email" />
      </FormField>

      <FormField label="Password" required error={errors.password?.message}>
        <Input {...register("password")} type="password" />
      </FormField>

      <Button type="submit" loading={isSubmitting}>
        Submit
      </Button>
    </Form>
  );
}
```

## Styling Tips

### Custom Colors

```tsx
<Button className="bg-accent-500 hover:bg-accent-600">Yellow Button</Button>
```

### Responsive Design

```tsx
<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
  <Card>...</Card>
  <Card>...</Card>
</div>
```

### Dark Mode (Default)

All components are dark mode by default. To test light mode:

```tsx
<div className="light">{/* Components will use light theme */}</div>
```

### Spacing

```tsx
<div className="space-y-4">
  <Input />
  <Input />
  <Button />
</div>
```

### Full Width

```tsx
<Button className="w-full">Full Width Button</Button>
```

## Accessibility

### Keyboard Navigation

All components support keyboard navigation:

- Tab to focus
- Enter/Space to activate buttons
- Arrow keys for selects
- Escape to close modals/dropdowns

### Screen Readers

Components include proper ARIA labels:

```tsx
<Button aria-label="Close modal">
  <XIcon />
</Button>

<Input aria-describedby="email-error" />
<span id="email-error">Invalid email</span>
```

### Focus Management

```tsx
const inputRef = useRef<HTMLInputElement>(null);

useEffect(() => {
  inputRef.current?.focus();
}, []);

<Input ref={inputRef} />;
```

## Performance Tips

### Lazy Loading

```tsx
const HeavyComponent = lazy(() => import("./HeavyComponent"));

<Suspense fallback={<Spinner />}>
  <HeavyComponent />
</Suspense>;
```

### Memoization

```tsx
const MemoizedCard = memo(Card);
```

### Debounced Input

```tsx
import { useDebouncedCallback } from "use-debounce";

const handleSearch = useDebouncedCallback((value) => {
  // Search logic
}, 300);

<Input onChange={(e) => handleSearch(e.target.value)} />;
```

---

### User Profile Card

```tsx
<Card>
  <CardHeader>
    <div className="flex items-center gap-4">
      <Avatar>
        <AvatarImage src="/avatar.jpg" />
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>
      <div>
        <CardTitle>John Doe</CardTitle>
        <CardDescription>@johndoe</CardDescription>
      </div>
    </div>
  </CardHeader>
  <CardContent>
    <div className="flex gap-2">
      <Badge>Developer</Badge>
      <Badge variant="secondary">React</Badge>
    </div>
  </CardContent>
</Card>
```

### Settings Panel with Tabs

```tsx
<Tabs defaultValue="general">
  <TabsList className="grid w-full grid-cols-3">
    <TabsTrigger value="general">General</TabsTrigger>
    <TabsTrigger value="security">Security</TabsTrigger>
    <TabsTrigger value="notifications">Notifications</TabsTrigger>
  </TabsList>
  <TabsContent value="general">
    <Card>
      <CardContent className="space-y-4 pt-4">
        <div className="flex items-center justify-between">
          <Label>Dark Mode</Label>
          <Switch />
        </div>
        <div className="flex items-center justify-between">
          <Label>Compact View</Label>
          <Switch />
        </div>
      </CardContent>
    </Card>
  </TabsContent>
</Tabs>
```

### Loading States

```tsx
<Card>
  <CardHeader>
    <Skeleton className="h-4 w-[250px]" />
    <Skeleton className="h-4 w-[200px]" />
  </CardHeader>
  <CardContent>
    <Skeleton className="h-[125px] w-full" />
  </CardContent>
</Card>

<div className="space-y-2">
  <Label>Upload Progress</Label>
  <Progress value={uploadProgress} />
  <p className="text-sm text-muted-foreground">{uploadProgress}%</p>
</div>
```

## Advanced Customization

### GitHub-Style Button

```tsx
<Button
  variant="outline"
  className="border-primary-500 text-primary-500 hover:bg-primary-500 hover:text-black"
  leftIcon={<GitHubIcon />}
>
  Sign in with GitHub
</Button>
```

### Gradient Button

```tsx
<Button className="bg-gradient-to-r from-primary-500 to-accent-500 hover:from-primary-600 hover:to-accent-600 text-black font-bold">
  Get Started
</Button>
```

### Neon Glow Button

```tsx
<Button variant="primary" className="shadow-glow hover:shadow-glow-lg">
  Submit
</Button>
```

### Project Card with Hover Effect

```tsx
<Card className="hover:shadow-xl hover:border-primary-500 transition-all cursor-pointer">
  <CardHeader>
    <CardTitle className="text-primary-500">Project Name</CardTitle>
    <CardDescription>React • TypeScript</CardDescription>
  </CardHeader>
  <CardContent>
    <p className="text-sm text-muted-foreground">
      A full-featured application...
    </p>
  </CardContent>
  <CardFooter className="justify-between">
    <div className="flex gap-2">
      <span className="px-2 py-1 text-xs rounded-full bg-primary-500/10 text-primary-500">
        React
      </span>
    </div>
    <Button variant="ghost" size="sm">
      View
    </Button>
  </CardFooter>
</Card>
```

### Gradient Card

```tsx
<Card className="bg-gradient-to-br from-primary-500/10 via-transparent to-accent-500/10 border-primary-500/20">
  <CardContent className="p-6">
    <h3 className="text-xl font-bold mb-2">Featured</h3>
    <p>Special content here</p>
  </CardContent>
</Card>
```

### Stats Card

```tsx
<Card className="bg-secondary border-none">
  <CardContent className="p-6">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm text-muted-foreground">Total Projects</p>
        <p className="text-3xl font-bold text-primary-500">42</p>
      </div>
      <div className="w-12 h-12 rounded-full bg-primary-500/10 flex items-center justify-center">
        <FolderIcon className="text-primary-500" />
      </div>
    </div>
  </CardContent>
</Card>
```

### Search Input

```tsx
<Input
  type="search"
  placeholder="Search projects..."
  className="bg-secondary border-border focus:border-primary-500"
  leftIcon={<SearchIcon />}
/>
```

### Glowing Input on Focus

```tsx
<Input
  placeholder="Email"
  className="focus:shadow-glow focus:border-primary-500"
/>
```

### Custom Styled Toast

```tsx
toast({
  title: "New Feature!",
  description: "Check out our latest update.",
  className:
    "bg-gradient-to-r from-primary-500/20 to-accent-500/20 border-primary-500",
});
```

### Gradient Separator

```tsx
<Separator className="bg-gradient-to-r from-transparent via-primary-500 to-transparent h-px" />
```

### Colored Spinners

```tsx
<div className="flex gap-4">
  <Spinner className="text-primary-500" />
  <Spinner className="text-accent-500" />
  <Spinner className="text-error-500" />
</div>
```

## Complex Layouts

### Auth Page Layout

```tsx
<div className="min-h-screen grid md:grid-cols-2">
  {/* Left side - Dark with gradient */}
  <div className="bg-gradient-to-br from-background via-background-secondary to-background p-12 flex flex-col justify-center">
    <h1 className="text-4xl font-bold mb-4">
      Welcome to <span className="text-primary-500">Opsilia</span>
    </h1>
    <p className="text-muted-foreground">
      Connect with developers and build amazing things.
    </p>
  </div>

  {/* Right side - Form */}
  <div className="bg-background-secondary p-12 flex items-center justify-center">
    <Card className="w-full max-w-md border-none shadow-xl">
      <CardHeader>
        <CardTitle>Sign In</CardTitle>
        <CardDescription>Enter your credentials to continue</CardDescription>
      </CardHeader>
      <CardContent>{/* Form here */}</CardContent>
    </Card>
  </div>
</div>
```

### Dashboard Card Grid

```tsx
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
  <Card className="hover:shadow-xl transition-shadow">
    <CardHeader className="flex flex-row items-center justify-between pb-2">
      <CardTitle className="text-sm font-medium">Total Projects</CardTitle>
      <FolderIcon className="text-primary-500" />
    </CardHeader>
    <CardContent>
      <div className="text-3xl font-bold text-primary-500">42</div>
      <p className="text-xs text-muted-foreground mt-1">+12% from last month</p>
    </CardContent>
  </Card>

  {/* More cards... */}
</div>
```

### Notification List

```tsx
<div className="space-y-2">
  {notifications.map((notif) => (
    <Card
      key={notif.id}
      className="hover:bg-secondary/50 transition-colors cursor-pointer"
    >
      <CardContent className="p-4 flex items-start gap-3">
        <div className="w-2 h-2 rounded-full bg-primary-500 mt-2" />
        <div className="flex-1">
          <p className="font-medium">{notif.title}</p>
          <p className="text-sm text-muted-foreground">{notif.message}</p>
          <p className="text-xs text-muted-foreground mt-1">{notif.time}</p>
        </div>
      </CardContent>
    </Card>
  ))}
</div>
```

## Customization Tips

1. **Use `cn()` utility** to conditionally apply classes
2. **Combine variants** with custom classes for unique styles
3. **Use Tailwind's opacity utilities** for subtle effects (e.g., `bg-primary-500/10`)
4. **Add transitions** for smooth interactions (`transition-all`, `transition-colors`)
5. **Use hover states** to provide feedback (`hover:shadow-xl`, `hover:border-primary-500`)
6. **Leverage gradients** for modern looks (`bg-gradient-to-r from-primary-500 to-accent-500`)
7. **Add glow effects** for emphasis (`shadow-glow`, `shadow-glow-lg`)
8. **Use responsive classes** for mobile-first design (`md:grid-cols-2`, `lg:p-8`)
