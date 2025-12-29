export default function PageNotFound() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="p-4 sm:p-6 w-full">
        <div className="max-w-4xl mx-auto text-center">
          <div className="mb-8">
            <h1 className="text-9xl sm:text-[12rem] font-bold text-foreground/20 mb-4">
              404
            </h1>
          </div>
          <div className="py-8 border-b border-border">
            <h2 className="text-xl sm:text-2xl font-semibold text-foreground mb-1">
              Page not found
            </h2>
            <p className="text-sm text-muted-foreground">
              The page you&apos;re looking for doesn&apos;t exist or is not
              publicly available.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
