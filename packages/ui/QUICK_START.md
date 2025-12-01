# Quick Start Guide

Get started with Opsilia UI in 5 minutes.

## Installation

Already installed in the monorepo! Just import and use.

## Basic Usage

### 1. Import Styles (Once in your app)

```tsx
// app/layout.tsx or _app.tsx
import "@repo/ui/styles/globals.css";
```

### 2. Import Components

```tsx
import { Button, Input, Card, toast } from "@repo/ui";
```

### 3. Use Components

```tsx
function MyPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Hello World</CardTitle>
      </CardHeader>
      <CardContent>
        <Input placeholder="Enter text" />
        <Button onClick={() => toast({ title: "Clicked!" })}>Click Me</Button>
      </CardContent>
    </Card>
  );
}
```

## Common Patterns

### Form with Validation

```tsx
<Form onSubmit={handleSubmit}>
  <FormField label="Email" required error={errors.email}>
    <Input type="email" />
  </FormField>
  <Button type="submit" loading={isSubmitting}>
    Submit
  </Button>
</Form>
```

### Button Variants

```tsx
<Button variant="primary">Primary (Green)</Button>
<Button variant="accent">Accent (Soft Yellow)</Button>
<Button variant="violet">Violet</Button>
<Button variant="secondary">Secondary</Button>
<Button variant="outline">Outline</Button>
<Button variant="ghost">Ghost</Button>
<Button variant="danger">Danger</Button>
```

### Form Controls

```tsx
<Checkbox id="terms" />
<RadioGroup defaultValue="option-one">
  <RadioGroupItem value="option-one" id="r1" />
</RadioGroup>
<Switch id="notifications" />
```

### Dialogs and Overlays

```tsx
<Dialog>
  <DialogTrigger asChild>
    <Button>Open</Button>
  </DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Title</DialogTitle>
    </DialogHeader>
  </DialogContent>
</Dialog>

<Tooltip>
  <TooltipTrigger>Hover</TooltipTrigger>
  <TooltipContent>Tooltip text</TooltipContent>
</Tooltip>
```

### Navigation

```tsx
<Tabs defaultValue="tab1">
  <TabsList>
    <TabsTrigger value="tab1">Tab 1</TabsTrigger>
    <TabsTrigger value="tab2">Tab 2</TabsTrigger>
  </TabsList>
  <TabsContent value="tab1">Content 1</TabsContent>
</Tabs>

<Breadcrumb>
  <BreadcrumbList>
    <BreadcrumbItem>
      <BreadcrumbLink href="/">Home</BreadcrumbLink>
    </BreadcrumbItem>
  </BreadcrumbList>
</Breadcrumb>
```

### Display Components

```tsx
<Avatar>
  <AvatarImage src="/avatar.jpg" />
  <AvatarFallback>JD</AvatarFallback>
</Avatar>

<Badge variant="default">New</Badge>

<Progress value={60} />

<Skeleton className="w-[200px] h-[20px]" />
```

### Toast Notifications

```tsx
// Success (Green)
toast({
  variant: "success",
  title: "Success!",
  description: "Operation completed.",
});

// Error (Red)
toast({
  variant: "error",
  title: "Error",
  description: "Something went wrong.",
});

// Warning (Yellow)
toast({
  variant: "warning",
  title: "Warning",
  description: "Please review.",
});
```

### Loading States

```tsx
<Button loading={isLoading}>
  {isLoading ? "Loading..." : "Submit"}
</Button>

<Spinner size="lg" className="text-primary-500" />
```

## Customization

### Override Styles

```tsx
<Button className="bg-purple-500 hover:bg-purple-600">Custom Color</Button>
```

### Add Glow Effect

```tsx
<Button className="shadow-glow hover:shadow-glow-lg">Glowing Button</Button>
```

### Gradient Background

```tsx
<Card className="bg-gradient-to-br from-primary-500/10 to-accent-500/10">
  Gradient Card
</Card>
```

## Color Reference

- **Primary (Green)**: `primary-500` - #00e68a
- **Accent (Soft Yellow)**: `accent-500` - #ffe532
- **Violet (Secondary)**: `violet-500` - #8b5cf6
- **Metal Black**: `metal-900` - #0a0c0e
- **Error (Red)**: `error-500` - #ef4444
- **Success (Green)**: `success-500` - #00e68a
- **Warning (Yellow)**: `warning-500` - #ffe532
- **Info (Violet)**: `info-500` - #8b5cf6

## Storybook

View all components interactively:

```bash
cd packages/ui
pnpm dev
```

Open http://localhost:6006

## Next Steps

- [Design System Guide](./DESIGN_SYSTEM.md) - Complete design tokens and architecture
- [Component Usage Guide](./COMPONENT_USAGE.md) - Usage examples and customization patterns

## Need Help?

Check the Storybook for interactive examples and documentation!
