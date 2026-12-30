declare module "onnxruntime-web" {
  export interface OrtEnvironment {
    logLevel?: "verbose" | "info" | "warning" | "error" | "fatal";
    debug?: boolean;
    wasm?: {
      numThreads?: number;
      simd?: boolean;
    };
  }

  export class Tensor {
    readonly type: string;
    readonly data: Float32Array | Uint8Array | Int32Array | BigInt64Array;
    readonly dims: readonly number[];
    constructor(
      type: string,
      data: Float32Array | Uint8Array | Int32Array | BigInt64Array,
      dims: readonly number[]
    );
    dispose?(): void;
  }

  export interface InferenceSessionOptions {
    executionProviders?: string[];
  }

  export interface InferenceSession {
    readonly inputNames: readonly string[];
    readonly outputNames: readonly string[];
    run(feeds: Record<string, Tensor>): Promise<Record<string, Tensor>>;
  }

  export namespace InferenceSession {
    function create(
      model: string | ArrayBuffer | Uint8Array,
      options?: InferenceSessionOptions
    ): Promise<InferenceSession>;
  }

  export interface OrtNamespace {
    env: OrtEnvironment;
    Tensor: typeof Tensor;
    InferenceSession: typeof InferenceSession;
  }

  export const env: OrtEnvironment;
  const ortDefault: OrtNamespace;
  export default ortDefault;
}

declare module "onnxruntime-web/webgpu" {
  export * from "onnxruntime-web";
  export { default } from "onnxruntime-web";
}
