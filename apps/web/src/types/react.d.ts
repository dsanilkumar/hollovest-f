// Minimal local declarations: @types/react was not available offline. Replace with @types/react + @types/react-dom once installable.
declare namespace React {
  type ReactNode = any;
  interface FormEvent { preventDefault(): void; currentTarget: any }
}
declare module 'react' {
  export function useState<T>(init: T | (() => T)): [T, (v: T | ((p: T) => T)) => void];
  export function useEffect(fn: () => void | (() => void), deps?: readonly unknown[]): void;
  export function useCallback<F>(fn: F, deps: readonly unknown[]): F;
  export function createContext<T>(v: T): { Provider: (p: { value: T; children?: any }) => any; __t?: T };
  export function useContext<T>(c: { __t?: T }): T;
}
declare module 'react-dom/client' { export function createRoot(el: Element): { render(n: any): void }; }
declare module 'react/jsx-runtime' { export const jsx: any; export const jsxs: any; export const Fragment: any; }
declare namespace JSX {
  type Element = any;
  interface IntrinsicAttributes { key?: string | number }
  interface ElementChildrenAttribute { children: {} }
  interface IntrinsicElements { [name: string]: any }
}
