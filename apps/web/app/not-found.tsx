import { ErrorDisplay } from "@/components/errors/ErrorDisplay";

export default function NotFound() {
  return (
    <ErrorDisplay
      title="404"
      message="The page you're looking for doesn't exist or has been moved."
    />
  );
}
