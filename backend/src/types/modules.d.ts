// multer aur web-push ke koi built-in TypeScript types nahi hain, aur hum jaan-boojh kar
// @types/multer install nahi karte (uska Express-namespace augmentation humare custom
// AuthRequest/UploadedFile setup se conflict karta hai). Ye minimal declarations sirf
// TypeScript ko "in modules ko import karna valid hai" batati hain — dono jagah code
// already apne khud ke type-casts (`as any`, custom interfaces) use kar raha hai.
declare module "multer";
declare module "web-push";