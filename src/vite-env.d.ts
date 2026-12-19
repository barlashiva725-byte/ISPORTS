declare module 'virtual:firebase-applet-config' {
  import type {FirebaseOptions} from 'firebase/app';
  const config: (FirebaseOptions & {firestoreDatabaseId?: string}) | null;
  export default config;
}
