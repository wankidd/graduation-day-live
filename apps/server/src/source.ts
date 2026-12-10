export interface SourceHandlers {
  onWs(channel: string, payload: unknown, tMs: number): void;
  onRest(endpoint: string, payload: unknown, tMs: number): void;
}

export interface Source {
  readonly name: string;
  start(handlers: SourceHandlers): Promise<void>;
  stop(): Promise<void>;
}
