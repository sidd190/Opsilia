/**
 * Project lifecycle events for decoupled communication between services
 * These events are emitted when projects are created, updated, or deleted
 */

export class ProjectCreatedEvent {
  constructor(
    public readonly projectId: string,
    public readonly userId: string,
  ) {}
}

export class ProjectUpdatedEvent {
  constructor(
    public readonly projectId: string,
    public readonly userId: string,
  ) {}
}

export class ProjectDeletedEvent {
  constructor(
    public readonly projectId: string,
    public readonly userId: string,
  ) {}
}
