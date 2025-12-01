import type { Meta, StoryObj } from "@storybook/react";
import { Form, FormField } from "./form";
import { Input } from "./input";
import { Textarea } from "./textarea";
import { Button } from "./button";

const meta = {
  title: "Components/Form",
  component: FormField,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
} satisfies Meta<typeof FormField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const BasicField: Story = {
  render: () => (
    <div className="w-96">
      <FormField label="Email" required>
        <Input type="email" placeholder="Enter your email" />
      </FormField>
    </div>
  ),
} as any;

export const WithError: Story = {
  render: () => (
    <div className="w-96">
      <FormField label="Email" required error="This email is already taken">
        <Input type="email" placeholder="Enter your email" />
      </FormField>
    </div>
  ),
} as any;

export const WithHelperText: Story = {
  render: () => (
    <div className="w-96">
      <FormField
        label="Password"
        required
        helperText="Must be at least 8 characters"
      >
        <Input type="password" placeholder="Enter password" />
      </FormField>
    </div>
  ),
} as any;

export const CompleteForm: Story = {
  render: () => (
    <div className="w-96">
      <Form>
        <FormField label="Full Name" required>
          <Input placeholder="John Doe" />
        </FormField>

        <FormField
          label="Email"
          required
          helperText="We'll never share your email"
        >
          <Input type="email" placeholder="john@example.com" />
        </FormField>

        <FormField
          label="Password"
          required
          helperText="Must be at least 8 characters"
        >
          <Input type="password" placeholder="••••••••" />
        </FormField>

        <FormField label="Bio">
          <Textarea placeholder="Tell us about yourself..." />
        </FormField>

        <Button type="submit" className="w-full">
          Submit
        </Button>
      </Form>
    </div>
  ),
} as any;

export const WithValidationErrors: Story = {
  render: () => (
    <div className="w-96">
      <Form>
        <FormField label="Email" required error="Invalid email format">
          <Input type="email" placeholder="john@example.com" />
        </FormField>

        <FormField
          label="Password"
          required
          error="Password must be at least 8 characters"
        >
          <Input type="password" placeholder="••••••••" />
        </FormField>

        <Button type="submit" className="w-full">
          Submit
        </Button>
      </Form>
    </div>
  ),
} as any;
