import type { Meta, StoryObj } from "@storybook/react";
import { Progress } from "./progress";

const meta = {
  title: "Components/Progress",
  component: Progress,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  argTypes: {
    value: {
      control: { type: "range", min: 0, max: 100, step: 1 },
    },
  },
} satisfies Meta<typeof Progress>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    value: 60,
    className: "w-[400px]",
  },
};

export const Empty: Story = {
  args: {
    value: 0,
    className: "w-[400px]",
  },
};

export const Half: Story = {
  args: {
    value: 50,
    className: "w-[400px]",
  },
};

export const Complete: Story = {
  args: {
    value: 100,
    className: "w-[400px]",
  },
};

export const AllStates: Story = {
  render: () => (
    <div className="space-y-4 w-[400px]">
      <div>
        <div className="text-sm mb-2">0%</div>
        <Progress value={0} />
      </div>
      <div>
        <div className="text-sm mb-2">25%</div>
        <Progress value={25} />
      </div>
      <div>
        <div className="text-sm mb-2">50%</div>
        <Progress value={50} />
      </div>
      <div>
        <div className="text-sm mb-2">75%</div>
        <Progress value={75} />
      </div>
      <div>
        <div className="text-sm mb-2">100%</div>
        <Progress value={100} />
      </div>
    </div>
  ),
};
