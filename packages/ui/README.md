# @repo/ui

Opsilia Design System - Reusable UI components built with React, Tailwind CSS, and Radix UI.

## Features

- **GitHub-inspired dark theme** with neon green accents
- **Accessible** - Built on Radix UI primitives (WCAG 2.1 AA)
- **Responsive** - Mobile-first design
- **Storybook** - Interactive component documentation
- **TypeScript** - Fully typed components
- **Tailwind CSS** - Utility-first styling
- **Fast animations** - Optimized transitions

## Installation

This package is already installed in the monorepo. To use it in your app:

```bash
pnpm add @repo/ui
```

## Usage

### Import Styles

In your app's root layout or entry point:

```tsx
import "@repo/ui/styles/globals.css";
```

### Import Components

```tsx
import { Button, Input, Card, toast } from "@repo/ui";

function MyComponent() {
  return (
    <Card>
      <Input placeholder="Enter text" />
      <Button onClick={() => toast({ title: "Success!" })}>Submit</Button>
    </Card>
  );
}
```

## Development

### Start Storybook

```bash
pnpm dev
# or
pnpm storybook
```

This will start Storybook on http://localhost:6006

### Build

```bash
pnpm build
```

### Type Check

```bash
pnpm check-types
```

### Lint

```bash
pnpm lint
```

## Components

### Core Components

- **Button** - Multiple variants, sizes, loading states
- **Input** - Text inputs with icons and validation
- **Textarea** - Multi-line text input
- **Select** - Dropdown with keyboard navigation
- **Checkbox** - Checkbox with checked states
- **Radio Group** - Radio button groups
- **Switch** - Toggle switch
- **Label** - Form labels with required indicator
- **Form & FormField** - Form wrapper with validation
- **Card** - Container with header, content, footer
- **Dialog** - Modal dialogs with overlay
- **Avatar** - User avatars with fallback
- **Badge** - Status badges with variants
- **Tooltip** - Hover tooltips
- **Popover** - Floating content
- **Tabs** - Tabbed interfaces
- **Dropdown Menu** - Context menus
- **Breadcrumbs** - Navigation trail
- **Progress** - Progress bar
- **Skeleton** - Loading placeholders
- **Toast** - Notifications with variants
- **Spinner** - Loading indicator
- **Separator** - Dividers

### Utilities

- **cn()** - Class name merger with Tailwind precedence

## Tailwind Configuration

Your app's `tailwind.config.ts` should extend the UI package config:

```ts
import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}", "../../packages/ui/src/**/*.{ts,tsx}"],
  presets: [require("@repo/ui/tailwind.config")],
};

export default config;
```

## Color Palette

### Primary (Green)

- `primary-500`: #00e68a - Main brand color
- Includes glow effects on hover
- Text: Metal black

### Accent (Soft Yellow)

- `accent-500`: #ffe532 - Secondary accent
- Text: Metal black

### Violet (Secondary)

- `violet-500`: #8b5cf6 - Tertiary brand color
- Text: White

### Metal (Black & Grays)

- `metal-900`: #0a0c0e - Metal black
- `metal-800` to `metal-50` - Gray scale

### Semantic Colors

- `success-500`: #00e68a (Green)
- `error-500`: #ef4444 (Red)
- `warning-500`: #ffe532 (Soft Yellow)
- `info-500`: #8b5cf6 (Violet)

### Dark Theme (Default)

- `background`: #0a0c0e (Metal black)
- `background-secondary`: #212529
- `border`: #495057

## Examples

### Button Variants

```tsx
<Button variant="primary">Primary</Button>
<Button variant="secondary">Secondary</Button>
<Button variant="ghost">Ghost</Button>
<Button variant="danger">Danger</Button>
<Button variant="outline">Outline</Button>
<Button variant="link">Link</Button>
```

### Form with Validation

```tsx
<Form onSubmit={handleSubmit}>
  <FormField
    label="Email"
    required
    error={errors.email}
    helperText="We'll never share your email"
  >
    <Input type="email" placeholder="john@example.com" />
  </FormField>

  <Button type="submit" loading={isSubmitting}>
    Submit
  </Button>
</Form>
```

### Toast Notifications

```tsx
import { toast } from "@repo/ui";

// Success
toast({
  variant: "success",
  title: "Success!",
  description: "Your changes have been saved.",
});

// Error
toast({
  variant: "error",
  title: "Error",
  description: "Something went wrong.",
});
```

### Card Layout

```tsx
<Card>
  <CardHeader>
    <CardTitle>Project Name</CardTitle>
    <CardDescription>Description</CardDescription>
  </CardHeader>
  <CardContent>
    <p>Content here</p>
  </CardContent>
  <CardFooter>
    <Button>Action</Button>
  </CardFooter>
</Card>
```

## Documentation

- [Quick Start Guide](./QUICK_START.md) - Get started in 5 minutes
- [Design System Guide](./DESIGN_SYSTEM.md) - Complete design tokens and architecture
- [Component Usage Guide](./COMPONENT_USAGE.md) - Usage examples and customization patterns
- [Storybook](http://localhost:6006) - Interactive component explorer (run `pnpm dev`)

## Tech Stack

- **React 19** - UI library
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Radix UI** - Accessible primitives
- **class-variance-authority** - Variant management
- **Storybook** - Component documentation

## Contributing

1. Create a new component in `src/`
2. Add Storybook stories in `src/*.stories.tsx`
3. Export from `src/index.ts`
4. Update `DESIGN_SYSTEM.md`
5. Test in Storybook
6. Build and verify types

## License

MIT
