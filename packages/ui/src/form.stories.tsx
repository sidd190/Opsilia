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
type Story = StoryObj<typeof FormField>;

export const BasicField: Story = {
  args: {
    label: "Email",
    required: true,
    children: <Input type="email" placeholder="Enter your email" />,
  },
  render: (args) => (
    <div className="w-96">
      <FormField {...args} />
    </div>
  ),
};

export const WithError: Story = {
  args: {
    label: "Email",
    required: true,
    error: "This email is already taken",
    children: <Input type="email" placeholder="Enter your email" />,
  },
  render: (args) => (
    <div className="w-96">
      <FormField {...args} />
    </div>
  ),
};

export const WithHelperText: Story = {
  args: {
    label: "Password",
    required: true,
    helperText: "Must be at least 8 characters",
    children: <Input type="password" placeholder="Enter password" />,
  },
  render: (args) => (
    <div className="w-96">
      <FormField {...args} />
    </div>
  ),
};

export const CompleteForm: Story = {
  args: {
    children: <Input />,
  },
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
};

export const WithValidationErrors: Story = {
  args: {
    children: <Input />,
  },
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
};
