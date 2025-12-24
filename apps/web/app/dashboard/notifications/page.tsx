"use client";

export default function NotificationsPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">
            Notifications
          </h1>
          <p className="text-muted-foreground">
            Stay updated with your activity and important updates.
          </p>
        </div>

        {/* Placeholder Content */}
        <div className="bg-card border border-border rounded-lg p-8 text-center">
          <div className="text-6xl mb-4">🔔</div>
          <h2 className="text-2xl font-semibold text-foreground mb-2">
            Notifications Coming Soon
          </h2>
          <p className="text-muted-foreground mb-6">
            This page is under development. You&apos;ll be able to see all your
            notifications here soon!
          </p>
          <div className="text-sm text-muted-foreground">
            <p>Features to be added:</p>
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>Activity notifications</li>
              <li>Project updates</li>
              <li>Connection requests</li>
              <li>System announcements</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
