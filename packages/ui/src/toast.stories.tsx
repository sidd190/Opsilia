import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "./button";
import { Toaster } from "./toaster";
import { toast } from "./use-toast";

const meta = {
  title: "Components/Toast",
  component: Toaster,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Toaster>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <div>
      <Button
        onClick={() => {
          toast({
            title: "Notification",
            description: "This is a default toast notification.",
          });
        }}
      >
        Show Toast
      </Button>
      <Toaster />
    </div>
  ),
};

export const Success: Story = {
  render: () => (
    <div>
      <Button
        variant="primary"
        onClick={() => {
          toast({
            variant: "success",
            title: "Success!",
            description: "Your changes have been saved successfully.",
          });
        }}
      >
        Show Success
      </Button>
      <Toaster />
    </div>
  ),
};

export const Error: Story = {
  render: () => (
    <div>
      <Button
        variant="danger"
        onClick={() => {
          toast({
            variant: "error",
            title: "Error",
            description: "Something went wrong. Please try again.",
          });
        }}
      >
        Show Error
      </Button>
      <Toaster />
    </div>
  ),
};

export const Warning: Story = {
  render: () => (
    <div>
      <Button
        onClick={() => {
          toast({
            variant: "warning",
            title: "Warning",
            description: "This action cannot be undone.",
          });
        }}
      >
        Show Warning
      </Button>
      <Toaster />
    </div>
  ),
};

export const Info: Story = {
  render: () => (
    <div>
      <Button
        onClick={() => {
          toast({
            variant: "info",
            title: "Info",
            description: "New features are now available!",
          });
        }}
      >
        Show Info
      </Button>
      <Toaster />
    </div>
  ),
};

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-col gap-2">
      <Button
        onClick={() => {
          toast({
            title: "Default",
            description: "This is a default toast.",
          });
        }}
      >
        Default
      </Button>
      <Button
        onClick={() => {
          toast({
            variant: "success",
            title: "Success",
            description: "Operation completed successfully.",
          });
        }}
      >
        Success
      </Button>
      <Button
        onClick={() => {
          toast({
            variant: "error",
            title: "Error",
            description: "An error occurred.",
          });
        }}
      >
        Error
      </Button>
      <Button
        onClick={() => {
          toast({
            variant: "warning",
            title: "Warning",
            description: "Please be careful.",
          });
        }}
      >
        Warning
      </Button>
      <Button
        onClick={() => {
          toast({
            variant: "info",
            title: "Info",
            description: "Here's some information.",
          });
        }}
      >
        Info
      </Button>
      <Toaster />
    </div>
  ),
};
