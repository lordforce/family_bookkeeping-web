/// <reference types="vite/client" />

declare module '@vue/runtime-core' {
  interface ComponentCustomProperties {
    $t: (source: unknown) => string
    $enumText: (value: unknown, label?: unknown) => string
  }
}

export {}
