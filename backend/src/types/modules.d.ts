// multer and web-push ship no built-in TypeScript types, and we deliberately do not
// install @types/multer (its Express namespace augmentation conflicts with our custom
// AuthRequest/UploadedFile setup). These minimal declarations only tell TypeScript that
// importing these modules is valid; the code in both places already uses its own type casts
// (`as any`, custom interfaces).
declare module "multer";
declare module "web-push";