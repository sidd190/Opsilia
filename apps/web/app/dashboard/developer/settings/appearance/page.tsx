"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui";

export default function AppearanceSettingsPlaceholderPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-white mb-1">Appearance</h2>
        <p className="text-gray-400 text-sm">
          Customize how Opsilia looks and feels for your account.
        </p>
      </div>

      <Card className="bg-gray-900 border-gray-800">
        <CardHeader>
          <CardTitle className="text-white">Theme & layout</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-400 text-sm">
            Appearance options (themes, density, layout preferences, etc.) will
            be configured here later. For now this is just a placeholder page.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
