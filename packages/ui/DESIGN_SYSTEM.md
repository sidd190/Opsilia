# Opsilia Design System

## Color Palette

### Primary (Green)

- `primary-500`: #00e68a - Main brand color
- Used for: Primary buttons, links, active states, success indicators
- Includes glow effects on hover for emphasis
- Text color: Metal black for contrast

### Accent (Soft Yellow)

- `accent-500`: #ffe532 - Secondary accent color
- Used for: Highlights, warnings, special callouts
- Text color: Metal black for contrast

### Violet (Secondary)

- `violet-500`: #8b5cf6 - Tertiary brand color
- Used for: Info states, alternative actions, badges
- Text color: White for contrast

### Metal (Black & Grays)

- `metal-900`: #0a0c0e - Metal black (main background in dark mode)
- `metal-800`: #212529 - Dark metal
- `metal-700`: #343a40 - Medium dark
- `metal-600`: #495057 - Medium
- `metal-500`: #6c757d - Medium light
- `metal-50`: #f8f9fa - Light (backgrounds in light mode)
- Used for: Backgrounds, borders, text

### White

- Used for: Text on dark backgrounds, light mode backgrounds
- `#ffffff` or `#f8f9fa` for slight tint

### Semantic Colors

- **Success**: Green (#00e68a) - Uses primary
- **Error**: Red (#ef4444)
- **Warning**: Soft Yellow (#ffe532) - Uses accent
- **Info**: Violet (#8b5cf6) - Uses violet

## Typography

### Font Sizes

- `xs`: 12px - Small labels, captions
- `sm`: 14px - Body text, form inputs
- `base`: 16px - Default body text
- `lg`: 18px - Subheadings
- `xl`: 20px - Section headings
- `2xl`: 24px - Page headings
- `3xl`: 30px - Hero text
- `4xl`: 36px - Large hero text

### Font Weights

- `normal`: 400 - Body text
- `medium`: 500 - Emphasis
- `semibold`: 600 - Headings
- `bold`: 700 - Strong emphasis

## Spacing

4px base scale: 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24

## Border Radius

- `sm`: 4px - Small elements
- `md`: 8px - Default (buttons, inputs)
- `lg`: 12px - Cards
- `xl`: 16px - Large containers

## Shadows

- `sm`: Subtle elevation
- `md`: Default cards
- `lg`: Modals, dropdowns
- `glow`: Neon green glow effect for primary elements

## Animation Speeds

- **Fast**: 150ms - Fades, micro-interactions
- **Medium**: 300ms - Scales, slides (default)
- **Slow**: 500ms+ - Page transitions

## Customization Philosophy

The design system is built to be **highly customizable**:

1. **Tailwind Classes** - Override any component with className prop
2. **CSS Variables** - Customize colors globally via CSS variables
3. **Variant Props** - Multiple built-in variants for each component
4. **Composition** - Build complex UIs by composing simple components
5. **Unstyled Base** - All components accept standard HTML props

### Example Customizations

```tsx
// Custom button with your own colors
<Button className="bg-purple-500 hover:bg-purple-600">Custom Purple</Button>;

// Custom toast with icon
toast({
  variant: "success",
  title: "Custom Toast",
  className: "border-2 border-primary-500",
});

// Custom card with gradient
<Card className="bg-gradient-to-br from-primary-500/10 to-accent-500/10">
  Gradient Card
</Card>;
```

## Components

### Button

**Variants:**

- `primary` - Main actions (green with glow, metal black text)
- `accent` - Alternative primary (soft yellow, metal black text)
- `violet` - Tertiary actions (violet, white text)
- `secondary` - Secondary actions (metal gray)
- `ghost` - Minimal style
- `danger` - Destructive actions (red)
- `outline` - Bordered transparent
- `link` - Text link style

**Sizes:** `sm`, `md`, `lg`, `icon`

**Features:**

- Loading state with spinner
- Left/right icon support
- Disabled state
- Focus ring for accessibility

**Usage:**

```tsx
<Button variant="primary" size="md" loading={false}>
  Click me
</Button>
```

### Input

**Features:**

- Error state styling
- Left/right icon support
- All HTML input types
- Focus ring
- Disabled state

**Usage:**

```tsx
<Input
  type="email"
  placeholder="Enter email"
  error={!!errors.email}
  leftIcon={<MailIcon />}
/>
```

### Form & FormField

**Features:**

- Label with required indicator
- Error message display
- Helper text
- Auto-generated IDs for accessibility
- Animated error appearance

**Usage:**

```tsx
<Form onSubmit={handleSubmit}>
  <FormField
    label="Email"
    required
    error={errors.email}
    helperText="We'll never share your email"
  >
    <Input type="email" />
  </FormField>
</Form>
```

### Select

**Features:**

- Radix UI based (accessible)
- Keyboard navigation
- Custom styling
- Animated dropdown
- Checkmark for selected items

**Usage:**

```tsx
<Select>
  <SelectTrigger>
    <SelectValue placeholder="Select option" />
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="1">Option 1</SelectItem>
    <SelectItem value="2">Option 2</SelectItem>
  </SelectContent>
</Select>
```

### Toast

**Variants:** `default`, `success`, `error`, `warning`, `info`

**Features:**

- Auto-dismiss (5s default)
- Swipe to dismiss
- Action button support
- Stacking (max 5)
- Animated entrance/exit
- Automatic icons based on variant
- Vibrant colors with transparency

**Colors:**

- Success: Neon green with 10% opacity background
- Error: Red with 10% opacity background
- Warning: Yellow with 10% opacity background
- Info: Blue with 10% opacity background

**Usage:**

```tsx
import { toast } from "@repo/ui";

// Success (green)
toast({
  variant: "success",
  title: "Success!",
  description: "Your changes have been saved.",
});

// Error (red)
toast({
  variant: "error",
  title: "Error",
  description: "Something went wrong.",
});

// Warning (yellow)
toast({
  variant: "warning",
  title: "Warning",
  description: "Please review your changes.",
});

// Custom styling
toast({
  variant: "success",
  title: "Custom",
  className: "border-2 border-primary-500",
});
```

### Card

**Components:**

- `Card` - Container
- `CardHeader` - Top section
- `CardTitle` - Heading
- `CardDescription` - Subtitle
- `CardContent` - Main content
- `CardFooter` - Bottom section

**Usage:**

```tsx
<Card>
  <CardHeader>
    <CardTitle>Title</CardTitle>
    <CardDescription>Description</CardDescription>
  </CardHeader>
  <CardContent>Content here</CardContent>
  <CardFooter>Footer actions</CardFooter>
</Card>
```

### Spinner

**Sizes:** `sm`, `md`, `lg`, `xl`

**Usage:**

```tsx
<Spinner size="md" />
```

### Textarea

**Features:**

- Error state
- Resizable (vertical)
- Min height: 80px
- All standard textarea props

### Separator

**Orientations:** `horizontal`, `vertical`

**Usage:**

```tsx
<Separator orientation="horizontal" />
```

## Utilities

### cn() - Class Name Merger

Combines Tailwind classes with proper precedence using `clsx` and `tailwind-merge`.

**Usage:**

```tsx
import { cn } from "@repo/ui";

<div
  className={cn("base-class", condition && "conditional-class", className)}
/>;
```

## Dark Mode

Dark mode is enabled by default. The design system uses the `dark` class on the root element.

To toggle dark mode in your app:

```tsx
document.documentElement.classList.toggle("dark");
```

## Accessibility

All components follow WCAG 2.1 AA standards:

- Keyboard navigation support
- Focus indicators
- ARIA labels and roles
- Screen reader support
- Proper semantic HTML
- Color contrast ratios

## Usage in Apps

### Installation

The package is already installed in your monorepo as `@repo/ui`.

### Import Styles

In your app's root layout/entry point:

```tsx
import "@repo/ui/styles/globals.css";
```

### Import Components

```tsx
import { Button, Input, Card, toast } from "@repo/ui";
```

### Tailwind Configuration

Your app's `tailwind.config.ts` should extend the UI package config:

```ts
import uiConfig from "@repo/ui/tailwind.config";

export default {
  ...uiConfig,
  content: ["./src/**/*.{ts,tsx}", "../../packages/ui/src/**/*.{ts,tsx}"],
};
```

## Component Checklist

### Completed Components

- Button (all variants)
- Input (with icons, error states)
- Label (with required indicator)
- Form & FormField
- Select
- Textarea
- Card (all subcomponents)
- Toast & Toaster
- Spinner
- Separator
- Checkbox
- Radio Group
- Switch
- Dialog/Modal
- Avatar
- Badge
- Tooltip
- Popover
- Tabs
- Dropdown Menu
- Breadcrumbs
- Progress Bar
- Skeleton

## Design Tokens Reference

All tokens are defined in `tailwind.config.ts` and can be used directly in Tailwind classes:

```tsx
<div className="bg-primary-500 text-neutral-50 p-4 rounded-lg shadow-glow">
  Neon green card with glow effect
</div>
```

## Advanced Customization

### Override Component Styles

Every component accepts a `className` prop for custom styling:

```tsx
// Custom button
<Button className="bg-gradient-to-r from-primary-500 to-accent-500 hover:from-primary-600 hover:to-accent-600">
  Gradient Button
</Button>

// Custom input with glow
<Input className="focus:shadow-glow" />

// Custom card with border
<Card className="border-2 border-primary-500 hover:border-primary-400 transition-colors">
  Highlighted Card
</Card>
```

### Create Custom Variants

Use `cva` (class-variance-authority) to create your own variants:

```tsx
import { cva } from "class-variance-authority";
import { Button } from "@repo/ui";

const customButtonVariants = cva("", {
  variants: {
    glow: {
      true: "shadow-glow hover:shadow-glow-lg",
      false: "",
    },
  },
});

<Button className={customButtonVariants({ glow: true })}>
  Glowing Button
</Button>;
```

### Extend Color Palette

Add your own colors in your app's `tailwind.config.ts`:

```ts
export default {
  theme: {
    extend: {
      colors: {
        brand: {
          500: "#your-color",
        },
      },
    },
  },
};
```

### Custom Toast Styles

```tsx
toast({
  variant: "success",
  title: "Custom Toast",
  description: "With custom styling",
  className: "border-2 border-primary-500 bg-primary-500/20",
});
```

### Compose Components

Build complex UIs by composing simple components:

```tsx
<Card className="hover:shadow-xl transition-shadow">
  <CardHeader className="border-b border-border">
    <div className="flex items-center justify-between">
      <CardTitle className="text-primary-500">Project</CardTitle>
      <Button size="sm" variant="ghost">
        <MoreIcon />
      </Button>
    </div>
  </CardHeader>
  <CardContent className="pt-6">
    <p>Content with custom spacing</p>
  </CardContent>
  <CardFooter className="bg-secondary/50">
    <Button variant="primary" className="w-full">
      Action
    </Button>
  </CardFooter>
</Card>
```

### Animation Customization

Use Tailwind's animation utilities:

```tsx
<Button className="animate-pulse">
  Pulsing Button
</Button>

<Card className="hover:scale-105 transition-transform">
  Scaling Card
</Card>
```

### Responsive Customization

```tsx
<Button className="w-full md:w-auto">
  Responsive Width
</Button>

<Card className="p-4 md:p-6 lg:p-8">
  Responsive Padding
</Card>
```
