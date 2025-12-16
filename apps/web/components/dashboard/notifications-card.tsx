"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui";

export function NotificationsCard() {
  return (
    <Card className="bg-gray-900 border-gray-800 h-48 lg:h-64">
      <CardHeader className="pb-3 lg:pb-6">
        <CardTitle className="text-white text-base lg:text-lg font-semibold">
          Recent Activity & Recommendations
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex items-center justify-center p-4 lg:p-6">
        <div className="text-center">
          <div className="w-full h-24 mb-4 flex items-end justify-center space-x-1">
            <svg className="w-full h-full" viewBox="0 0 200 60">
              <polyline
                fill="none"
                stroke="#10b981"
                strokeWidth="2"
                points="10,50 30,30 50,40 70,20 90,35 110,15 130,25 150,10 170,20 190,5"
                className="opacity-60"
              />
              <polyline
                fill="none"
                stroke="#10b981"
                strokeWidth="2"
                points="10,50 30,30 50,40 70,20 90,35 110,15 130,25 150,10 170,20 190,5"
                strokeDasharray="4,4"
              />
            </svg>
          </div>
          <p className="text-gray-400 text-sm">
            Activity tracking coming soon...
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
