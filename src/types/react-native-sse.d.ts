declare module "react-native-sse" {
  export type EventSourceListener = (event: {
    type: string;
    data?: string;
    lastEventId?: string;
    url?: string;
    message?: string;
    [key: string]: any;
  }) => void;

  export default class EventSource {
    constructor(
      url: string,
      options?: {
        method?: string;
        timeout?: number;
        timeoutBeforeConnection?: number;
        withCredentials?: boolean;
        headers?: Record<string, string>;
        body?: unknown;
        debug?: boolean;
        pollingInterval?: number;
        lineEndingCharacter?: string | null;
      },
    );
    addEventListener(type: string, listener: EventSourceListener): void;
    removeEventListener(type: string, listener: EventSourceListener): void;
    removeAllEventListeners(type?: string): void;
    close(): void;
    open(): void;
    url: string;
    status: number;
  }
}
