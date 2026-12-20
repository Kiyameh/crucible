export interface InstallProgress {
  start(message: string): void;
  succeed(message: string): void;
  fail(message: string): void;
}
