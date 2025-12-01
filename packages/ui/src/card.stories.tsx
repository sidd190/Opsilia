import type { Meta, StoryObj } from "@storybook/react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "./card";
import { Button } from "./button";

const meta = {
  title: "Components/Card",
  component: Card,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Basic: Story = {
  render: () => (
    <Card className="w-96">
      <CardHeader>
        <CardTitle>Card Title</CardTitle>
        <CardDescription>Card description goes here</CardDescription>
      </CardHeader>
      <CardContent>
        <p>This is the card content area.</p>
      </CardContent>
    </Card>
  ),
};

export const WithFooter: Story = {
  render: () => (
    <Card className="w-96">
      <CardHeader>
        <CardTitle>Project Name</CardTitle>
        <CardDescription>A brief description of the project</CardDescription>
      </CardHeader>
      <CardContent>
        <p>
          This project demonstrates the use of modern web technologies to build
          scalable applications.
        </p>
      </CardContent>
      <CardFooter className="gap-2">
        <Button variant="primary">View Project</Button>
        <Button variant="outline">Learn More</Button>
      </CardFooter>
    </Card>
  ),
};

export const UserProfile: Story = {
  render: () => (
    <Card className="w-96">
      <CardHeader>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-primary-500" />
          <div>
            <CardTitle>John Doe</CardTitle>
            <CardDescription>@johndoe</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          Full-stack developer passionate about building great user experiences.
        </p>
        <div className="flex gap-4 mt-4 text-sm">
          <div>
            <span className="font-semibold">42</span> Projects
          </div>
          <div>
            <span className="font-semibold">1.2k</span> Followers
          </div>
        </div>
      </CardContent>
      <CardFooter>
        <Button className="w-full">Follow</Button>
      </CardFooter>
    </Card>
  ),
};

export const ProjectCard: Story = {
  render: () => (
    <Card className="w-96 hover:shadow-lg transition-shadow">
      <CardHeader>
        <CardTitle>E-commerce Platform</CardTitle>
        <CardDescription>React • TypeScript • Node.js</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground mb-4">
          A full-featured e-commerce platform with payment integration,
          inventory management, and analytics dashboard.
        </p>
        <div className="flex gap-2">
          <span className="px-2 py-1 text-xs rounded-full bg-primary-500/10 text-primary-500">
            React
          </span>
          <span className="px-2 py-1 text-xs rounded-full bg-accent-500/10 text-accent-500">
            TypeScript
          </span>
        </div>
      </CardContent>
      <CardFooter className="justify-between">
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
          <span>234</span>
        </div>
        <Button variant="ghost" size="sm">
          View Details
        </Button>
      </CardFooter>
    </Card>
  ),
};
