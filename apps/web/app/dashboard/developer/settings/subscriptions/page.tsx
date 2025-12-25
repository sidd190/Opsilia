"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui";

export default function SubscriptionsSettingsPage() {
  return (
    <div className="space-y-6 w-full">
      <header className="pb-3 border-b border-border">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-1 break-words">
            Subscriptions
          </h2>
          <p className="text-foreground/70 text-xs sm:text-sm break-words">
            Manage your plan, billing preferences, and email subscription
            settings.
          </p>
        </div>
      </header>

      <div className="space-y-6">
        <Card className="border border-border bg-transparent">
          <CardHeader>
            <CardTitle className="text-foreground text-base sm:text-lg">
              Current plan
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-foreground/70">
            <p>You&apos;re currently on the free developer plan.</p>
            <p>
              In future, you&apos;ll be able to upgrade to premium plans for
              advanced analytics and additional features.
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-transparent">
          <CardHeader>
            <CardTitle className="text-foreground text-base sm:text-lg">
              Email subscriptions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-foreground/70">
            <p>
              Subscription options for product updates, newsletters, and
              recruiter messages will appear here.
            </p>
            <p>
              For now, all essential account emails (security, login, and
              billing) are always enabled.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
