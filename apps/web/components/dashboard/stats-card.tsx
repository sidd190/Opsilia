"use client";

import { Card, CardContent } from "@repo/ui";

interface StatsCardProps {
  title: string;
  items: Array<{
    label: string;
    value: string | number;
    color?: string;
  }>;
  icon?: React.ReactNode;
}

export function StatsCard({ title, items, icon }: StatsCardProps) {
  return (
    <Card className="bg-gray-900 border-gray-800">
      <CardContent className="p-4 lg:p-6">
        <div className="flex items-center justify-between mb-3 lg:mb-4">
          <h3 className="text-white font-semibold text-base lg:text-lg">
            {title}
          </h3>
          {icon && <div className="text-gray-400">{icon}</div>}
        </div>

        <div className="space-y-2 lg:space-y-3">
          {items.map((item, index) => (
            <div key={index} className="flex items-center justify-between">
              <span className="text-gray-300 text-sm">{item.label}</span>
              <span
                className="font-medium"
                style={{ color: item.color || "#ffffff" }}
              >
                {item.value}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
