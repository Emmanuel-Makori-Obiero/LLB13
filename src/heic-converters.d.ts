declare module "heic-to" {
  export function heicTo(options: { blob: Blob; type: string; quality?: number }): Promise<Blob>;
}

declare module "heic2any" {
  const convertHeic: (options: { blob: Blob; toType: string; quality?: number }) => Promise<Blob | Blob[]>;
  export default convertHeic;
}
