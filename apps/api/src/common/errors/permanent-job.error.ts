export class PermanentJobError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PermanentJobError";
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, PermanentJobError);
    }
  }
}

