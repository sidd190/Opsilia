"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui";

export default function NotificationSettingsPlaceholderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-white mb-1">
          Notifications
        </h2>
        <p className="text-gray-400 text-sm">
          Control how and when Opsilia notifies you about activity.
        </p>
      </div>

      <Card className="bg-gray-900 border-gray-800">
        <CardHeader>
          <CardTitle className="text-white">Notification preferences</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-400 text-sm">
            Notification channels and preferences (email, in-app, real-time
            alerts) will be configured here. This is a placeholder for the
            upcoming notification settings UI.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
