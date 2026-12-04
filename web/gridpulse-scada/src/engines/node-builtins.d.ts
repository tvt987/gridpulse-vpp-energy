declare const process: {
  cwd(): string;
};

declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf-8' | 'utf8'): string;
}

declare module 'node:path' {
  export function resolve(...paths: string[]): string;
}
