import Link from "next/link";
import { Button } from "@repo/ui";

export default function Home() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-8">
        <h1 className="text-5xl font-bold text-foreground">
          Welcome to <span className="text-primary-500">Opsilia</span>
        </h1>
        <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
          Developer community and hiring platform built with modern web
          technologies
        </p>

        <div className="space-y-4">
          <div className="flex gap-4 justify-center">
            <Link href="/signup">
              <Button size="lg" variant="primary">
                Get Started (V1)
              </Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="outline">
                Sign In (V1)
              </Button>
            </Link>
          </div>

          <div className="flex gap-4 justify-center">
            <Link href="/signupv2">
              <Button size="lg" variant="accent">
                Get Started (V2)
              </Button>
            </Link>
            <Link href="/loginv2">
              <Button size="lg" variant="ghost">
                Sign In (V2)
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
