interface VoteUpdate {
  projectId: string;
  voteCount: number;
  timestamp: number;
  userId?: string;
  action: "vote" | "unvote";
  weekYear: number;
  weekNumber: number;
}

interface StreamOptions {
  projectIds?: string[];
  weekYear?: number;
  weekNumber?: number;
}

interface Subscription {
  id: string;
  filters: StreamOptions;
  onUpdate: (update: VoteUpdate) => void;
  onError?: (error: Error) => void;
}

/**
 * Singleton SSE client that maintains one connection and supports multiple subscriptions
 * This eliminates connection churn when navigating between pages
 */
export class VoteStreamClient {
  private eventSource: EventSource | null = null;
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private baseReconnectDelay = 1000; // 1 second
  private subscriptions = new Map<string, Subscription>();
  private nextSubscriptionId = 0;
  private connectionIdleTimeout: NodeJS.Timeout | null = null;
  private readonly IDLE_DISCONNECT_DELAY = 120000; // 120 seconds (2 minutes)

  constructor(
    private baseUrl: string = process.env.NEXT_PUBLIC_API_URL ||
      "http://localhost:3001",
  ) {}

  /**
   * Subscribe to real-time vote updates
   * Multiple subscriptions can coexist on the same connection
   */
  subscribe(
    options: StreamOptions,
    onUpdate: (update: VoteUpdate) => void,
    onError?: (error: Error) => void,
  ): () => void {
    const subscriptionId = `sub_${this.nextSubscriptionId++}`;

    // Store subscription
    const subscription: Subscription = {
      id: subscriptionId,
      filters: options,
      onUpdate,
      onError,
    };

    this.subscriptions.set(subscriptionId, subscription);

    // Cancel any pending idle disconnect
    if (this.connectionIdleTimeout) {
      clearTimeout(this.connectionIdleTimeout);
      this.connectionIdleTimeout = null;
    }

    // Ensure connection is open
    if (
      !this.eventSource ||
      this.eventSource.readyState === EventSource.CLOSED
    ) {
      this.connect();
    }

    // Return unsubscribe function
    return () => {
      this.subscriptions.delete(subscriptionId);

      // If no more subscriptions, schedule disconnect after idle period
      if (this.subscriptions.size === 0) {
        this.scheduleIdleDisconnect();
      }
    };
  }

  /**
   * Connect to SSE stream (called automatically by subscribe)
   * Subscribes to ALL updates, filtering happens client-side
   */
  private connect() {
    // Don't reconnect if already connected
    if (
      this.eventSource &&
      this.eventSource.readyState !== EventSource.CLOSED
    ) {
      return;
    }

    // Subscribe to all updates (no filters in URL)
    // Backend sends everything, we filter client-side
    const url = `${this.baseUrl}/api/opsilia-project-feed/stream/votes`;

    try {
      this.eventSource = new EventSource(url);

      this.eventSource.onmessage = (event) => {
        try {
          const update: VoteUpdate = JSON.parse(event.data);

          // Distribute update to all matching subscriptions
          this.subscriptions.forEach((subscription) => {
            if (this.matchesFilters(update, subscription.filters)) {
              subscription.onUpdate(update);
            }
          });

          // Reset reconnect attempts on successful message
          this.reconnectAttempts = 0;
        } catch (error) {
          console.error("Failed to parse vote update:", error);
        }
      };

      this.eventSource.onerror = (error) => {
        console.error("EventSource error:", error);

        // Notify all subscriptions of error
        this.subscriptions.forEach((subscription) => {
          if (subscription.onError) {
            subscription.onError(new Error("Stream connection error"));
          }
        });

        // Attempt to reconnect
        this.handleReconnect();
      };

      this.eventSource.onopen = () => {
        this.reconnectAttempts = 0;
      };
    } catch (error) {
      console.error("Failed to create EventSource:", error);

      // Notify all subscriptions of error
      this.subscriptions.forEach((subscription) => {
        if (subscription.onError) {
          subscription.onError(error as Error);
        }
      });
    }
  }

  /**
   * Check if an update matches subscription filters
   */
  private matchesFilters(update: VoteUpdate, filters: StreamOptions): boolean {
    // Check project IDs
    if (filters.projectIds && filters.projectIds.length > 0) {
      if (!filters.projectIds.includes(update.projectId)) {
        return false;
      }
    }

    // Check week year
    if (
      filters.weekYear !== undefined &&
      update.weekYear !== filters.weekYear
    ) {
      return false;
    }

    // Check week number
    if (
      filters.weekNumber !== undefined &&
      update.weekNumber !== filters.weekNumber
    ) {
      return false;
    }

    return true;
  }

  /**
   * Handle reconnection with exponential backoff
   */
  private handleReconnect() {
    // Don't reconnect if no active subscriptions
    if (this.subscriptions.size === 0) {
      return;
    }

    // Close existing connection
    this.disconnect(false); // Don't clear subscriptions

    // Check if we should attempt reconnection
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error("Max reconnection attempts reached");

      // Notify all subscriptions
      this.subscriptions.forEach((subscription) => {
        if (subscription.onError) {
          subscription.onError(new Error("Max reconnection attempts reached"));
        }
      });
      return;
    }

    // Calculate exponential backoff delay
    const delay = Math.min(
      this.baseReconnectDelay * Math.pow(2, this.reconnectAttempts),
      30000, // Max 30 seconds
    );

    this.reconnectAttempts++;
    console.log(
      `Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`,
    );

    this.reconnectTimeout = setTimeout(() => {
      this.connect();
    }, delay);
  }

  /**
   * Schedule disconnection after idle period
   */
  private scheduleIdleDisconnect() {
    // Clear any existing timeout
    if (this.connectionIdleTimeout) {
      clearTimeout(this.connectionIdleTimeout);
    }

    // Schedule disconnect after idle period
    this.connectionIdleTimeout = setTimeout(() => {
      if (this.subscriptions.size === 0) {
        console.log("Disconnecting due to inactivity");
        this.disconnect(true);
      }
    }, this.IDLE_DISCONNECT_DELAY);
  }

  /**
   * Disconnect from SSE stream
   */
  private disconnect(clearSubscriptions = true) {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    if (this.connectionIdleTimeout) {
      clearTimeout(this.connectionIdleTimeout);
      this.connectionIdleTimeout = null;
    }

    if (clearSubscriptions) {
      this.subscriptions.clear();
    }
  }

  /**
   * Check if currently connected
   */
  isConnected(): boolean {
    return this.eventSource?.readyState === EventSource.OPEN;
  }

  /**
   * Get connection state
   */
  getState(): "connecting" | "open" | "closed" {
    if (!this.eventSource) return "closed";

    switch (this.eventSource.readyState) {
      case EventSource.CONNECTING:
        return "connecting";
      case EventSource.OPEN:
        return "open";
      case EventSource.CLOSED:
        return "closed";
      default:
        return "closed";
    }
  }

  /**
   * Get number of active subscriptions
   */
  getSubscriptionCount(): number {
    return this.subscriptions.size;
  }
}

// Singleton instance
let voteStreamClient: VoteStreamClient | null = null;

export function getVoteStreamClient(): VoteStreamClient {
  if (!voteStreamClient) {
    voteStreamClient = new VoteStreamClient();
  }
  return voteStreamClient;
}
